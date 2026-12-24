// La copia de la base de Rolar, ya cifrada (decisión 0045): todas las tablas de `public` y las cuentas (id, correo y
// preferencias, sin contraseñas). No lleva los audios. Imprime solo cuántas filas, nunca su contenido.
//   SUPABASE_ACCESS_TOKEN=… node tools/respaldo/respaldar.mjs respaldo.rolar
import fs from 'node:fs';

import { sql } from '../nube/sql.mjs';
import { close } from './cifrar.mjs';

const out = process.argv[2] ?? 'respaldo.rolar';
const PAGE = 2000;
const quote = (name) => `"${name.replace(/"/g, '""')}"`;

const tables = (await sql(`select table_name as t from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1`)).map((r) => r.t);
// Si esto baja de golpe, algo está mal: mejor en rojo que un respaldo vacío que se ve bien.
if (tables.length < 10) throw new Error(`Solo se vieron ${tables.length} tablas.`);

const data = {};
for (const t of tables) {
  data[t] = [];
  for (let from = 0; ; from += PAGE) {
    const rows = await sql(`select to_jsonb(x) as r from public.${quote(t)} x order by x::text limit ${PAGE} offset ${from}`);
    data[t].push(...rows.map((r) => r.r));
    if (rows.length < PAGE) break;
  }
}
const accounts = await sql(`select id, email, created_at, raw_user_meta_data as meta from auth.users order by created_at`);
if (!accounts.length) throw new Error('No se vio ninguna cuenta.');

const file = close({ at: new Date().toISOString(), tables: data, accounts }, fs.readFileSync(new URL('./llave-publica.pem', import.meta.url)));
fs.writeFileSync(out, file);
console.log(`Respaldo cifrado: ${tables.length} tablas, ${Object.values(data).reduce((n, r) => n + r.length, 0)} filas, ${Math.ceil(file.length / 1024)} KB.`);
