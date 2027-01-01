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
const POLITICA = 'web/legal/index.html', PERMISO = 'apps/mobile/src/lib/consent.ts', TERMINOS = 'web/legal/terminos.html', FICHA = 'docs/lanzamiento.md';
const ROTO = [
  ['voz-se-borra', 'el buzón ya no borra el audio', cambiar('apps/mobile/src/lib/outbox.tsx', 'deleteVoiceSession(d.parse_id', 'olvidar(d.parse_id')],
  ['voz-se-borra', 'el borrado queda en un comentario', cambiar('apps/mobile/src/lib/outbox.tsx', '            await deleteVoiceSession(d.parse_id, {', '// await deleteVoiceSession(d.parse_id, {')],
  ['voz-se-borra', 'el archivo se queda', cambiar('apps/mobile/src/lib/outbox.tsx', "storage.from('recordings').remove(", "storage.from('recordings').list(")],
  ['voz-se-borra', 'la política deja de decirlo', cambiar(POLITICA, 'también se van', 'no se van')],
  ['sin-otros-usos', 'el audio para enseñarle a la voz', cambiar('apps/mobile/src/app/confirmar/[id].tsx', 'El audio sigue guardado en tu cuenta.', 'El audio quedó guardado para que la voz aprenda.')],
  ['politica-al-dia', 'cambia la política y nadie lo anota', cambiar(POLITICA, 'Tus datos no se venden', 'Tus datos casi no se venden')],
  ['politica-al-dia', 'la app no sube la versión', cambiar(PERMISO, 'POLICY_VERSION = 5', 'POLICY_VERSION = 4')],
  ['permiso-al-dia', 'cambia lo que se acepta', cambiar(PERMISO, 'Acepto que Rolar guarde', 'Acepto que Rolar guarde y comparta')],
  ['politica-completa', 'sin uno de los derechos', cambiar(POLITICA, '<strong>Oposición:</strong>', '')],
  ['politica-completa', 'sin los plazos', cambiar(POLITICA, '20 días hábiles', 'poco tiempo')],
  ['politica-completa', 'cobrar por pedirlo', cambiar(POLITICA, 'pedir, gratis', 'pedir')],
  ['politica-completa', 'sin a dónde escribir', cambiar(POLITICA, 'Cómo pedirlo:</strong> escribe a', 'Cómo pedirlo:</strong> ve a')],
  ['politica-completa', 'la voz deja de ser sensible', cambiar(POLITICA, 'Tu voz, si la usas</strong> <span class="sensible">(sensible)</span>', 'Tu voz, si la usas</strong>')],
  ['politica-completa', 'sin cómo retirar el permiso', cambiar(POLITICA, 'Tu permiso y cómo retirarlo', 'Tu permiso')],
  ['politica-completa', 'sin cuánto se guardan', cambiar(POLITICA, 'mientras tengas cuenta', 'un tiempo')],
  ['politica-completa', 'sin decir que salen de México', cambiar(POLITICA, 'fuera de México', 'confianza')],
  ['politica-completa', 'sin avisar una filtración', cambiar(POLITICA, 'te escribimos de\n    inmediato', 'te escribimos')],
  ['politica-completa', 'sin cómo se avisan los cambios', cambiar(POLITICA, 'la app te lo avisa', 'cambia')],
  ['terminos', 'cambian y nadie lo anota', cambiar(TERMINOS, 'Rolar no cobra', 'Rolar casi no cobra')],
  ['terminos', 'la política no los enlaza', cambiar(POLITICA, 'href="terminos.html"', 'href="./"')],
  ['terminos', 'el alta no los enlaza', cambiar('apps/mobile/src/app/entrar.tsx', 'openURL(TERMS_URL)', 'openURL(PRIVACY_URL)')],
  ['descargo', 'la ficha sin «no es un dispositivo médico»', cambiar(FICHA, 'no es un dispositivo médico', 'es una app')],
  ['descargo', 'la ficha sin mandar a un profesional', cambiar(FICHA, 'consulta a un profesional de la salud', 'usa Rolar')],
  ['misma-edad', 'la app cambia y las páginas no', cambiar('packages/core/src/athlete.ts', 'MIN_AGE = 18', 'MIN_AGE = 13')],
  ['misma-edad', 'los términos dicen otra', cambiar(TERMINOS, '18 años o más', '12 años o más')],
  ['misma-edad', 'la política deja de decirla', { [POLITICA]: base.leer(POLITICA).replaceAll('18', '') }],
  ['misma-edad', 'la ficha dice otra', cambiar(FICHA, '18 años o más', '13 años o más')],
  ['misma-edad', 'la app la escribe a mano', cambiar('apps/mobile/src/app/permiso.tsx', 'tiene {MIN_AGE} años o más', 'tiene 18 años o más')],
  ['politica-completa', 'sin quién responde', cambiar(POLITICA, 'El responsable de tus datos es ', '')],
  ['color', 'vuelve el morado', cambiar('web/legal/estilo.css', '#94291B', '#4A3DEB')],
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
