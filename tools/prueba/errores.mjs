// ¿La app empezó a fallar en algún teléfono? Lee los avisos de error (decisión 0039) y sale en rojo si hay uno que no se había
// visto antes: GitHub manda el correo. Qué dicen se ve en Supabase: select * from app_errors order by day desc, times desc;
// El registro de Actions es público y cualquiera con cuenta escribe en esa tabla lo que quiera. Por eso de ella solo se imprimen
// cuentas: la pantalla y la versión salen de este repo, y lo que no se reconoce es «otra».
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { sql } from '../nube/sql.mjs';

/** Los distintos que guarda `report_error` en un día. Es de todos: una sola cuenta puede llenarlo, y lo demás ya no entra. */
export const TOPE = 200;
// Nuevo: la primera vez que salió ese error en esa pantalla fue ayer u hoy.
export const NUEVOS = `
  select screen, max(version) as version, sum(times)::int as times
  from (select *, min(day) over (partition by screen, message) as first_day from public.app_errors) e
  where first_day >= current_date - 1
  group by screen order by times desc`;
export const LLENOS = `
  select day::text as day from public.app_errors where day >= current_date - 1 group by day having count(*) >= ${TOPE} order by day`;

const APP = new URL('../../apps/mobile/', import.meta.url);
/** Las pantallas como las nombra `screenOf` (error-text.ts): sin los grupos entre paréntesis ni «index». */
export const PANTALLAS = new Set([
  'hoy', 'inicio',
  ...fs.readdirSync(fileURLToPath(new URL('src/app/', APP)), { recursive: true })
    .map(String).filter((f) => f.endsWith('.tsx') && !f.endsWith('_layout.tsx'))
    .map((f) => f.slice(0, -4).split(/[\\/]/).filter((s) => !s.startsWith('(') && s !== 'index').join('/')).filter(Boolean),
]);
const VERSION = JSON.parse(fs.readFileSync(new URL('app.json', APP), 'utf8')).expo.version;

export function avisos(nuevos, llenos) {
  const cuenta = new Map();
  for (const r of nuevos) {
    const donde = `${PANTALLAS.has(r.screen) ? `«${r.screen}»` : 'otra pantalla'}, versión ${String(r.version).split(/[^\d.]/)[0] === VERSION ? VERSION : 'otra'}`;
    cuenta.set(donde, (cuenta.get(donde) ?? 0) + Number(r.times));
  }
  return [
    ...llenos.map((r) => `El ${r.day} se llenó el cupo de errores distintos (${TOPE}): puede haber otros que no se guardaron. O la app falla mucho, o alguien lo llenó a propósito.`),
    ...[...cuenta].map(([donde, veces]) => `Error nuevo en ${donde}: ${veces} veces. El detalle, en la tabla app_errors.`),
  ];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const lista = avisos(await sql(NUEVOS), await sql(LLENOS));
  if (!lista.length) console.log('✓ Sin errores nuevos.');
  for (const t of lista) console.log(`::error::${t}`);
  if (lista.length) process.exit(1);
}
