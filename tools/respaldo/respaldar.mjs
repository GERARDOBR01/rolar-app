// La copia de la base de Rolar, ya cifrada (decisión 0045): todas las tablas de `public` y las cuentas (id, correo y
// preferencias, sin contraseñas). No lleva los audios. Imprime solo cuántas filas, nunca su contenido.
//   SUPABASE_ACCESS_TOKEN=… node tools/respaldo/respaldar.mjs respaldo.rolar
import fs from 'node:fs';

import { sql } from '../nube/sql.mjs';
import { close } from './cifrar.mjs';
import { copiar } from './copia.mjs';

const out = process.argv[2] ?? 'respaldo.rolar';
const { tables, accounts } = await copiar(sql);
const file = close({ at: new Date().toISOString(), tables, accounts }, fs.readFileSync(new URL('./llave-publica.pem', import.meta.url)));
fs.writeFileSync(out, file);
const all = Object.values(tables);
console.log(`Respaldo cifrado: ${all.length} tablas, ${all.reduce((n, r) => n + r.length, 0)} filas, ${Math.ceil(file.length / 1024)} KB.`);
