// Las reglas con que Seguridad revisa a las demás, rotas a propósito.
import assert from 'node:assert/strict';
import test from 'node:test';

import { contexto, falla } from '../oficina.mjs';
import { oficinasDe } from './flujos.mjs';
import { evaluarAceptado, evaluarDeclaradas, evaluarOficina, reglasDeOficinas, sinPrueba } from './oficinas.mjs';

const HOY = new Date('2026-12-26T12:00:00Z');
const real = contexto({ hoy: HOY });
const mirar = async (id, cambios = {}) => reglasDeOficinas.find((r) => r.id === id).revisar(contexto({ cambios, hoy: HOY }));
const cambiar = (f, de, a) => {
  const s = real.leer(f);
  assert.ok(typeof de === 'string' ? s.includes(de) : de.test(s), `${f} ya no tiene ${de}: esta prueba no rompe nada`);
  return { [f]: s.replace(de, a) };
};
const CI = '.github/workflows/ci.yml';
const LUNES = '.github/workflows/oficinas.yml';
const VIGILANCIA = '.github/workflows/vigilancia.yml';
const TODAS = 'revisar.mjs todas --codigo';
const PRUEBAS = 'tools/oficinas/leyes/reglas.test.mjs';
const ACEPTADO = 'tools/oficinas/seguridad/aceptado.mjs';

