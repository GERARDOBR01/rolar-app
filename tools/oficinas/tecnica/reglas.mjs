// Las reglas de la oficina Técnica: que Rolar funcione, sea rápida, no pierda nada y no estrese. docs/oficinas/tecnica.md las
// explica y reglas.test.mjs rompe cada una para ver que se da cuenta. Cada una viene de una falla que sí pasó.
// Lo que se decide entrenando está en packages/core/src/atletas.test.ts; lo que se toca, en robot.mjs. «pruebas» los cuida.
import { aviso, diasPara, falla, git, sinRevisar } from '../oficina.mjs';

const APP = /^apps\/mobile\/src\/.*\.tsx?$/;
const PANTALLA = /^apps\/mobile\/src\/(app|components)\/.*\.tsx$/;
const FLUJOS = /^\.github\/workflows\/.*\.ya?ml$/;
const esPrueba = (f) => /\.test\.\w+$/.test(f);
const linea = (s, i) => s.slice(0, i).split('\n').length;
const REPO = 'GERARDOBR01/rolar-app';

/** Las pruebas de las que vive esta oficina: si alguien quita una, se sabe. */
export const ATLETAS = ['ninguna parte del cuerpo se queda olvidada', 'el peso avanza', 'nunca más de seis días seguidos', 'la sesión cabe en el tiempo que dijiste', 'con un dolor largo', 'se recuerda como tal', 'también tiene su día fuerte'];
export const ROBOT = ['tu Atleta se queda como lo escogiste', 'cada pantalla abre', 'en la mañana es otro día', 'la red muy lenta', 'sin señal la primera vez', 'un entreno sin señal no se pierde', 'no tapa el día siguiente', 'sigue siendo rápida', 'toques al azar', 'salir sin guardar', 'cada cosa sube una sola vez', 'a medio pintar', 'en un teléfono chico', 'no pierde nada', 'un toque es una serie', 'tu año se pide una vez', 'te llevas tus datos', 'antes de usar tu voz', 'tus rutinas llegan cuando vuelve', 'lo de cada lado se lee sin deslizar', 'una señal de alarma, tu Atleta descansa', 'Hoy es corto', 'tu Atleta lleva venda', 'tu Atleta se mueve con calma', 'la escena se encoge al abrir la hoja', 'los lugares se mueven un momento', 'tocar el micrófono de la hoja', 'mirar la hoja no es empezar', 'pone la app en modo gym', 'quien empieza puede decir con cuánto', 'dice qué pasó con el ejercicio'];

export const FECHAS = [
  { que: 'revisar si Expo ya va dos versiones adelante: subir de una en una es barato, de cuatro no', fecha: '2027-04-26', antes: 0 },
  { que: 'Google Play pide apuntar cada año al Android más nuevo (agosto): revisar targetSdk', fecha: '2027-08-01', antes: 60 },
  { que: 'toca otra revisión a mano de la oficina (docs/oficinas/tecnica.md)', fecha: '2027-03-26', antes: 0 },
];

/** Lo último de un flujo en main. `corridas`: de la más nueva a la más vieja. */
export function evaluarFlujo(nombre, corridas, hoy, diasMax = null) {
  const c = corridas.find((r) => r.status === 'completed' && !['cancelled', 'skipped'].includes(r.conclusion));
  if (!c) return [aviso(`${nombre}: nunca ha terminado en main`)];
  if (c.conclusion !== 'success') return [falla(`${nombre}: la última en main falló (${c.html_url})`)];
  const dias = Math.floor((hoy.getTime() - Date.parse(c.created_at)) / 86_400_000);
  return diasMax && dias > diasMax ? [aviso(`${nombre}: la última es de hace ${dias} días`)] : [];
}

async function pedir(ruta) {
  const token = process.env.GITHUB_TOKEN;
  let r;
  try {
    r = await fetch(`https://api.github.com/repos/${REPO}/${ruta}`, { headers: { 'user-agent': 'oficina', ...(token ? { authorization: `Bearer ${token}` } : {}) }, signal: AbortSignal.timeout(15_000) });
  } catch (e) {
    throw sinRevisar(`GitHub no contestó: ${e.message}`);
  }
  if (!r.ok) throw sinRevisar(`GitHub contestó ${r.status}`);
  return r.json();
}
const corridasDe = async (flujo) => (await pedir(`actions/workflows/${flujo}/runs?branch=main&per_page=10`)).workflow_runs;

