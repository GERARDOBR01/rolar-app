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

/** Corre las reglas que tocan. Una regla que truena no está bien: es una falla. */
export async function correr(reglas, ctx, { nube = false, codigo = false } = {}) {
  return Promise.all(
    reglas.map(async (r) => {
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

/** Los avisos no bajan la nota. Lo que no se revisó no la sube: no hay 10 con algo sin mirar. */
export function calificar(resultados) {
  const cuantos = (e) => resultados.filter((r) => r.estado === e).length;
  const revisadas = resultados.length - cuantos('sin revisar');
  const nota = revisadas ? Math.floor((10 * (revisadas - cuantos('falla')) * 10) / revisadas) / 10 : 0;
  return { nota, revisadas, total: resultados.length, fallas: cuantos('falla'), avisos: cuantos('aviso'), completa: revisadas === resultados.length };
}

const SIGNO = { bien: '✓', falla: '✗', aviso: '!', 'sin revisar': '·' };

export function reporte(nombre, resultados, { publico = false } = {}) {
  const c = calificar(resultados);
  const lineas = [`Oficina de ${nombre}`, ''];
  for (const { regla, estado, hallazgos } of resultados) {
    lineas.push(`${SIGNO[estado]} ${regla.id}: ${regla.que}`);
    // El registro de Actions es público: ahí no se cuenta el detalle de una falla de la nube, solo qué regla fue.
    if (publico && regla.reservado && estado !== 'sin revisar') {
      if (hallazgos.length) lineas.push(`    ${estado}: el detalle no se escribe en público. Córrela en tu computadora.`);
    } else for (const h of hallazgos) lineas.push(`    ${h.nivel ? `${h.nivel}: ` : ''}${h.texto}`);
  }
  lineas.push('', `${c.nota}/10 en ${c.revisadas} de ${c.total} reglas: ${c.fallas} fallas, ${c.avisos} avisos${c.completa ? '' : `, ${c.total - c.revisadas} sin revisar`}.`);
  return { texto: lineas.join('\n'), ...c };
}
