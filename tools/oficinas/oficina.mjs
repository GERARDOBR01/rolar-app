// Lo que comparten las oficinas (docs/oficinas/README.md): qué ve cada una del repo, cómo corre sus reglas y cómo reporta.
// Una regla es { id, que, donde, reservado?, revisar(ctx) }. `donde`: repo, internet, dueño (le toca a mano) o nube.
// `revisar` devuelve una lista de hallazgos: vacía es que está bien.
//   falla(texto)  hay que arreglarlo: sale en rojo.
//   aviso(texto)  hoy no pasa nada, pero va a pasar o conviene cambiarlo.
// Si no se pudo revisar (sin red, sin llave), lanza `sinRevisar(texto)`: nunca cuenta como que está bien.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = fileURLToPath(new URL('../../', import.meta.url));

export const falla = (texto) => ({ nivel: 'falla', texto });
export const aviso = (texto) => ({ nivel: 'aviso', texto });
class SinRevisar extends Error {}
export const sinRevisar = (texto) => new SinRevisar(texto);

export const git = (...args) => execFileSync('git', args, { cwd: RAIZ, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });

/** El repo como lo ve una regla. Las pruebas le cambian un archivo para ver que la regla lo cache. */
export function contexto({ cambios = {}, hoy = new Date() } = {}) {
  const lista = [...new Set([...git('ls-files', '-co', '--exclude-standard').split('\n').filter(Boolean), ...Object.keys(cambios)])]
    .filter((f) => cambios[f] !== null && (f in cambios || fs.existsSync(path.join(RAIZ, f))))
    .sort();
  return {
    hoy,
    archivos: (patron = /./) => lista.filter((f) => patron.test(f)),
    existe: (f) => lista.includes(f),
    leer: (f) => (typeof cambios[f] === 'string' ? cambios[f] : fs.readFileSync(path.join(RAIZ, f), 'utf8')),
  };
}

export const diasPara = (fecha, hoy) => Math.ceil((Date.parse(fecha) - hoy.getTime()) / 86_400_000);

/** De qué depende una regla. Una que no lo dice no se sabe si se miró: es una falla, no un «sin revisar». */
export const DONDE = ['repo', 'internet', 'dueño', 'nube'];

/** Corre las reglas que tocan. Una regla que truena no está bien: es una falla. */
export async function correr(reglas, ctx, { nube = false, codigo = false } = {}) {
  return Promise.all(
    reglas.map(async (r) => {
      if (!DONDE.includes(r.donde)) return { regla: r, estado: 'falla', hallazgos: [falla(`no dice de qué depende (donde: ${r.donde})`)] };
      if (codigo && r.donde !== 'repo') return { regla: r, estado: 'sin revisar', hallazgos: [{ texto: 'no depende del código: se revisa en la Vigilancia' }] };
      if (r.donde === 'nube' && !nube) return { regla: r, estado: 'sin revisar', hallazgos: [{ texto: 'se revisa con --nube, en la Vigilancia' }] };
      try {
        const hallazgos = await r.revisar(ctx);
        const estado = hallazgos.some((h) => h.nivel === 'falla') ? 'falla' : hallazgos.length ? 'aviso' : 'bien';
        return { regla: r, estado, hallazgos };
      } catch (e) {
        if (e instanceof SinRevisar) return { regla: r, estado: 'sin revisar', hallazgos: [{ texto: e.message }] };
        return { regla: r, estado: 'falla', hallazgos: [falla(`la regla no pudo correr: ${e.message}`)] };
      }
    }),
  );
}

/** Una oficina entera. Si sus reglas no abren (un error al escribirlas), es una falla de esa oficina y las demás siguen. */
export async function correrOficina(cargar, ctx, modo) {
  let reglas;
  try {
    reglas = await cargar();
    if (!reglas?.length) throw new Error('no tiene reglas');
  } catch (e) {
    return [{ regla: { id: 'abrir', que: 'la oficina abre', donde: 'repo' }, estado: 'falla', hallazgos: [falla(`no se pudo abrir: ${e.message}`)] }];
  }
  return correr(reglas, ctx, modo);
}

/** Los avisos no bajan la nota. Lo que no se revisó no la sube: no hay 10 con algo sin mirar. */
export function calificar(resultados) {
  const cuantos = (e) => resultados.filter((r) => r.estado === e).length;
  const revisadas = resultados.length - cuantos('sin revisar');
  const nota = revisadas ? Math.floor((10 * (revisadas - cuantos('falla')) * 10) / revisadas) / 10 : 0;
  return { nota, revisadas, total: resultados.length, fallas: cuantos('falla'), avisos: cuantos('aviso'), completa: revisadas === resultados.length };
}

const SIGNO = { bien: '✓', falla: '✗', aviso: '!', 'sin revisar': '·' };

/** Lo que encontró una regla, en renglones. El registro de Actions es público: ahí no se cuenta el detalle de una falla de la nube. */
function detalle({ regla, estado, hallazgos }, publico) {
  if (publico && regla.reservado && estado !== 'sin revisar') return hallazgos.length ? [`    ${estado}: el detalle no se escribe en público. Córrela en tu computadora.`] : [];
  return hallazgos.map((h) => `    ${h.nivel ? `${h.nivel}: ` : ''}${h.texto}`);
}
const cuenta = (c) => `${c.nota}/10 en ${c.revisadas} de ${c.total} reglas: ${c.fallas} fallas, ${c.avisos} avisos${c.completa ? '' : `, ${c.total - c.revisadas} sin revisar`}.`;

export function reporte(nombre, resultados, { publico = false } = {}) {
  const c = calificar(resultados);
  const lineas = [`Oficina de ${nombre}`, ''];
  for (const r of resultados) lineas.push(`${SIGNO[r.estado]} ${r.regla.id}: ${r.regla.que}`, ...detalle(r, publico));
  lineas.push('', cuenta(c));
  return { texto: lineas.join('\n'), ...c };
}

/** La junta: un renglón por oficina, lo que hay que arreglar, y al final qué quedó sin revisar y por qué. */
export function junta(oficinas, { publico = false } = {}) {
  const lineas = ['La junta de las oficinas', ''];
  const mal = [];
  const porque = new Map();
  for (const { nombre, resultados } of oficinas) {
    const c = calificar(resultados);
    lineas.push(`${SIGNO[c.fallas ? 'falla' : c.avisos ? 'aviso' : c.completa ? 'bien' : 'sin revisar']} ${nombre}: ${cuenta(c)}`);
    for (const r of resultados) {
      if (r.estado === 'falla' || r.estado === 'aviso') mal.push(`${SIGNO[r.estado]} ${nombre}, ${r.regla.id}: ${r.regla.que}`, ...detalle(r, publico));
      if (r.estado === 'sin revisar') {
        const p = r.hallazgos[0]?.texto || 'no dijo por qué';
        porque.set(p, [...(porque.get(p) ?? []), `${nombre}/${r.regla.id}`]);
      }
    }
  }
  if (mal.length) lineas.push('', 'Por arreglar', ...mal);
  lineas.push('', porque.size ? 'Sin revisar' : 'No quedó nada sin revisar.');
  for (const [p, ids] of porque) lineas.push(`· ${p}: ${ids.join(', ')}`);
  return { texto: lineas.join('\n'), ...calificar(oficinas.flatMap((o) => o.resultados)) };
}