/** [regla, qué se rompe, el cambio, qué tiene que decir] */
const ROTOS = [
  ['oficinas', 'CI deja de correrlas', cambiar(CI, TODAS, 'revisar.mjs seguridad --codigo'), /leyes no corre en/],
  ['oficinas', 'CI las corre sin que importe', cambiar(CI, TODAS, `${TODAS} || true`), /leyes no corre en/],
  ['oficinas', 'CI las corre en un comentario', cambiar(CI, `- run: node tools/oficinas/${TODAS}`, `# - run: node tools/oficinas/${TODAS}`), /leyes no corre en/],
  ['oficinas', 'CI sigue aunque fallen', cambiar(CI, TODAS, `${TODAS}\n        continue-on-error: true`), /leyes no corre en/],
  ['oficinas', 'CI ya no corre las pruebas de la app', cambiar(CI, '      - run: npm test\n', ''), /no corre «npm test»/],
  ['oficinas', 'CI ya no revisa los tipos', cambiar(CI, 'npm run typecheck', 'npm run typecheck || true'), /no corre «npm run typecheck»/],
  ['oficinas', 'los tipos pueden fallar', cambiar(CI, '- run: npm run typecheck', '- run: npm run typecheck\n        continue-on-error: true'), /no corre «npm run typecheck»/],
  ['oficinas', 'otra consola para todo el flujo', cambiar(CI, 'jobs:\n', 'defaults:\n  run:\n    shell: bash {0}\n\njobs:\n'), /no corre «npm test»/],
  ['oficinas', 'el trabajo entero no corre', cambiar(CI, '  check:\n', '  check:\n    if: false\n'), /leyes no corre en/],
  ['oficinas', 'CI no corre en los pull requests', cambiar(CI, '  pull_request:\n', ''), /no corre en cada cambio/],
  ['oficinas', 'CI deja una oficina sin probar', cambiar(CI, 'tools/oficinas/*/*.test.mjs', 'tools/oficinas/seguridad/*.test.mjs'), /no corre las pruebas/],
  ['oficinas', 'una no va a la junta', cambiar(LUNES, 'revisar.mjs diseno --estricto', 'revisar.mjs leyes --estricto'), /diseno no va a la junta/],
  ['oficinas', 'va a la junta sin sus avisos', cambiar(LUNES, 'revisar.mjs diseno --estricto', 'revisar.mjs diseno'), /diseno no va a la junta/],
  ['oficinas', 'seguridad va a la junta sin mirar la nube', cambiar(LUNES, 'seguridad --nube --estricto', 'seguridad --estricto'), /seguridad no va a la junta/],
  ['oficinas', 'la junta se queda sin horario', cambiar(LUNES, /- cron:.*/, ''), /ya no tiene horario/],
  ['oficinas', 'la Vigilancia deja de mirar', cambiar(VIGILANCIA, 'revisar.mjs tecnica', 'revisar.mjs tecnica --codigo'), /tecnica tiene reglas que miran la red/],
  ['oficinas', 'una sin documento', { 'docs/oficinas/leyes.md': null }, /leyes no tiene su documento/],
  ['oficinas', 'un documento al que nadie llega', { 'docs/oficinas/README.md': 'Leyes' }, /no lleva a leyes\.md/],
  ['oficinas', 'una carpeta que no está en la lista', { 'tools/oficinas/ventas/reglas.mjs': 'export const reglas = [];' }, /ventas\/reglas\.mjs: esa oficina no está/],
  ['oficinas', 'el guardián con su propia lista', cambiar('tools/oficinas/guardian.mjs', 'of OFICINAS)', "of ['seguridad'])"), /guardian\.mjs no pregunta a todas/],
  ['oficinas', 'la junta con su propia lista', cambiar('tools/oficinas/revisar.mjs', '? OFICINAS :', "? ['seguridad'] :"), /revisar\.mjs no pregunta a todas/],
  ['reglas-con-prueba', 'una oficina sin pruebas', { [PRUEBAS]: null }, /leyes\/terceros: ninguna prueba/],
  ['reglas-con-prueba', 'una regla que solo se nombra', { [PRUEBAS]: "// ['terceros', 'x', y]\nconst ids = ['politica-al-dia', 'terceros'];" }, /leyes\/terceros: ninguna prueba/],
  ['reglas-con-prueba', 'una prueba saltada', { [PRUEBAS]: `${real.leer(PRUEBAS)}\ntest.skip('x', () => {});` }, /leyes.*pruebas apagadas/],
  ['reglas-con-prueba', 'un ciclo de pruebas saltadas', { [PRUEBAS]: `${real.leer(PRUEBAS)}\nfor (const r of reglas) test.todo(r.id);` }, /pruebas apagadas/],
  ['reglas-con-prueba', 'una prueba saltada con opciones', { [PRUEBAS]: `${real.leer(PRUEBAS)}\ntest('x', { skip: true }, () => {});` }, /pruebas apagadas/],
  ['aceptados', 'un riesgo sin razón', cambiar(ACEPTADO, /porque: 'al instalarse[^']*'/, "porque: ''"), /CON_SCRIPT, esbuild: falta su razón/],
  ['aceptados', 'un riesgo sin fecha', cambiar(ACEPTADO, "esbuild: { hasta: '2027-06-26', ", 'esbuild: { '), /CON_SCRIPT, esbuild: falta hasta cuándo/],
  ['aceptados', 'un riesgo para siempre', cambiar(ACEPTADO, "esbuild: { hasta: '2027-06-26'", "esbuild: { hasta: '2099-01-01'"), /más de un año/],
  ['aceptados', 'una lista pelona en otra oficina', { 'tools/oficinas/diseno/aceptado.mjs': "export const COLORES = ['app/x.tsx'];" }, /diseno\/COLORES, app\/x\.tsx: falta su razón/],
  ['aceptados', 'un patrón que acepta todo', { 'tools/oficinas/diseno/aceptado.mjs': 'export const TODO = /./;' }, /diseno\/TODO: no dice su razón/],
  ['aceptados', 'uno que no se puede leer solo', { 'tools/oficinas/diseno/aceptado.mjs': "import './otro.mjs';" }, /no abre solo/],
  ['sin-ocultar', 'truena y dice que está bien', cambiar('tools/oficinas/leyes/reglas.mjs', 'export const reglas', 'try { x(); } catch (e) {\n  return [];\n}\nexport const reglas'), /leyes\/reglas\.mjs:\d+: si algo truena/],
  ['sin-ocultar', 'sin red y dice que está bien', cambiar('tools/oficinas/leyes/reglas.mjs', 'export const reglas', 'pedir().catch(() => []);\nexport const reglas'), /si algo truena/],
];
const hoy = Object.fromEntries(await Promise.all(reglasDeOficinas.map(async (r) => [r.id, await mirar(r.id)])));
for (const [id, que, cambios, dice] of ROTOS)
  test(`${id}: se da cuenta de «${que}»`, async () => {
    const h = (await mirar(id, cambios)).filter((x) => x.nivel === 'falla').map((x) => x.texto);
    assert.ok(h.some((t) => dice.test(t)), h.join('\n') || 'no dijo nada');
    // Y no lo decía ya antes de romperlo.
    assert.ok(!hoy[id].some((x) => dice.test(x.texto)), 'ya fallaba: esta prueba no prueba nada');
  });

test('una oficina con «todas» en cada flujo está completa', () => {
  const nuevas = [{ donde: 'nube' }, { donde: 'repo' }];
  const f = (op) => ({ [CI]: `    steps:\n      - run: node tools/oficinas/revisar.mjs todas --codigo\n`, [LUNES]: `    steps:\n      - run: node tools/oficinas/revisar.mjs todas ${op}\n`, [VIGILANCIA]: '    steps:\n      - if: always()\n        run: |\n          git fetch\n          node tools/oficinas/revisar.mjs todas --nube\n', 'docs/oficinas/ventas.md': 'x', 'docs/oficinas/README.md': '[Ventas](ventas.md)' });
  const ver = (cambios) => evaluarOficina(contexto({ cambios, hoy: HOY }), 'ventas', nuevas);
  assert.deepEqual(ver(f('--nube --estricto')), []);
  assert.equal(ver(f('--estricto')).length, 1);
  assert.equal(ver({}).length, 4 - 1, 'CI ya corre «todas»; faltan el lunes, la Vigilancia y el documento');
});

test('un paso que no corre siempre, o que no puede salir en rojo, no cuenta', () => {
  const firme = (paso) => oficinasDe(`jobs:\n  a:\n    steps:\n${paso}`).map((x) => x.firme);
  assert.deepEqual(firme('      - run: node tools/oficinas/revisar.mjs leyes'), [true]);
  assert.deepEqual(firme('      - if: always()\n        run: node tools/oficinas/revisar.mjs leyes'), [true]);
  for (const x of ["      - if: github.ref == 'x'\n        run: node tools/oficinas/revisar.mjs leyes", '      - run: node tools/oficinas/revisar.mjs leyes | cat', '      - run: node tools/oficinas/revisar.mjs leyes; true', '      - run: echo node tools/oficinas/revisar.mjs leyes', '      - run: |\n          set +e\n          node tools/oficinas/revisar.mjs leyes', '      - run: |\n          exit 0\n          node tools/oficinas/revisar.mjs leyes', '      - shell: bash {0}\n        run: |\n          node tools/oficinas/revisar.mjs leyes\n          echo listo']) assert.deepEqual(firme(x), [false], x);
});

test('una regla se da por probada con su fila, su llamada o su función', () => {
  const r = (id, revisar = () => []) => ({ id, revisar });
  const evaluarX = () => [];
  assert.deepEqual(sinPrueba([r('a')], "['a', 'se rompe', cambio],"), []);
  assert.deepEqual(sinPrueba([r('a')], "await mirar('a', { x: 1 })"), []);
  assert.deepEqual(sinPrueba([r('a', () => evaluarX(1))], 'assert.ok(evaluarX(mal))'), []);
  for (const s of ['', "['b', 'a']", "mirar('a')", "// ['a', 'x', y]", "import { evaluarX } from './a.mjs';"]) assert.deepEqual(sinPrueba([r('a', () => evaluarX(1))], s), ['a'], s);
});

test('una regla mal declarada no se esconde', () => {
  const r = (mas) => ({ id: 'a', que: 'x', donde: 'repo', revisar: () => [], ...mas });
  assert.deepEqual(evaluarDeclaradas('x', [r()]), []);
  for (const mal of [{ donde: undefined }, { donde: 'Nube' }, { que: '' }, { id: 'Con Espacio' }, { revisar: 1 }, { revisar: async () => fetch('x') }]) assert.equal(evaluarDeclaradas('x', [r(mal)]).length, 1, JSON.stringify(mal));
  assert.equal(evaluarDeclaradas('x', [r(), r()]).length, 1);
});

test('un riesgo vence; una huella y una fecha no son riesgos, pero tienen que servir', () => {
  const ver = (v, hoy = HOY, oficina = 'x', lista = 'L') => evaluarAceptado(oficina, { [lista]: v }, hoy).map((h) => h.nivel);
  const huella = (v) => ver(v, HOY, 'leyes', 'ACEPTADO');
  const fecha = (v) => ver(v, HOY, 'x', 'FECHAS');
  const riesgo = { hasta: '2027-03-26', porque: 'no se puede alcanzar desde la app' };
  assert.deepEqual(ver({ a: riesgo }), []);
  assert.deepEqual(ver({ a: riesgo }, new Date('2027-04-01')), ['aviso']);
  assert.deepEqual(ver({ a: { ...riesgo, hasta: '2027-02-30' } }), ['falla']);
  assert.deepEqual(huella({ a: { version: 3, huella: '854b684556b695a2' } }), []);
  assert.deepEqual(huella({ a: { huella: 'x' } }), ['falla']);
  // Fuera de su lista, una huella o una fecha es un riesgo sin razón.
  assert.ok(ver({ a: { huella: '0000000000000000' } }).includes('falla'));
  assert.ok(ver({ malo: { que: 'x', fecha: '2099-01-01', antes: 0 } }).includes('falla'));
  assert.deepEqual(huella({ a: { huella: '854b684556b695a2', porque: 'riesgo disfrazado de huella' } }), ['falla']);
  assert.deepEqual(fecha([{ que: 'algo', fecha: '2027-03-26', antes: 0 }]), []);
  assert.deepEqual(fecha([{ que: 'algo', fecha: 'pronto', antes: 0 }]), ['falla']);
  assert.equal(falla('x').nivel, 'falla');
});
