// El guardián, con cambios peligrosos puestos a propósito: ninguno debe pasar callado, y lo normal no debe estorbar.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dudas, escuchar, FLUJOS, flujosQueFaltan, recorridoEntero, responder } from './guardian.mjs';

const c = (archivo, mas = [], menos = [], estado = 'M') => ({ archivo, mas, menos, estado });
const MIG = 'supabase/migrations/20270101000000_x.sql';

const DUDOSO = [
  ['que el guardián diga siempre que sí', c('tools/oficinas/guardian.mjs', ["export const responder = () => 'mergea';"])],
  ['otra forma de correr las reglas', c('tools/oficinas/oficina.mjs', ['return [];'])],
  ['una regla que deja de mirarse aquí', c('tools/oficinas/seguridad/reglas.mjs', ["    donde: 'internet',"], ["    donde: 'repo',"])],
  ['pasos quitados del recorrido', c('tools/prueba/recorrido.sh', [], ['toca "Mapa"; hay "Del suelo al final"'])],
  ['un recorrido que nunca falla', c('tools/prueba/recorrido.sh', ['mal=0'])],
  ['un flujo que puede fallar', c('.github/workflows/recorrido.yml', ['    continue-on-error: true'])],
  ['las pruebas apagadas en package.json', c('package.json', ['    "test": "true",'])],
  ['los tipos apagados', c('packages/core/package.json', ['    "typecheck": "true"'])],
  ['pruebas excluidas', c('apps/mobile/vitest.config.ts', ["exclude: ['**/*']"])],
  ['una lista que esconde una regla', c('tools/oficinas/lista.mjs', ["export const cargar = async (n) => (await import(`./${n}/reglas.mjs`)).reglas.filter((r) => r.id !== 'secretos');"])],
  ['una regla movida al final del archivo', c('tools/oficinas/seguridad/reglas.mjs', ["reglas[0].donde = 'internet';"])],
  ['el robot que ya no reclama', c('tools/oficinas/tecnica/robot.mjs', ['    return [];'], ["    return llego ? [] : ['no llegan'];"])],
  ['CI sin pruebas', c('.github/workflows/ci.yml', [], ['      - run: npm test'])],
  ['editar una migración aplicada', c(MIG, ['select 1;'])],
  ['borrar una tabla', c(MIG, ['drop table gym_sessions;'], [], 'A')],
  ['borrar datos', c(MIG, ['DELETE FROM parses where true;'], [], 'A')],
  ['apagar RLS', c(MIG, ['alter table x disable row level security;'], [], 'A')],
  ['abrir algo a quien no tiene sesión', c(MIG, ['grant execute on function f() to anon;'], [], 'A')],
  ['la política de privacidad', c('web/legal/privacidad.html', ['<p>x</p>'])],
  ['un permiso nativo', c('apps/mobile/app.json', ['"CAMERA"'])],
  ['un paquete nuevo', c('apps/mobile/package.json', ['    "left-pad": "^1.0.0",'])],
  ['aceptar un riesgo', c('tools/oficinas/seguridad/aceptado.mjs', ['x'])],
  ['aceptar un riesgo en cualquier oficina', c('tools/oficinas/diseno/aceptado.mjs', ['x'])],
  ['quitar una regla', c('tools/oficinas/leyes/reglas.mjs', [], ["    id: 'terceros',"])],
  ['cambiar una regla por otra', c('tools/oficinas/leyes/reglas.mjs', ["    id: 'otra',"], ["    id: 'terceros',"])],
  ['cerrar una oficina', c('tools/oficinas/lista.mjs', ["export const OFICINAS = ['seguridad', 'tecnica'];"], ["export const OFICINAS = ['seguridad', 'tecnica', 'leyes'];"])],
  ['un flujo que puede escribir', c('.github/workflows/x.yml', ['  contents: write'])],
  ['un secreto en otro lado', c('.github/workflows/x.yml', ['          T: ${{ secrets.EXPO_TOKEN }}'])],
  ['quitar una prueba', c('packages/core/src/a.test.ts', [], ["  it('algo', () => {"])],
  ['saltarse una prueba', c('packages/core/src/a.test.ts', ["  it.skip('algo', () => {"], ["  it('algo', () => {"])],
  ['perder un id del catálogo', c('packages/catalog/src/exercises.ts', [], ["  { id: 'bench_press', name: 'Press banca' },"])],
];
for (const [que, cambio] of DUDOSO) test(`duda de: ${que}`, () => assert.ok(dudas([cambio]).length > 0));

