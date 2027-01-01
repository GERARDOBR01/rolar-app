// Que apk-real.sh sí se dé cuenta, en el APK y en el AAB: paquetes inventados con un «bundle» de texto.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const GUION = fileURLToPath(new URL('./apk-real.sh', import.meta.url));
const URL_NUBE = 'https://inventada.supabase.co';
const BUENO = `${URL_NUBE} tel:${['800', '911', '2000'].join('')}`;

function revisar(nombre, dentro, bundle) {
  const dir = mkdtempSync(path.join(tmpdir(), 'paquete-'));
  try {
    mkdirSync(path.join(dir, path.dirname(dentro)), { recursive: true });
    writeFileSync(path.join(dir, dentro), bundle);
    assert.equal(spawnSync('zip', ['-q', nombre, dentro], { cwd: dir }).status, 0);
    return spawnSync('bash', [GUION, path.join(dir, nombre), URL_NUBE]).status;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

for (const [nombre, dentro] of [
  ['rolar.apk', 'assets/index.android.bundle'],
  ['rolar.aab', 'base/assets/index.android.bundle'],
]) {
  test(`${nombre}: pasa el de verdad y no pasa el de mentira`, () => {
    assert.equal(revisar(nombre, dentro, BUENO), 0);
    assert.notEqual(revisar(nombre, dentro, BUENO.replace(URL_NUBE, 'http://localhost')), 0);
    assert.notEqual(revisar(nombre, dentro, `${BUENO} prueba@ejemplo.com`), 0);
    assert.notEqual(revisar(nombre, dentro, URL_NUBE), 0);
  });
}
