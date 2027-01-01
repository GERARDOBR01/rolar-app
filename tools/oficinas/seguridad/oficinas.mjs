// Las reglas con que Seguridad revisa a las demás oficinas, y a ella misma. Una oficina puede fallar callada de cuatro formas:
// que nadie la corra, que sus reglas no miren nada, que acepte un riesgo para siempre o que no diga lo que no vio.
import { cargar, OFICINAS } from '../lista.mjs';
import { aviso, diasPara, DONDE, falla } from '../oficina.mjs';
import { NO_SON_RIESGO } from './aceptado.mjs';
import { corridoFirme, oficinasDe } from './flujos.mjs';

const CI = '.github/workflows/ci.yml';
const LUNES = '.github/workflows/oficinas.yml';
const VIGILANCIA = '.github/workflows/vigilancia.yml';
const GUARDIAN = 'tools/oficinas/guardian.mjs';
const LISTA = 'tools/oficinas/lista.mjs';
const leer = (ctx, f) => (ctx.existe(f) ? ctx.leer(f) : '');
/** Las reglas de todas: { nombre, reglas }. La que no abre ya es una falla suya (correrOficina); aquí se revisan las demás. */
const todas = async () => (await Promise.all(OFICINAS.map(async (nombre) => ({ nombre, reglas: await cargar(nombre).catch(() => null) })))).filter((o) => o.reglas);

/** Dónde tiene que correr una oficina, según de qué dependen sus reglas. */
export function evaluarOficina(ctx, nombre, reglas) {
  const h = [];
  const mira = (donde) => reglas.some((r) => r.donde === donde);
  const corre = (f, pide, niega = []) => oficinasDe(leer(ctx, f)).some((c) => [nombre, 'todas'].includes(c.oficina) && c.firme && pide.every((o) => c.op.includes(o)) && !niega.some((o) => c.op.includes(o)));
  const nube = mira('nube') ? ['--nube'] : [];
  if (!corre(CI, [])) h.push(falla(`${nombre} no corre en ${CI}, o puede fallar sin que se note`));
  if (!corre(LUNES, ['--estricto', ...nube], ['--codigo'])) h.push(falla(`${nombre} no va a la junta de los lunes: ${LUNES} con ${['--estricto', ...nube].join(' ')}`));
  if ((mira('internet') || mira('nube')) && !corre(VIGILANCIA, nube, ['--codigo'])) h.push(falla(`${nombre} tiene reglas que miran la red y ${VIGILANCIA} no las corre`));
  if (!ctx.existe(`docs/oficinas/${nombre}.md`)) h.push(falla(`${nombre} no tiene su documento: docs/oficinas/${nombre}.md`));
  else if (!leer(ctx, 'docs/oficinas/README.md').includes(`](${nombre}.md)`)) h.push(falla(`docs/oficinas/README.md no lleva a ${nombre}.md`));
  return h;
}

/**
 * Las reglas que ninguna prueba rompe. Vale una fila `['id', 'qué se rompe', …]`, una llamada `mirar('id', algo)`, o que la prueba
 * llame a la función `evaluar…` con que la regla decide. Que la prueba de verdad se dé cuenta lo comprueba mutantes.test.mjs.
 */
