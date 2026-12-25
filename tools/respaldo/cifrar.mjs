// Cifrado de los respaldos: AES-256-GCM con una llave nueva cada vez, y esa llave cerrada con la pública (RSA-OAEP) de
// llave-publica.pem. La privada no está en el repo ni en GitHub: solo la tiene el dueño. Formato: «ROLAR1», largo de la
// llave cerrada (2 bytes), llave cerrada, iv (12), sello (16) y lo cifrado.
import crypto from 'node:crypto';
import zlib from 'node:zlib';

const MAGIC = Buffer.from('ROLAR1');
const OAEP = { padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' };

export function close(data, publicKey) {
  const key = crypto.randomBytes(32);
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([c.update(zlib.gzipSync(JSON.stringify(data))), c.final()]);
  const locked = crypto.publicEncrypt({ key: publicKey, ...OAEP }, key);
  const size = Buffer.alloc(2);
  size.writeUInt16BE(locked.length);
  return Buffer.concat([MAGIC, size, locked, iv, c.getAuthTag(), body]);
}

export function open(file, privateKey) {
  if (!file.subarray(0, 6).equals(MAGIC)) throw new Error('No es un respaldo de Rolar.');
  const n = file.readUInt16BE(6);
  const at = 8 + n;
  const key = crypto.privateDecrypt({ key: privateKey, ...OAEP }, file.subarray(8, at));
  const d = crypto.createDecipheriv('aes-256-gcm', key, file.subarray(at, at + 12));
  d.setAuthTag(file.subarray(at + 12, at + 28));
  return JSON.parse(zlib.gunzipSync(Buffer.concat([d.update(file.subarray(at + 28)), d.final()])).toString('utf8'));
}
