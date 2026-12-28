// Cada regla, con un descuido puesto a propósito: tiene que darse cuenta. Y el código de hoy tiene que pasarlas.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { HUELLA, logo, SEGURO } from '../../marca/logo.mjs';
import { THEME } from '../../marca/tema.mjs';
import { contexto, correr, RAIZ } from '../oficina.mjs';
import { abrirPng, esMorado, fueraDelCirculo, sinNombre } from './medir.mjs';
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
const una = async (id, cambios = {}, imagenes = {}) => (await correr(reglas.filter((r) => r.id === id), { ...contexto({ cambios }), imagenes }))[0];
/** Un archivo de hoy con un descuido. Si el texto ya no está, la prueba no estaría rompiendo nada. */
const con = (f, de, a) => {
  const s = fs.readFileSync(path.join(RAIZ, f), 'utf8');
  assert.ok(s.includes(de), `${f} ya no dice «${de}»`);
  return { [f]: s.replace(de, a) };
};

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
  assert.deepEqual((await una('voz', { [X]: "const cortes = '[.!¡?¿]|\\\\b(?:pero)\\\\b';" })).hallazgos, []);
  assert.equal((await una('voz', { [X]: "const mal = '¡Bien! [a]|\\\\b';" })).hallazgos.length, 1);
});

const APP = 'apps/mobile/app.json';
const CORREO = 'supabase/templates/confirmar.html';
const FRENTE = 'apps/mobile/assets/images/android-icon-foreground.png';
const ICONO = 'apps/mobile/assets/images/icon.png';
const png = (f) => fs.readFileSync(path.join(RAIZ, f));
const cachar = (id, que, cambios, imagenes, dice) => test(`${id} se da cuenta: ${que}`, async () => {
  const r = await una(id, typeof cambios === 'function' ? cambios() : cambios, imagenes);
  assert.equal(r.estado, 'falla');
  if (dice) assert.match(r.hallazgos.map((h) => h.texto).join('\n'), dice);
});

cachar('sin-morado', 'el botón morado en un correo', () => con(CORREO, '#9C3024', '#4E46EA'), {}, /confirmar\.html/);
cachar('sin-morado', 'el morado en la app nativa', () => con(APP, '#FBF0DF', '#4A3DEB'), {}, /app\.json/);
cachar('sin-morado', 'el morado en las páginas legales, con o sin transparencia', { 'web/legal/x.css': 'a{color:rgba(74, 61, 235, .5)}' }, {}, /x\.css/);
cachar('sin-morado', 'el morado en la página', { 'tools/marca/x.mjs': "const C = { tapete: '#7A2FE0' };" });
test('la cinta morada y la ciruela sí pueden', async () => {
  assert.deepEqual(['#54415F', '#1B1026', '#453950', '#0F5F5C', '#9C3024'].filter(esMorado), []);
  assert.deepEqual((await una('sin-morado', { 'apps/mobile/src/x.ts': "  purple: { cloth: '#6A3FB5' }," })).hallazgos, []);
});

cachar('logo', 'cambiaron el dibujo y no los íconos', () => con(HUELLA, JSON.parse(png(HUELLA)).dibujo, 'otra'), {}, /cambió el dibujo/);
cachar('logo', 'un ícono hecho a mano', {}, { [ICONO]: png('tools/marca/play/icono-512.png') }, /icon\.png no salió del guion/);
cachar('logo', 'un dibujo que Android recorta', {}, { [FRENTE]: png('apps/mobile/assets/images/splash-icon.png') }, /círculo seguro/);
cachar('logo', 'un ícono con transparencia para las tiendas', {}, { [ICONO]: png(FRENTE) }, /lleva transparencia/);
test('el círculo seguro se mide de verdad: un poco más chico ya no cabe', () => {
  const f = abrirPng(png(FRENTE));
  assert.equal(fueraDelCirculo(f, SEGURO, logo.sangra), 0);
  assert.ok(fueraDelCirculo(f, SEGURO * 0.93, logo.sangra) > 0, 'el dibujo llena el círculo');
  assert.ok(fueraDelCirculo(f, SEGURO, null) > 0, 'el brazo sí sale, y solo por donde se dijo');
});

cachar('arranque', 'el arranque en negro', () => con(APP, '#1F151B', '#000000'), {}, /oscuro/);
cachar('arranque', 'el fondo del ícono de otro color', () => con(APP, logo.color, '#0F5F5C'), {}, /el ícono/);
cachar('contraste', 'una letra apagada que no se lee', () => con(THEME, "muted: '#6B564E'", "muted: '#A8968C'"), {}, /muted en bg/);
cachar('contraste', 'un lugar con el botón muy claro', () => con(THEME, "lago: { solid: '#54415F'", "lago: { solid: '#B79BC6'"), {}, /lago/);
cachar('correos', 'un color que no es de la app', () => con(CORREO, 'color: #6B564E', 'color: #123456'), {}, /no está en theme/);
cachar('correos', 'una letra que no se lee sobre su caja', () => con(CORREO, 'color: #6B564E', 'color: #C9B49C'), {}, /de contraste/);
cachar('correos', 'algo que Gmail quita', () => con(CORREO, '<table', '<style>a{}</style><table'), {}, /Gmail/);
cachar('con-nombre', 'un botón con solo un ícono', { [X]: '<Pressable onPress={go}><Icon name="close" /></Pressable>' });
cachar('con-nombre', 'un ícono dentro de una caja, a veces', { [X]: '<Pressable onPress={() => go()}><View>{on && <Icon name="check" />}</View></Pressable>' });
cachar('con-nombre', 'una etiqueta vacía', { [X]: '<Pressable accessibilityLabel="" onPress={go}><Icon name="close" /></Pressable>' });
test('un botón con letra, con etiqueta o que no se anuncia sí pasa', () => {
  for (const s of ['<Pressable accessibilityLabel="Cerrar"><Icon name="close" /></Pressable>', '<Pressable><Icon name="plus" /><Text>Agregar</Text></Pressable>', '<Pressable {...props}><Icon name="plus" /></Pressable>', '<Pressable accessible={false}><Icon name="plus" /></Pressable>', '<Pressable>{children}</Pressable>']) assert.deepEqual(sinNombre(s), [], s);
});
