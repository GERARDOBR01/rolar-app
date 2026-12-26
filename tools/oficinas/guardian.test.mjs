// El guardián, con cambios peligrosos puestos a propósito: ninguno debe pasar callado, y lo normal no debe estorbar.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dudas, FLUJOS, flujosQueFaltan, responder } from './guardian.mjs';

const c = (archivo, mas = [], menos = [], estado = 'M') => ({ archivo, mas, menos, estado });
const MIG = 'supabase/migrations/20270101000000_x.sql';

const DUDOSO = [
  ['editar una migración aplicada', c(MIG, ['select 1;'])],
  ['borrar una tabla', c(MIG, ['drop table gym_sessions;'], [], 'A')],
  ['borrar datos', c(MIG, ['DELETE FROM parses where true;'], [], 'A')],
  ['apagar RLS', c(MIG, ['alter table x disable row level security;'], [], 'A')],
  ['abrir algo a quien no tiene sesión', c(MIG, ['grant execute on function f() to anon;'], [], 'A')],
  ['la política de privacidad', c('web/legal/privacidad.html', ['<p>x</p>'])],
  ['un permiso nativo', c('apps/mobile/app.json', ['"CAMERA"'])],
  ['un paquete nuevo', c('apps/mobile/package.json', ['    "left-pad": "^1.0.0",'])],
  ['aceptar un riesgo', c('tools/oficinas/seguridad/aceptado.mjs', ['x'])],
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

test('una falla pesa más que una duda', () => {
  assert.equal(responder([], []), 'mergea');
  assert.equal(responder([], ['x']), 'dudoso');
  assert.equal(responder(['x'], ['x']), 'no');
});