/** Una rama es una orden abierta (docs/oficinas/proceso.md). `ramas`: { nombre, enMain: ya está todo en main, fecha: su último cambio }. */
export function evaluarRamas(ramas, hoy) {
  const suyas = ramas.filter((r) => r.nombre !== 'main' && !r.nombre.startsWith('dependabot/'));
  const sobran = suyas.filter((r) => r.enMain).map((r) => r.nombre);
  const viejas = suyas.filter((r) => !r.enMain && diasPara(r.fecha.slice(0, 10), hoy) < -14).map((r) => r.nombre);
  return [
    ...(sobran.length ? [aviso(`${sobran.length} ramas ya están en main y se pueden borrar: ${sobran.join(', ')}`)] : []),
    ...(viejas.length ? [aviso(`${viejas.length} ramas llevan más de dos semanas quietas; termínalas o anota la idea y bórralas: ${viejas.join(', ')}`)] : []),
  ];
}

async function ramasDe() {
  const [ramas, cerrados] = await Promise.all([pedir('branches?per_page=100'), pedir('pulls?state=closed&per_page=100')]);
  // Un pull request aplastado deja otros commits en main: se reconoce porque la punta de la rama es la que se mergeó.
  const mergeadas = new Set(cerrados.filter((p) => p.merged_at && p.base.ref === 'main').map((p) => `${p.head.ref} ${p.head.sha}`));
  return Promise.all(ramas.filter((r) => r.name !== 'main').map(async (r) => {
    if (mergeadas.has(`${r.name} ${r.commit.sha}`)) return { nombre: r.name, enMain: true, fecha: '' };
    const d = await pedir(`compare/main...${encodeURIComponent(r.name)}?per_page=1`);
    // Recién creada, igual que main: todavía no es de nadie.
    if (d.status === 'identical') return { nombre: r.name, enMain: false, fecha: new Date().toISOString() };
    return { nombre: r.name, enMain: d.ahead_by === 0, fecha: d.ahead_by ? (await pedir(`commits/${r.commit.sha}`)).commit.committer.date : '' };
  }));
}

/** Las filas de docs/oficinas/ideas.md: idea, auditoría, estado, prueba y desde cuándo. */
export const leerIdeas = (md) =>
  md.split('\n').filter((l) => /^\| .*\d{4}-\d{2}-\d{2} \|$/.test(l)).map((l) => {
    const [idea, , auditoria, estado, prueba, desde] = l.split('|').slice(1, -1).map((x) => x.trim());
    return { idea, auditoria, estado, prueba, desde };
  });

