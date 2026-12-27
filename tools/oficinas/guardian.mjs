// El guardián: antes de mergear a main, que es lo que manda la app a los teléfonos. Mira el commit exacto y contesta una de tres:
//   mergea   todo pasó sobre este mismo código.
//   dudoso   nada falla, pero toca algo que decide el dueño (datos que se borran, privacidad, paquetes nuevos, pruebas quitadas).
//   no       algo falla, o no se ha probado.
//   node tools/oficinas/guardian.mjs             contra origin/main; pregunta a GitHub (GITHUB_TOKEN o `gh`)
// Sale con 0 (mergea), 2 (dudoso) o 1 (no). Lo que no pudo revisar cuenta como «no»: un guardián que no ve no abre la puerta.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

import { cargar, OFICINAS } from './lista.mjs';
import { contexto, correrOficina, git } from './oficina.mjs';

const REPO = 'GERARDOBR01/rolar-app';
/** Lo que tiene que haber pasado en GitHub, y con qué archivos hace falta. El recorrido es el emulador de Android. */
const APP = /^(apps\/mobile|packages)\/|^package-lock\.json$/;
export const FLUJOS = [
  { archivo: 'ci.yml', nombre: 'CI', si: () => true },
  { archivo: 'robot.yml', nombre: 'Robot', si: (f) => APP.test(f) },
  { archivo: 'recorrido.yml', nombre: 'Recorrido (Android)', si: (f) => APP.test(f) },
];

