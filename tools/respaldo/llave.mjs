// Pone en el repo la llave con la que se cierran los respaldos, sacada de la tuya. La tuya no se copia ni se mueve: solo se
// lee aquí, en tu computadora. Lo que queda (llave-publica.pem) sirve para cerrar y no para abrir, así que puede ser pública.
//   node tools/respaldo/llave.mjs "C:\ruta\llave-privada.pem"
//   node tools/respaldo/llave.mjs --nueva "C:\ruta\llave-privada.pem"     si no tienes: hace una nueva en esa ruta
import crypto from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const nueva = process.argv[2] === '--nueva';
const ruta = process.argv[nueva ? 3 : 2];
if (!ruta) throw new Error('Di dónde está tu llave privada.');
if (nueva) {
  const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 4096 });
  // `wx`: si ya hay una, no la pisa. Sin ella no se abren los respaldos de antes.
  fs.writeFileSync(ruta, privateKey.export({ type: 'pkcs8', format: 'pem' }), { flag: 'wx', mode: 0o600 });
  console.log(`Tu llave privada quedó en ${ruta}. Guarda otra copia en una USB: sin ella no se abre ningún respaldo.`);
}
const publica = crypto.createPublicKey(fs.readFileSync(ruta));
if (publica.asymmetricKeyType !== 'rsa' || publica.asymmetricKeyDetails.modulusLength < 3072) throw new Error('Debe ser una llave RSA de 3072 o más.');
const out = process.env.ROLAR_LLAVE_PUBLICA || fileURLToPath(new URL('./llave-publica.pem', import.meta.url));
fs.writeFileSync(out, publica.export({ type: 'spki', format: 'pem' }));
console.log(`Listo: ${out}. Esa sí va al repo.`);
