import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

// Un manifiesto como el de un AAB: protobuf, con cada permiso en su `uses-permission` y uno que solo protege una puerta.
const campo = (n, v) => { const b = Buffer.from(v); const largo = b.length < 128 ? [b.length] : [(b.length & 127) | 128, b.length >> 7]; return Buffer.concat([Buffer.from([n * 8 + 2, ...largo]), b]); };
const nodo = (nombre, attrs = {}, hijos = []) => campo(1, Buffer.concat([campo(3, nombre), ...Object.entries(attrs).map(([k, v]) => campo(4, Buffer.concat([campo(2, k), campo(3, v), Buffer.from([5 * 8, 200, 1])]))), ...hijos.map((h) => campo(5, h))]));
const manifiesto = (permisos) => nodo('manifest', { package: 'x' }, [...permisos.map((p) => nodo('uses-permission', { name: p })), nodo('application', {}, [nodo('service', { name: 'S', permission: 'android.permission.BIND_JOB_SERVICE' })])]);
const URL_ = 'https://real.supabase.co';
// Como lo lee el robot de la tienda, pero armado aquí: un zip con el código y el manifiesto, y un `keytool` que dice la firma.
const revisar = ({ codigo = `${URL_}${['800', '911', '2000'].join('')}`, permisos = ['android.permission.INTERNET', 'android.permission.health.READ_SLEEP'], crudo, firma = 'Owner: CN=Rolar\n\t SHA256: AA:BB' } = {}) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aab-'));
  try {
    for (const d of ['base/assets', 'base/manifest', 'bin']) fs.mkdirSync(path.join(dir, d), { recursive: true });
    fs.writeFileSync(path.join(dir, 'base/assets/index.android.bundle'), codigo);
    fs.writeFileSync(path.join(dir, 'base/manifest/AndroidManifest.xml'), crudo ?? manifiesto(permisos));
    fs.writeFileSync(path.join(dir, 'bin/keytool'), `#!/bin/sh\ncat <<'F'\n${firma}\nF\n`, { mode: 0o755 });
    assert.equal(spawnSync('zip', ['-qr', 'rolar.aab', 'base'], { cwd: dir }).status, 0);
    const r = spawnSync('bash', [path.join(import.meta.dirname, 'aab-real.sh'), path.join(dir, 'rolar.aab'), URL_], { encoding: 'utf8', env: { ...process.env, PATH: `${path.join(dir, 'bin')}:${process.env.PATH}` } });
    return { ok: r.status === 0, dijo: r.stdout + r.stderr };
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
};

test('uno de verdad pasa, y de la firma solo sale la huella', () => {
  const r = revisar();
  assert.ok(r.ok, r.dijo);
  assert.ok(!r.dijo.includes('CN='));
});
test('con la nube de mentira, o sin la real, no', () => {
  assert.match(revisar({ codigo: `${URL_}prueba@ejemplo.com` }).dijo, /de mentira/);
  assert.match(revisar({ codigo: 'nada' }).dijo, /no trae la dirección/);
});
test('con la llave de pruebas, o sin firma, no', () => {
  assert.match(revisar({ firma: 'Owner: CN=Android Debug, O=Android\n\t SHA256: AA' }).dijo, /llave de pruebas/);
  assert.match(revisar({ firma: 'Not a signed jar file' }).dijo, /no va firmado/);
});
test('con un permiso que nadie pidió, no, y dice cuál', () => {
  for (const p of ['android.permission.CAMERA', 'android.permission.health.READ_WEIGHT', 'com.google.android.gms.permission.AD_ID', 'com.android.vending.BILLING', 'com.android.launcher.permission.INSTALL_SHORTCUT', 'com.google.android.providers.gsf.permission.READ_GSERVICES', `com.larguisimo.${'a'.repeat(120)}`]) {
    const r = revisar({ permisos: ['android.permission.INTERNET', p] });
    assert.ok(!r.ok);
    assert.ok(r.dijo.includes(` ${p} `), r.dijo);
  }
});
test('si no puede leer los permisos, no lo da por bueno y lo dice', () => {
  for (const x of [{ permisos: [] }, { crudo: 'nada de esto es un manifiesto' }, { crudo: manifiesto(['android.permission.INTERNET']).subarray(0, 30) }]) assert.match(revisar(x).dijo, /No pude leer/);
});