export function sinPrueba(reglas, pruebas) {
  const s = pruebas.replace(/^\s*(\/\/|import ).*$/gm, '');
  return reglas.filter((r) => {
    if (new RegExp(`(\\[|\\w\\()\\s*'${r.id}'\\s*,\\s*[^\\s\\])]`).test(s)) return false;
    return ![...String(r.revisar).matchAll(/\b(evaluar\w+)\(/g)].some((m) => s.includes(`${m[1]}(`));
  }).map((r) => r.id);
}
/** Una prueba que no corre. Lo que va entre comillas en otra prueba (un descuido puesto a propósito) no cuenta. */
const SALTADA = /^\s*(for \(.*\) )?(await )?(\w+\.)?(it|test|describe)(\.(skip|only|todo)\(|\([^\n]*,\s*\{[^}\n]*\b(skip|only|todo)\s*:)|^\s*t\.(skip|todo)\(/m;

/** Lo que revisa «sin-ocultar» de una oficina. `codigo`: { archivo: texto } de lo suyo, sin pruebas. */
export function evaluarDeclaradas(nombre, reglas, codigo = {}) {
  const h = [];
  const vistos = new Set();
  for (const r of reglas) {
    const id = `${nombre}/${r.id}`;
    if (!/^[a-z][a-z0-9-]*$/.test(r.id ?? '') || !r.que || typeof r.revisar !== 'function') h.push(falla(`${id}: le falta su id, qué cuida o cómo se revisa`));
    if (vistos.has(r.id)) h.push(falla(`${id}: hay dos reglas con ese nombre`));
    vistos.add(r.id);
    if (!DONDE.includes(r.donde)) h.push(falla(`${id}: no dice de qué depende (donde: ${DONDE.join(', ')})`));
    if (r.donde === 'repo' && /\b(fetch|pedir)\(/.test(String(r.revisar))) h.push(falla(`${id}: pregunta a internet y dice que solo mira el repo`));
  }
  for (const [f, s] of Object.entries(codigo)) {
    const i = s.search(/catch\s*(\(\s*\w*\s*\)|\(\{[^}]*\}\))?\s*\{\s*(\/\/[^\n]*\s*)*return \[\]|\.catch\(\s*(\(\s*\w*\s*\)|\w+)\s*=>\s*\[\]/);
    if (i >= 0) h.push(falla(`${f}:${s.slice(0, i).split('\n').length}: si algo truena, contesta que está bien; lanza sinRevisar`));
  }
  return h;
}

const DIA = /^\d{4}-\d{2}-\d{2}$/;
const esFecha = (f) => DIA.test(f ?? '') && !Number.isNaN(Date.parse(f)) && new Date(f).toISOString().startsWith(f);
/** Un riesgo se vuelve a mirar al menos una vez al año. */
const MAX_DIAS = 366;

/**
 * Lo que acepta una oficina. Hay tres cosas: un riesgo (`porque` y `hasta`), una huella de lo ya leído (solo en leyes/ACEPTADO: no vence, falla sola si
 * cambia el texto) y una fecha del calendario (solo en FECHAS: `que`, `fecha`, `antes`). Lo demás no se sabe qué es y no pasa.
 */
export function evaluarAceptado(oficina, exportado, hoy) {
  const h = [];
  for (const [lista, v] of Object.entries(exportado)) {
    const donde = `${oficina}/${lista}`;
    if (Object.hasOwn(NO_SON_RIESGO, donde)) continue;
    if (!v || typeof v !== 'object' || v instanceof RegExp) {
      h.push(falla(`${donde}: no dice su razón ni hasta cuándo`));
      continue;
    }
    for (const [k, e] of Object.entries(v)) {
      const cual = `${donde}, ${Array.isArray(v) ? (e?.que ?? e) : k}`;
      const esObjeto = !!e && typeof e === 'object';
      if (esObjeto && donde === 'leyes/ACEPTADO' && 'huella' in e && !('porque' in e) && !('hasta' in e)) {
        if (!/^[0-9a-f]{16,64}$/.test(e.huella)) h.push(falla(`${cual}: la huella no es una huella`));
      } else if (esObjeto && lista === 'FECHAS' && 'fecha' in e && 'antes' in e) {
        if (!e.que || !esFecha(e.fecha)) h.push(falla(`${cual}: falta qué es, o la fecha no existe`));
      } else {
        if (!esObjeto || typeof e.porque !== 'string' || e.porque.trim().length < 15) h.push(falla(`${cual}: falta su razón (porque)`));
        if (!esObjeto || !esFecha(e.hasta)) h.push(falla(`${cual}: falta hasta cuándo se acepta (hasta: 'AAAA-MM-DD')`));
        else if (diasPara(e.hasta, hoy) > MAX_DIAS) h.push(falla(`${cual}: se acepta por más de un año; nada se acepta para siempre`));
        else if (diasPara(e.hasta, hoy) <= 0) h.push(aviso(`${cual}: se aceptó hasta el ${e.hasta}; vuelve a mirarlo`));
      }
    }
  }
  return h;
}

export const reglasDeOficinas = [
  {
    id: 'oficinas',
    que: 'toda oficina corre en cada cambio, va a la junta de los lunes, la pregunta el guardián y tiene su documento',
    donde: 'repo',
    async revisar(ctx) {
      const h = (await todas()).flatMap((o) => evaluarOficina(ctx, o.nombre, o.reglas));
      // La lista se lee del archivo: así también se ve una carpeta que nadie apuntó.
      const lista = /OFICINAS = \[([^\]]*)\]/.exec(leer(ctx, LISTA))?.[1].match(/\w+/g) ?? [];
      for (const f of ctx.archivos(/^tools\/oficinas\/[^/]+\/reglas\.mjs$/)) if (!lista.includes(f.split('/')[2])) h.push(falla(`${f}: esa oficina no está en ${LISTA} y no la corre nadie`));
      for (const f of [GUARDIAN, 'tools/oficinas/revisar.mjs']) {
        const s = leer(ctx, f).replace(/^\s*\/\/.*$/gm, '');
        if (!/import \{[^}]*\bOFICINAS\b[^}]*\} from '\.\/lista\.mjs'/.test(s) || !/of OFICINAS\)|\? OFICINAS :/.test(s)) h.push(falla(`${f} no pregunta a todas las de ${LISTA}`));
      }
      const ci = leer(ctx, CI).replace(/^\s*#.*$/gm, '');
      if (!/^\s*- run: node --test tools\/oficinas\/\*\.test\.mjs tools\/oficinas\/\*\/\*\.test\.mjs$/m.test(ci)) h.push(falla(`${CI} no corre las pruebas de todas las oficinas`));
      for (const x of ['npm run typecheck', 'npm test', 'npm run lint -w @rolar/mobile']) if (!corridoFirme(ci, x)) h.push(falla(`${CI} no corre «${x}», o puede fallar sin que se note`));
      if (!/^ {2}pull_request:/m.test(ci) || !/^ {4}branches: \[main, 'claude\/\*\*'\]/m.test(ci)) h.push(falla(`${CI} no corre en cada cambio`));
      for (const f of [LUNES, VIGILANCIA]) if (!/^\s*- cron:/m.test(leer(ctx, f))) h.push(falla(`${f} ya no tiene horario`));
      return h;
    },
  },
  {
    id: 'reglas-con-prueba',
    que: 'cada regla de cada oficina tiene una prueba que la rompe, y ninguna prueba de oficinas está apagada',
    donde: 'repo',
    async revisar(ctx) {
      const h = [];
      const de = (re) => ctx.archivos(re).map((f) => ctx.leer(f)).join('\n');
      for (const { nombre, reglas } of await todas()) for (const id of sinPrueba(reglas, de(new RegExp(`^tools/oficinas/${nombre}/[^/]+\\.test\\.mjs$`)))) h.push(falla(`${nombre}/${id}: ninguna prueba la rompe a propósito; no se sabe si mira`));
      for (const f of ctx.archivos(/^tools\/oficinas\/.*\.test\.mjs$/)) if (SALTADA.test(ctx.leer(f))) h.push(falla(`${f} tiene pruebas apagadas`));
      return h;
    },
  },
  {
    id: 'aceptados',
    que: 'todo riesgo aceptado, en cualquier oficina, dice por qué y hasta cuándo',
    donde: 'repo',
    async revisar(ctx) {
      const h = [];
      for (const f of ctx.archivos(/^tools\/oficinas\/[^/]+\/aceptado\.mjs$/)) {
        // Se abre su texto, no el archivo: un aceptado.mjs es una lista, sin importar nada.
        let exportado;
        try {
          exportado = await import(`data:text/javascript,${encodeURIComponent(ctx.leer(f))}`);
        } catch (e) {
          h.push(falla(`${f} no abre solo; ahí van datos y nada más (${e.name})`));
          continue;
        }
        h.push(...evaluarAceptado(f.split('/')[2], exportado, ctx.hoy));
      }
      return h;
    },
  },
  {
    id: 'sin-ocultar',
    que: 'cada regla dice de qué depende, y la que no pudo mirar lo dice en vez de darse por buena',
    donde: 'repo',
    async revisar(ctx) {
      return (await todas()).flatMap(({ nombre, reglas }) =>
        evaluarDeclaradas(nombre, reglas, Object.fromEntries(ctx.archivos(new RegExp(`^tools/oficinas/${nombre}/(?!robot)[^/]+(?<!\\.test)\\.mjs$`)).map((f) => [f, ctx.leer(f)]))),
      );
    },
  },
];
