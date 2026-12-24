// node --test tools/respaldo
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';

import { close, open } from './cifrar.mjs';

const pair = () => crypto.generateKeyPairSync('rsa', { modulusLength: 3072 });
const data = { at: 'hoy', tables: { pains: [{ note: 'la rodilla, ñ' }] }, accounts: [] };

test('lo que se cierra se abre igual, y no se lee nada por fuera', () => {
  const k = pair();
  const file = close(data, k.publicKey);
  assert.deepEqual(open(file, k.privateKey), data);
  assert.ok(!file.includes('rodilla'));
});
test('con otra llave o con un byte cambiado, no abre', () => {
  const k = pair();
  const file = close(data, k.publicKey);
  assert.throws(() => open(file, pair().privateKey));
  file[file.length - 1] ^= 1;
  assert.throws(() => open(file, k.privateKey));
});
