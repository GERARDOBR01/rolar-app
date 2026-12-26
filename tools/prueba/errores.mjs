// ¿La app empezó a fallar en algún teléfono? Lee los avisos de error (decisión 0039) y sale en rojo si hay uno que no se había
// visto antes: GitHub manda el correo. Solo imprime cuántos, en qué pantalla y versión; qué dicen se ve en Supabase:
//   select * from app_errors order by day desc, times desc;
import { sql } from '../nube/sql.mjs';

// Nuevo: la primera vez que salió ese error en esa pantalla fue ayer u hoy.
const rows = await sql(`
  select screen, max(version) as version, sum(times)::int as times
  from (select *, min(day) over (partition by screen, message) as first_day from public.app_errors) e
  where first_day >= current_date - 1
  group by screen order by times desc`);
if (!rows.length) console.log('✓ Sin errores nuevos.');
for (const r of rows) console.log(`::error::Error nuevo en «${String(r.screen).replace(/[^\w()[\]/ -]/g, '')}», versión ${String(r.version).replace(/[^\w.+-]/g, '')}: ${r.times} veces. El detalle, en la tabla app_errors.`);
if (rows.length) process.exit(1);
