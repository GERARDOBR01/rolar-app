import assert from 'node:assert/strict';
import test from 'node:test';

import { revisarRegistro } from './logcat.mjs';

const P = 'com.gerardobr01.rolar';
const l = (pid, resto) => `12-04 10:01:36.564 ${pid} 16769 ${resto}`;
const cuenta = (...lineas) => revisarRegistro(lineas.join('\n')).malas.length;

test('la caída de la herramienta que lee la pantalla no es de Rolar (así salió en un recorrido)', () => {
  const r = revisarRegistro([l(16755, 'E AndroidRuntime: FATAL EXCEPTION: UiAutomation'), l(16755, 'E AndroidRuntime: PID: 16755')].join('\n'));
  assert.equal(r.malas.length, 0);
  assert.equal(r.ajenas.length, 1);
});
test('una caída de Rolar, sí, en cualquier hilo', () => {
  for (const hilo of ['main', 'mqt_v_js', 'UiAutomation']) assert.equal(cuenta(l(5, `E AndroidRuntime: FATAL EXCEPTION: ${hilo}`), l(5, `E AndroidRuntime: Process: ${P}, PID: 5`)), 1, hilo);
});
test('sin saber de quién es, cuenta', () => assert.equal(cuenta(l(5, 'E AndroidRuntime: FATAL EXCEPTION: main')), 1));
test('la de otra app, no; y no se confunde con el proceso de al lado', () => {
  assert.equal(cuenta(l(5, 'E AndroidRuntime: FATAL EXCEPTION: main'), l(5, 'E AndroidRuntime: Process: com.google.android.gms, PID: 5')), 0);
  assert.equal(cuenta(l(5, 'E AndroidRuntime: FATAL EXCEPTION: main'), l(9, 'E AndroidRuntime: Process: com.otra.app, PID: 9')), 1);
});
test('un error de JavaScript, sí; un aviso, no', () => {
  assert.equal(cuenta(l(5, "E ReactNativeJS: TypeError: undefined is not a function")), 1);
  assert.equal(cuenta(l(5, 'W ReactNativeJS: Warning: Error de mentira')), 0);
});
test('un cierre nativo de Rolar, sí; de otro, no', () => {
  assert.equal(cuenta(l(5, `F DEBUG   : pid: 5, tid: 6, name: hermes  >>> ${P} <<<`)), 1);
  assert.equal(cuenta(l(5, `F libc    : Fatal signal 11 (SIGSEGV), code 1 in tid 6 (hermes), pid 5 (${P.slice(-15)})`)), 1);
  assert.equal(cuenta(l(5, 'F libc    : Fatal signal 6 (SIGABRT), code 1 in tid 6 (x), pid 5 (surfaceflinger)')), 0);
});
test('un congelamiento se avisa', () => assert.equal(revisarRegistro(l(5, `E ActivityManager: ANR in ${P} (${P}/.MainActivity)`)).lentas.length, 1));
