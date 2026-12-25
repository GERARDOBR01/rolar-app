// Abre un respaldo en tu computadora, con tu llave. Sin tercer argumento solo dice qué trae.
//   node tools/respaldo/abrir.mjs respaldo.rolar "C:\ruta\llave-privada.pem" [salida.json]
import fs from 'node:fs';

import { open } from './cifrar.mjs';

const [file, key, out] = process.argv.slice(2);
const b = open(fs.readFileSync(file), fs.readFileSync(key));
console.log(`Respaldo del ${b.at}: ${b.accounts.length} cuentas.`);
for (const [t, rows] of Object.entries(b.tables)) console.log(`  ${t}: ${rows.length}`);
if (out) fs.writeFileSync(out, JSON.stringify(b, null, 1));
