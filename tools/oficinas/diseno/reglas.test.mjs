// Cada regla, con un descuido puesto a propósito: tiene que darse cuenta. Y el código de hoy tiene que pasarlas.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { contexto, correr } from '../oficina.mjs';
import { reglas } from './reglas.mjs';

const X = 'apps/mobile/src/app/x.tsx';
const ROTO = [
  ['colores', 'un color en la pantalla', "const s = { color: '#ff0000' };"],
  ['colores', 'un color con transparencia', "const s = { color: 'rgba(0, 0, 0, 0.5)' };"],
  ['voz', 'un signo de admiración', "<Text>{'¡Muy bien!'}</Text>"],
  ['voz', 'un emoji', '<Text>Listo 💪</Text>'],
  ['voz', 'hablar de usted', "const t = 'Anote usted su peso';"],
  ['estilos', 'un color en StyleSheet.create', 'const s = StyleSheet.create({ a: { backgroundColor: colors.light.bg } });'],
  ['tacto', 'un botón chico', "<Pressable onPress={() => go()} style={styles.b}>\n  b: { width: 36, height: 36 },"],
];
const una = async (id, cambios = {}) => (await correr(reglas.filter((r) => r.id === id), contexto({ cambios })))[0];

for (const r of reglas) test(`${r.id} pasa hoy`, async () => assert.deepEqual((await una(r.id)).hallazgos, []));
for (const [id, que, texto] of ROTO) test(`${id} se da cuenta: ${que}`, async () => assert.equal((await una(id, { [X]: texto })).estado, 'falla'));
test('un margen de adorno no cuenta', async () => {
  assert.equal((await una('tacto', { [X]: '<Pressable hitSlop={0} onPress={() => go()} style={styles.b}>\n  b: { width: 36, height: 36 },' })).estado, 'falla');
});
test('un botón chico con margen para el dedo sí pasa', async () => {
  assert.deepEqual((await una('tacto', { [X]: '<Pressable hitSlop={4} onPress={() => go()} style={styles.b}>\n  b: { width: 36, height: 36 },' })).hallazgos, []);
});
test('lo que no es texto para leer no cuenta', async () => {
  assert.deepEqual((await una('voz', { [X]: 'const a = b !== c && !d; // ¡Ojo! 💪' })).hallazgos, []);
});
