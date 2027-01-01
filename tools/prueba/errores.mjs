// ¿La app empezó a fallar en algún teléfono? Lee los avisos de error (decisión 0039) y sale en rojo si hay uno que no se había
// visto antes: GitHub manda el correo. Solo imprime cuántos, en qué pantalla y versión; qué dicen se ve en Supabase:
//   select * from app_errors order by day desc, times desc;
import { pathToFileURL } from 'node:url';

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

export function avisos(nuevos, llenos) {
  return [
    ...llenos.map((r) => `El ${r.day} se llenó el cupo de errores distintos (${TOPE}): puede haber otros que no se guardaron. O la app falla mucho, o alguien lo llenó a propósito.`),
    ...nuevos.map((r) => `Error nuevo en «${String(r.screen).replace(/[^\w()[\]/ -]/g, '')}», versión ${String(r.version).replace(/[^\w.+-]/g, '')}: ${r.times} veces. El detalle, en la tabla app_errors.`),
  ];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const lista = avisos(await sql(NUEVOS), await sql(LLENOS));
  if (!lista.length) console.log('✓ Sin errores nuevos.');
  for (const t of lista) console.log(`::error::${t}`);
  if (lista.length) process.exit(1);
}
