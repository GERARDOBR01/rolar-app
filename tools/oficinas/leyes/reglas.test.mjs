// Cada regla, con un descuido puesto a propósito: tiene que darse cuenta. Y lo de hoy tiene que pasarlas.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { contexto, correr } from '../oficina.mjs';
import { reglas, sirve } from './reglas.mjs';

const base = contexto();
const cambiar = (f, de, a) => {
  const s = base.leer(f);
  assert.ok(s.includes(de), `${f} ya no dice «${de}»: la prueba no prueba nada`);
  return { [f]: s.replace(de, a) };
};
const POLITICA = 'web/legal/index.html', PERMISO = 'apps/mobile/src/lib/consent.ts';
const ROTO = [
  ['politica-al-dia', 'cambia la política y nadie lo anota', cambiar(POLITICA, 'No se venden', 'Casi no se venden')],
  ['politica-al-dia', 'la app no sube la versión', cambiar(PERMISO, 'POLICY_VERSION = 3', 'POLICY_VERSION = 2')],
  ['permiso-al-dia', 'cambia lo que se acepta', cambiar(PERMISO, 'Acepto que Rolar guarde', 'Acepto que Rolar guarde y comparta')],
  ['terceros', 'un paquete con licencia que obliga a abrir el código', cambiar('package-lock.json', '"license": "MIT"', '"license": "GPL-3.0"')],
  ['terceros', 'una letra sin su licencia', { 'apps/mobile/assets/fonts/OFL.txt': null }],
  ['terceros', 'una letra de la que nadie dice el dueño', { 'apps/mobile/assets/fonts/Ajena-Bold.ttf': '' }],
];
const una = async (id, cambios = {}, hoy) => (await correr(reglas.filter((r) => r.id === id), contexto({ cambios, hoy })))[0];

for (const r of reglas) test(`${r.id} pasa hoy`, async () => assert.deepEqual((await una(r.id, {}, new Date('2026-12-28'))).hallazgos, []));
for (const [id, que, cambios] of ROTO) test(`${id} se da cuenta: ${que}`, async () => assert.equal((await una(id, cambios)).estado, 'falla'));
test('las fechas avisan', async () => assert.equal((await una('fechas', {}, new Date('2027-07-01'))).estado, 'aviso'));
test('una licencia doble pasa con una; una compuesta, con todas', () => {
  assert.ok(sirve('(BSD-3-Clause OR GPL-2.0)'));
  assert.ok(sirve('MIT AND OFL-1.1'));
  assert.ok(!sirve('MIT AND GPL-2.0'));
  assert.ok(!sirve(undefined));
});