export const reglas = [
  {
    id: 'dia-vivo',
    que: 'las pestañas saben que cambió el día aunque la app se quede abierta',
    donde: 'repo',
    revisar: (c) =>
      c.archivos(/^apps\/mobile\/src\/app\/(\(tabs\)\/.*|comida|atleta)\.tsx$/).flatMap((f) => {
        const s = c.leer(f);
        const fija = /const today = localDate\(new Date\(\)\)/.test(s);
        const usa = /\btoday\b|setNow\(/.test(s) && /localDate|useToday/.test(s);
        return fija || (usa && !/useToday\(|useOnAwake\(/.test(s)) ? [falla(`${f}: toma la fecha una vez; usa useToday o useOnAwake (lib/awake.ts)`)] : [];
      }),
  },
  {
    id: 'errores-claros',
    que: 'ninguna pantalla enseña el error crudo de la red o de la base',
    donde: 'repo',
    revisar: (c) =>
      c.archivos(PANTALLA).filter((f) => !f.endsWith('ErrorScreen.tsx')).flatMap((f) => {
        const s = c.leer(f);
        return [...s.matchAll(/>\s*\{[^{}]*(?:\berror\.message|\be\.message|\.last_error\s*(?:\?\?|\}))/g), ...s.matchAll(/set(?:Message|Problem|Problems|Error|LoadError)\([^)]*\b(?:e|error)\.message/g)].map((m) => falla(`${f}:${linea(s, m.index)}: usa errorMessage(), que lo dice en español`));
      }),
  },
  {
    id: 'nada-se-borra-solo',
    que: 'nada de lo que anotaste se borra con un solo toque',
    donde: 'repo',
    revisar: (c) =>
      c.archivos(PANTALLA).flatMap((f) => {
        const s = c.leer(f);
        return [...s.matchAll(/label="(?:Descartar|Borrar)[^"]*"\s+onPress=\{\(\) => (?!ask|discardFailed|confirm|setA)[^}]*(?:discard|remove|delete|clear)\w*\(/gi)].map((m) => falla(`${f}:${linea(s, m.index)}: pregunta antes con ask()`));
      }),
  },
  {
    id: 'lo-guardado-al-dia',
    que: 'las pantallas leen lo guardado con useSaved: lo que llega de la nube no se pierde a medio pintar',
    donde: 'repo',
    revisar: (c) => c.archivos(APP).filter((f) => !esPrueba(f) && !f.endsWith('lib/cache.ts') && /import \{[^}]*\bsubscribe\b[^}]*\} from '[^']*\/cache'/.test(c.leer(f))).map((f) => falla(`${f}: se suscribe a mano a lo guardado; usa useSaved`)),
  },
  {
    id: 'salir-sin-ciclo',
    que: 'preguntar antes de salir no deja a la app atorada en un ciclo',
    donde: 'repo',
    revisar: (c) => c.archivos(APP).filter((f) => !esPrueba(f) && /usePreventRemove\(/.test(c.leer(f)) && /\.dispatch\(/.test(c.leer(f))).map((f) => falla(`${f}: repite la salida con el bloqueo puesto; usa \`repeat\` de usePreventRemove`)),
  },
  {
    id: 'lecturas',
    que: 'cada lectura de la nube tiene un límite de tiempo: la app nunca se queda esperando',
    donde: 'repo',
    revisar: (c) =>
      c.archivos(APP).filter((f) => !esPrueba(f)).flatMap((f) => {
        const s = c.leer(f);
        return [...s.matchAll(/\.from\('(\w+)'\)\s*\.select\(/g)].flatMap((m) => (/abortSignal\(/.test(s.slice(m.index, m.index + 700).split(/;\n|,\n\s*supabase/)[0]) ? [] : [falla(`${f}:${linea(s, m.index)}: ${m[1]} sin abortSignal(timeoutSignal())`)]));
      }),
  },
  {
    id: 'memoria',
    que: 'lo guardado se lee y se borra por un solo lado: nada queda en memoria después de borrarlo',
    donde: 'repo',
    revisar: (c) =>
      c.archivos(APP).filter((f) => !esPrueba(f) && !/lib\/(cache|db)\.ts$/.test(f)).flatMap((f) => {
        const s = c.leer(f);
        return [...s.matchAll(/\b(?:from|into|update) cache\b/g)].map((m) => falla(`${f}:${linea(s, m.index)}: usa readCache, writeCache o forgetCache (lib/cache.ts)`));
      }),
  },
  {
    id: 'ventana',
    que: 'los atletas inventados ven el mismo historial que la app',
    donde: 'repo',
    revisar(c) {
      const [, gym, bjj] = /WINDOW = \{ gym: (\d+), bjj: (\d+) \}/.exec(c.leer('packages/core/src/people.ts')) ?? [];
      const h = c.leer('apps/mobile/src/lib/history.ts');
      return h.includes(`DAY_LIMITS = { gym: ${gym}, bjj: ${bjj} }`) && h.includes('fetchSessions(DAY_LIMITS.gym)') && h.includes('fetchBjj(DAY_LIMITS.bjj)') ? [] : [falla('people.ts y fetchDay ya no leen lo mismo: las simulaciones probarían otra app')];
    },
  },
  {
    id: 'pruebas',
    que: 'nadie quitó ni apagó las pruebas de los atletas, del robot ni las demás',
    donde: 'repo',
    revisar(c) {
      const falta = (f, lista) => lista.filter((t) => !c.existe(f) || !c.leer(f).includes(t)).map((t) => falla(`${f}: falta «${t}»`));
      const apagadas = c.archivos(/\.test\.(ts|tsx|mjs)$/).filter((f) => !f.startsWith('tools/oficinas/')).flatMap((f) => [...c.leer(f).matchAll(/\b(?:it|test|describe)\.(only|skip|todo)\b/g)].map((m) => falla(`${f}: hay un .${m[1]}`)));
      return [...falta('packages/core/src/atletas.test.ts', ATLETAS), ...falta('tools/oficinas/tecnica/robot.mjs', ROBOT), ...apagadas];
    },
  },
  {
    id: 'ideas',
    que: 'ninguna idea se da por hecha sin su auditoría de seguridad y su prueba',
    donde: 'repo',
    revisar(c) {
      const filas = leerIdeas(c.leer('docs/oficinas/ideas.md'));
      if (!filas.length) return [falla('docs/oficinas/ideas.md: no pude leer ninguna idea')];
      return filas.flatMap(({ idea, auditoria, estado, prueba, desde }) => {
        const h = [];
        if (!/^(pasa|pasa con condiciones|no pasa|pendiente)\b/i.test(auditoria)) h.push(falla(`«${idea}»: su auditoría no dice pasa, pasa con condiciones, no pasa o pendiente`));
        if (!/^(hecha|elegida|en espera|descartada)$/i.test(estado)) h.push(falla(`«${idea}»: estado «${estado}» desconocido`));
        if (/^(hecha|elegida)$/i.test(estado) && !/^pasa\b/i.test(auditoria)) h.push(falla(`«${idea}»: ${estado.toLowerCase()} sin haber pasado la auditoría de seguridad`));
        if (/^hecha$/i.test(estado)) {
          const archivos = [...prueba.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
          if (!archivos.length || archivos.some((f) => !c.existe(f))) h.push(falla(`«${idea}»: hecha, y su prueba no existe (${prueba || 'vacía'})`));
        }
        if (/^elegida$/i.test(estado) && diasPara(desde, c.hoy) < -60) h.push(aviso(`«${idea}»: elegida desde ${desde} y sin hacerse; hazla o suéltala`));
        return h;
      });
    },
  },
  {
    id: 'piezas',
    que: 'cada pieza de la fábrica tiene solo sus poderes, y el modelo y el esfuerzo que le tocan',
    donde: 'repo',
    revisar(c) {
      const PODERES = { peon: ['Read', 'Grep', 'Glob', 'WebSearch', 'WebFetch'], alfil: ['Read', 'Grep', 'Glob', 'Bash'], caballo: ['Read', 'Grep', 'Glob', 'Edit', 'Write', 'Bash'] };
      const MENTE = { peon: 'sonnet medium', alfil: 'opus high', caballo: 'sonnet medium' };
      const archivos = c.archivos(/^\.claude\/agents\//);
      const faltan = Object.keys(PODERES).filter((p) => !archivos.includes(`.claude/agents/${p}.md`)).map((p) => falla(`.claude/agents/${p}.md: no existe`));
      return [...faltan, ...archivos.flatMap((f) => {
        const permitidas = PODERES[f.match(/^\.claude\/agents\/([a-z]+)\.md$/)?.[1]];
        if (!permitidas) return [falla(`${f}: pieza nueva sin poderes escritos en esta regla`)];
        // Solo estas líneas, una vez cada una: otra (permissionMode, mcpServers) también da poderes.
        const lineas = (c.leer(f).match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? '').split('\n');
        const llaves = lineas.map((l) => l.match(/^(name|description|tools|model|effort): \S/)?.[1] ?? l);
        if (llaves.join() !== 'name,description,tools,model,effort') return [falla(`${f}: arriba solo van name, description, tools, model y effort, en ese orden`)];
        const pieza = f.match(/([a-z]+)\.md$/)[1];
        const mente = `${lineas[3].slice(7)} ${lineas[4].slice(8)}`;
        const otra = mente === MENTE[pieza] ? [] : [falla(`${f}: piensa con «${mente}» y le toca «${MENTE[pieza]}» (docs/oficinas/proceso.md)`)];
        const de_mas = lineas[2].slice(7).split(/,\s*/).filter((x) => !permitidas.includes(x));
        return de_mas.length ? [...otra, falla(`${f}: tiene de más ${de_mas.join(', ')}`)] : otra;
      })];
    },
  },
  {
    id: 'publicar',
    que: 'la app no sale antes que su base, y se publica el mismo paquete que se revisó',
    donde: 'repo',
    revisar(c) {
      const ota = c.leer('.github/workflows/ota.yml');
      const nube = c.leer('.github/workflows/nube.yml');
      const orden = ['tools/prueba/nube-lista.sh', 'expo export --platform android', 'tools/prueba/paquete-real.sh', '--skip-bundler'].map((x) => ota.indexOf(x));
      return [
        ...(orden.some((n, i) => n < 0 || n < (orden[i - 1] ?? 0)) ? [falla('ota.yml: antes de publicar va la nube lista, armar el paquete, revisarlo y publicar ese mismo')] : []),
        ...(/npm test[^\n]*@rolar\/nube/.test(nube) ? [] : [falla('nube.yml: las migraciones se aplican sin correr sus pruebas (@rolar/nube)')]),
        ...(/las migraciones quedan pendientes[^\n]*\n\s*exit 1/.test(nube) ? [] : [falla('nube.yml: si las migraciones no se aplican, tiene que salir en rojo')]),
      ];
    },
  },
  {
    id: 'guiones',
    que: 'lo que corren los flujos se puede correr',
    donde: 'repo',
    revisar(c) {
      const modo = new Map(git('ls-files', '-s', 'tools').split('\n').filter(Boolean).map((l) => [l.split('\t')[1], l.slice(0, 6)]));
      const usados = new Set(c.archivos(FLUJOS).flatMap((f) => [...c.leer(f).matchAll(/(bash |sh |node )?(tools\/[\w/-]+\.(?:sh|mjs))/g)].map((m) => `${m[1] ?? ''}|${m[2]}`)));
      return [...usados].flatMap((u) => {
        const [con, f] = u.split('|');
        if (!c.existe(f)) return [falla(`${f}: un flujo lo llama y no existe`)];
        return !con && f.endsWith('.sh') && modo.get(f) !== '100755' ? [falla(`${f}: sin permiso para correr (git update-index --chmod=+x)`)] : [];
      });
    },
  },
  {
    id: 'peso',
    que: 'la app no engorda: imágenes y pantallas de un tamaño que se puede bajar y mantener',
    donde: 'repo',
    revisar(c) {
      const kb = (re) => Math.round(git('ls-tree', '-rl', 'HEAD', 'apps/mobile').split('\n').filter((l) => re.test(l.split('\t')[1] ?? '')).reduce((n, l) => n + (Number(l.split(/\s+/)[3]) || 0), 0) / 1024);
      const imagenes = kb(/^apps\/mobile\/assets\//);
      const largas = c.archivos(PANTALLA).map((f) => [f, c.leer(f).split('\n').length]).filter(([, n]) => n > 1200);
      return [...(imagenes > 4096 ? [falla(`las imágenes pesan ${imagenes} KB (tope 4096)`)] : imagenes > 3072 ? [aviso(`las imágenes van en ${imagenes} de 4096 KB`)] : []), ...largas.map(([f, n]) => aviso(`${f}: ${n} líneas; pártela antes de que nadie se atreva a tocarla`))];
    },
  },
  {
    id: 'fechas',
    que: 'nada de lo que vence se acerca sin que se sepa',
    donde: 'repo',
    revisar: (c) => FECHAS.filter((f) => diasPara(f.fecha, c.hoy) <= f.antes).map((f) => aviso(`${f.que} (${f.fecha})`)),
  },
  {
    id: 'actualizaciones',
    que: 'lo que se arregla sí llega a los teléfonos',
    donde: 'internet',
    revisar: async (c) => evaluarFlujo('Actualización sin APK', await corridasDe('ota.yml'), c.hoy),
  },
  {
    id: 'principal',
    que: 'las pruebas pasan en main',
    donde: 'internet',
    revisar: async (c) => evaluarFlujo('CI', await corridasDe('ci.yml'), c.hoy),
  },
  {
    id: 'ramas',
    que: 'una rama es una orden abierta: lo que ya está en main o lleva semanas quieto no se acumula',
    donde: 'internet',
    revisar: async (c) => evaluarRamas(await ramasDe(), c.hoy),
  },
];
