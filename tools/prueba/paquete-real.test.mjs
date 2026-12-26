import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const URL_ = 'https://real.supabase.co';
const revisar = (codigo, metadata = true) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'paquete-'));
  try {
    if (metadata) fs.writeFileSync(path.join(dir, 'metadata.json'), '{}');
    if (codigo !== null) fs.writeFileSync(path.join(dir, 'index.hbc'), codigo);
    const r = spawnSync('bash', [path.join(import.meta.dirname, 'paquete-real.sh'), dir, URL_], { encoding: 'utf8' });
    return { ok: r.status === 0, dijo: r.stdout + r.stderr };
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
};
// Inventadas y armadas aquí: escritas enteras, la oficina de seguridad las tomaría por de verdad.
const LLAVE = ['sb', 'secret', 'A1b2C3d4E5f6G7h8I9j0K1', 'aB3dE6gH'].join('_');
const JWT = ['eyJ' + 'a1'.repeat(10), 'eyJ' + 'b2'.repeat(10), 'c3'.repeat(10)].join('.');

test('uno de verdad pasa, también con el prefijo que trae la librería pegado a otra palabra', () => assert.ok(revisar(`x${URL_}yGetVectorsb_secret__internal_exports_and_other_words`).ok));
test('sin la nube real, no', () => assert.ok(!revisar('nada').ok));
test('vacío o sin ser un paquete, no', () => {
  assert.ok(!revisar(null).ok);
  assert.ok(!revisar(URL_, false).ok);
});
for (const m of ['prueba.supabase.co', 'prueba@ejemplo.com', '00000000-0000-4000-8000-000000000001']) test(`con la nube de mentira, no: ${m}`, () => assert.ok(!revisar(`${URL_}${m}`).ok));
for (const [que, k] of Object.entries({ Supabase: LLAVE, JWT, 'llave privada': ['-----BEGIN', 'PRIVATE KEY-----'].join(' ') }))
  test(`con una llave privada, no, y no la imprime: ${que}`, () => {
    const r = revisar(`${URL_}pegado${k}pegado`);
    assert.ok(!r.ok);
    assert.ok(!r.dijo.includes(k));
  });
test('una llave entre miles de coincidencias, tampoco', () => assert.ok(!revisar(`${URL_}\n${`${LLAVE}\n`.repeat(60_000)}`).ok));
