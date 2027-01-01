// Arma lo que hay que correr para devolver un respaldo a una Supabase nueva, en tu computadora y con tu llave. No toca ninguna nube.
//   node tools/respaldo/restaurar.mjs respaldo.rolar "C:\ruta\llave-privada.pem" restaurar.sql
// Cómo se usa, paso a paso: docs/oficinas/restaurar.md
import fs from 'node:fs';

import { open } from './cifrar.mjs';
import { restaurar } from './copia.mjs';

const [file, key, out] = process.argv.slice(2);
if (!out) throw new Error('Faltan datos: el respaldo, tu llave y a dónde va el resultado.');
const b = open(fs.readFileSync(file), fs.readFileSync(key));
// Trae los datos de todos sin cifrar: solo lo puede leer tu usuario. Bórralo al terminar.
fs.writeFileSync(out, restaurar(b), { mode: 0o600, flag: 'wx' });
console.log(`Respaldo del ${b.at}: ${b.accounts.length} cuentas y ${Object.values(b.tables).reduce((n, r) => n + r.length, 0)} filas en ${out}. Bórralo al terminar: va sin cifrar.`);