/** Un cambio: { estado: 'A'|'M'|'D', archivo, mas: líneas nuevas, menos: líneas quitadas }. */
export function dudas(cambios) {
  const d = [];
  const nuevas = (re, texto) => cambios.filter((c) => re.test(c.archivo)).forEach((c) => c.mas.filter((l) => texto.test(l)).forEach((l) => d.push(`${c.archivo}: ${l.trim().slice(0, 100)}`)));
  const toca = (re, que) => cambios.filter((c) => re.test(c.archivo)).forEach((c) => d.push(`${c.archivo}: ${que}`));

  for (const c of cambios.filter((x) => /^supabase\/migrations\//.test(x.archivo) && x.estado !== 'A')) d.push(`${c.archivo}: una migración ya aplicada no se edita ni se borra`);
  nuevas(/^supabase\/migrations\//, /\b(drop\s+(table|column|schema)|truncate|delete\s+from|disable\s+row\s+level|alter\s+column\s+\w+\s+type|to\s+anon\b|security\s+definer)/i);
  toca(/^(web\/legal\/|LICENCIA\.md$)/, 'cambia lo que se le promete a la gente');
  toca(/^apps\/mobile\/(app\.json|eas\.json|plugins\/)/, 'cambia la app nativa: los teléfonos de ahora necesitan un APK nuevo');
  nuevas(/(^|\/)package\.json$/, /^\s*"(@?[\w./-]+)":\s*"([~^]?\d|https?:|git|file:)/);
  toca(/^tools\/oficinas\/[^/]+\/aceptado\.mjs$/, 'se aceptó un riesgo, o cambió uno aceptado');
  nuevas(/^\.github\/workflows\//, /^\s*(contents|actions|packages|id-token|pull-requests|deployments|secrets):\s*(write|inherit)|pull_request_target|\$\{\{\s*secrets\./);
  toca(/(^|\/)CLAUDE\.md$/, 'cambian las reglas del proyecto');
  // Con qué se decide: si cambia quien revisa, no basta con que él mismo diga que está bien.
  toca(/^tools\/oficinas\/((guardian|oficina|revisar)\.mjs|seguridad\/(oficinas|flujos)\.mjs)$/, 'cambia con qué se revisa todo lo demás');
  nuevas(/^tools\/oficinas\/.*(?<!\.test)\.mjs$/, /\bdonde: *(?!'repo')\S|\bdonde['"]?\]?\s*=/);
  // La lista: agregar una oficina es de todos los días; cualquier otra cosa puede esconder una regla.
  nuevas(/^tools\/oficinas\/lista\.mjs$/, /^(?!\s*(\/\/|\/\*\*|export const OFICINAS = \[[^\]]*\];\s*$)).*\S/);
  // Con qué corren las pruebas de la app: un `"test": "true"` las apaga en verde.
  nuevas(/(^|\/)package\.json$/, /^\s*"(pre|post)?(test|typecheck|lint)":/);
  toca(/(^|\/)(vitest|vite|eslint)\.config\.\w+$|(^|\/)tsconfig[\w.]*\.json$/, 'cambia cómo se revisa el código');
  nuevas(/^\.github\/workflows\//, /continue-on-error|^\s*(- )?(if|shell|paths-ignore|branches-ignore):|\|\|\s*true|\bset \+e\b|\bexit 0\b/);
  nuevas(/^tools\/prueba\//, /\|\|\s*(true|:)|\bset \+e\b|\bexit 0\b|\bmal=0\b/);
  const quitados = (re, sin) => cambios.filter((c) => re.test(c.archivo)).forEach((c) => {
    const n = c.menos.filter((l) => l.trim() && !/^\s*(#|\/\/)/.test(l) && !sin.test(l) && !c.mas.includes(l)).length;
    if (n) d.push(`${c.archivo}: se quitan o cambian ${n} líneas de lo que se prueba`);
  });
  quitados(/^\.github\/workflows\//, /^\s*(- )?uses:/);
  quitados(/^tools\/prueba\/.*\.(sh|py|mjs)$/, /^$/);
  quitados(/^tools\/oficinas\/(seguridad\/mutantes\.test|tecnica\/robot)\.mjs$/, /^\s*(await page\.waitForTimeout|async ')/);

  // Pruebas: que no desaparezcan sin que alguien lo diga. Un archivo que se mueve sale como quitado y agregado: se compensa.
  const PRUEBA = /\b(it|test|describe)(\.each)?\(/;
  const deTest = cambios.filter((c) => /\.test\.(ts|tsx|mjs)$|robot\.mjs$/.test(c.archivo));
  const cuenta = (k) => deTest.reduce((n, c) => n + c[k].filter((l) => PRUEBA.test(l)).length, 0);
  if (cuenta('menos') > cuenta('mas')) d.push(`se quitan ${cuenta('menos') - cuenta('mas')} pruebas más de las que se agregan`);
  for (const c of cambios.filter((x) => x.estado === 'D' && /\.test\./.test(x.archivo))) d.push(`${c.archivo}: se borró un archivo de pruebas`);
  nuevas(/\.(test\.(ts|tsx|mjs)|test-d\.ts)$/, /^\s*(it|test|describe)\.(skip|only|todo)\(/);

  // Las reglas y las oficinas: el guardián corre las de la rama, así que una que se quita no reclama. Lo dice él.
  const reglasDe = (k) => new Set(cambios.filter((c) => /^tools\/oficinas\/.*(?<!\.test)\.mjs$/.test(c.archivo)).flatMap((c) => {
    const o = c.archivo.split('/')[2];
    return c[k].flatMap((l) => (o === 'lista.mjs' ? (/OFICINAS = \[(.*)\]/.exec(l)?.[1].match(/\w+/g) ?? []).map((x) => `la oficina «${x}»`) : [...l.matchAll(/^\s*(?:\{\s*)?id: '([a-z0-9-]+)'/g)].map((m) => `la regla «${m[1]}» de ${o}`)));
  }));
  const siguen = reglasDe('mas');
  for (const x of reglasDe('menos')) if (!siguen.has(x)) d.push(`desaparece ${x}`);

  // Los ids del catálogo son permanentes: los registros de la gente los guardan.
  const ids = (k) => new Set(cambios.filter((c) => /^packages\/catalog\/src\//.test(c.archivo) && !/\.test\./.test(c.archivo)).flatMap((c) => c[k].flatMap((l) => [...l.matchAll(/\bid:\s*'([a-z0-9_]+)'/g)].map((m) => m[1]))));
  const quedan = ids('mas');
  for (const x of ids('menos')) if (!quedan.has(x)) d.push(`catálogo: desaparece el id «${x}», que puede estar en lo que ya anotó alguien`);
  return [...new Set(d)];
}

/** Lo que dice una oficina: { fallas, bien }. Una regla del repo que no se pudo revisar aquí es «no»; las que miran la red se nombran. */
export function escuchar(nombre, resultados) {
  const de = (e) => resultados.filter((x) => x.estado === e);
  const ciegas = de('sin revisar').filter((x) => x.regla.donde === 'repo');
  const fallas = [
    ...de('falla').map((x) => `oficina de ${nombre}, ${x.regla.id}: ${x.hallazgos[0]?.texto ?? x.regla.que}`),
    ...ciegas.map((x) => `oficina de ${nombre}, ${x.regla.id}: no se pudo revisar (${x.hallazgos[0]?.texto})`),
  ];
  const otras = de('sin revisar').filter((x) => !ciegas.includes(x)).map((x) => x.regla.id);
  const bien = `oficina de ${nombre}: ${resultados.length - de('sin revisar').length} reglas sin fallas${otras.length ? `; aquí no se miran: ${otras.join(', ')}` : ''}`;
  return { fallas, bien: fallas.length ? [] : [bien] };
}

/** De los resultados a una respuesta. `pruebas` son textos de lo que falta o falla. */
export const responder = (fallas, dudosos) => (fallas.length ? 'no' : dudosos.length ? 'dudoso' : 'mergea');

export function leerCambios(base, cabeza) {
  const lista = git('diff', '--no-renames', '--name-status', `${base}...${cabeza}`).split('\n').filter(Boolean).map((l) => l.split('\t'));
  return lista.map(([estado, archivo]) => {
    const l = git('diff', '--no-renames', '-U0', `${base}...${cabeza}`, '--', archivo).split('\n').filter((x) => !/^(\+\+\+|---) /.test(x));
    return { estado: estado[0], archivo, mas: l.filter((x) => x[0] === '+').map((x) => x.slice(1)), menos: l.filter((x) => x[0] === '-').map((x) => x.slice(1)) };
  });
}

async function api(ruta) {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (token && process.env.GITHUB_ACTIONS) {
    const r = await fetch(`https://api.github.com/${ruta}`, { headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error(`GitHub contestó ${r.status}`);
    return r.json();
  }
  return JSON.parse(execFileSync('gh', ['api', ruta], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
}

/** Qué falta en GitHub para este commit: cada flujo, su última corrida sobre él. */
export function flujosQueFaltan(flujos, corridas, archivos) {
  return flujos.filter((f) => archivos.some(f.si)).flatMap((f) => {
    const c = corridas[f.archivo]?.[0];
    if (!c) return [`${f.nombre}: no ha corrido sobre este commit`];
    if (c.status !== 'completed') return [`${f.nombre}: sigue corriendo`];
    return c.conclusion === 'success' ? [] : [`${f.nombre}: terminó en «${c.conclusion}»`];
  });
}

/** Cuenta como recorrido el que pasó por todo: ni saltado, ni a mano con una sola parte (lo dice su título: run-name). */
export const recorridoEntero = (c) => c.conclusion !== 'skipped' && !/solo letra grande/.test(c.display_title ?? '');

async function principal() {
  const fallas = [];
  const bien = [];
  const cabeza = git('rev-parse', 'HEAD').trim();
  if (git('status', '--porcelain').trim()) fallas.push('hay cambios sin guardar: lo que se revisa no es lo que se mergea');
  try {
    git('fetch', '--quiet', 'origin', 'main');
  } catch {
    fallas.push('no pude traer main de GitHub');
  }
  const base = 'origin/main';
  if (git('merge-base', base, 'HEAD').trim() !== git('rev-parse', base).trim()) fallas.push('main avanzó: hay que traerlo a la rama y volver a probar');
  const cambios = leerCambios(base, cabeza);
  const archivos = cambios.map((c) => c.archivo);

  for (const nombre of OFICINAS) {
    const r = escuchar(nombre, await correrOficina(() => cargar(nombre), contexto(), { codigo: true }));
    fallas.push(...r.fallas);
    bien.push(...r.bien);
  }

  try {
    const corridas = {};
    for (const f of FLUJOS) corridas[f.archivo] = (await api(`repos/${REPO}/actions/workflows/${f.archivo}/runs?head_sha=${cabeza}&per_page=5`)).workflow_runs;
    // Un push sin la palabra [recorrido] deja una corrida con todo saltado: no probó nada, así que no cuenta.
    // Tampoco la que solo pasó por la letra grande.
    corridas['recorrido.yml'] = corridas['recorrido.yml'].filter(recorridoEntero);
    const faltan = flujosQueFaltan(FLUJOS, corridas, archivos);
    fallas.push(...faltan);
    if (!faltan.length) bien.push('en GitHub, todo en verde sobre este commit');
  } catch (e) {
    fallas.push(`no pude preguntarle a GitHub cómo salieron las pruebas: ${e.message.split('\n')[0]}`);
  }

  const dudosos = dudas(cambios);
  const que = responder(fallas, dudosos);
  console.log(`El guardián sobre ${cabeza.slice(0, 7)} (${archivos.length} archivos): ${que.toUpperCase()}\n`);
  for (const x of bien) console.log(`✓ ${x}`);
  for (const x of fallas) console.log(`✗ ${x}`);
  for (const x of dudosos) console.log(`? ${x}`);
  process.exit({ mergea: 0, dudoso: 2, no: 1 }[que]);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await principal();