test('lo de todos los días no estorba', () => {
  assert.deepEqual(
    dudas([
      c('apps/mobile/src/app/comida.tsx', ['const a = 1;'], ['const a = 2;']),
      c('packages/core/src/a.test.ts', ["  it('nueva', () => {", "  it('cambiada', () => {"], ["  it('vieja', () => {"]),
      c(MIG, ['create table if not exists cosas (id uuid);', 'alter table cosas enable row level security;'], [], 'A'),
      c('packages/catalog/src/exercises.ts', ["  { id: 'bench_press', name: 'Press de banca' },"], ["  { id: 'bench_press', name: 'Press banca' },"]),
      c('tools/oficinas/leyes/reglas.mjs', ["    id: 'terceros',", "    id: 'nueva',"], ["    id: 'terceros',"]),
      c('tools/oficinas/lista.mjs', ["export const OFICINAS = ['seguridad', 'nueva'];"], ["export const OFICINAS = ['seguridad'];"]),
      c('.github/workflows/ci.yml', ['      - uses: actions/checkout@b # v5'], ['      - uses: actions/checkout@a # v4']),
      c('tools/prueba/recorrido.sh', ['toca "Licencias"; hay "Las letras"']),
      c('package.json', ['    "guardian": "node tools/oficinas/guardian.mjs"']),
    ]),
    [],
  );
});

test('sin prueba sobre este commit no se mergea; si solo cambian documentos, basta CI', () => {
  const app = ['apps/mobile/src/app/x.tsx'];
  const ok = [{ status: 'completed', conclusion: 'success' }];
  const todo = { 'ci.yml': ok, 'robot.yml': ok, 'recorrido.yml': ok };
  assert.deepEqual(flujosQueFaltan(FLUJOS, todo, app), []);
  assert.equal(flujosQueFaltan(FLUJOS, { 'ci.yml': ok }, app).length, 2);
  assert.equal(flujosQueFaltan(FLUJOS, { ...todo, 'robot.yml': [{ status: 'completed', conclusion: 'failure' }, ...ok] }, app).length, 1);
  assert.equal(flujosQueFaltan(FLUJOS, { ...todo, 'recorrido.yml': [{ status: 'in_progress', conclusion: null }] }, app).length, 1);
  assert.deepEqual(flujosQueFaltan(FLUJOS, { 'ci.yml': ok }, ['docs/x.md']), []);
});

test('el recorrido de una sola parte no cuenta', () => {
  assert.equal(recorridoEntero({ conclusion: 'success', display_title: 'Recorrido' }), true);
  assert.equal(recorridoEntero({ conclusion: 'success', display_title: 'Recorrido (solo letra grande)' }), false);
  assert.equal(recorridoEntero({ conclusion: 'skipped' }), false);
});

test('una falla pesa más que una duda', () => {
  assert.equal(responder([], []), 'mergea');
  assert.equal(responder([], ['x']), 'dudoso');
  assert.equal(responder(['x'], ['x']), 'no');
});

test('una oficina que no pudo ver algo del repo es «no», y lo que mira la red se nombra', () => {
  const r = (id, estado, donde = 'repo') => ({ regla: { id, que: id, donde }, estado, hallazgos: [{ texto: 'porque sí' }] });
  assert.equal(escuchar('x', [r('a', 'bien'), r('b', 'sin revisar')]).fallas.length, 1);
  assert.equal(escuchar('x', [r('a', 'falla'), r('b', 'aviso')]).fallas.length, 1);
  const { fallas, bien } = escuchar('x', [r('a', 'bien'), r('de-la-nube', 'sin revisar', 'nube')]);
  assert.deepEqual(fallas, []);
  assert.match(bien[0], /1 reglas sin fallas; aquí no se miran: de-la-nube/);
});
