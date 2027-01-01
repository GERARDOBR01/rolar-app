// node --test tools/oficinas
// Cada regla, rota a propósito: tiene que darse cuenta.
import assert from 'node:assert/strict';
import test from 'node:test';

import { contexto } from '../oficina.mjs';
import { ATLETAS, evaluarFlujo, evaluarRamas, reglas, ROBOT } from './reglas.mjs';

const HOY = new Date('2026-12-26T12:00:00Z');
const mirar = async (id, cambios = {}, hoy = HOY) => reglas.find((r) => r.id === id).revisar(contexto({ cambios, hoy }));
const real = contexto({ hoy: HOY });
const cambiar = (f, de, a) => {
  assert.ok(real.leer(f).includes(de), `${f} ya no tiene ${de}: esta prueba no rompe nada`);
  return { [f]: real.leer(f).replace(de, a) };
};
const X = 'apps/mobile/src/app/x.tsx';
const HOYT = 'apps/mobile/src/app/(tabs)/index.tsx';
const IDEAS = 'docs/oficinas/ideas.md';

const ROTOS = [
  ['dia-vivo', 'Hoy sin volver a mirar la hora', cambiar(HOYT, 'useOnAwake(', 'useFocusEffect(')],
  ['dia-vivo', 'una fecha fija', cambiar('apps/mobile/src/app/comida.tsx', 'const today = useToday()', 'const today = localDate(new Date())')],
  ['errores-claros', 'el mensaje de la base', { [X]: '<Muted>{error.message}</Muted>' }],
  ['errores-claros', 'lo que guardó la cola', { [X]: "<Muted>{item.last_error ?? 'x'}</Muted>" }],
  ['errores-claros', 'por un estado', { [X]: 'setMessage(e.message)' }],
  ['nada-se-borra-solo', 'descartar sin preguntar', { [X]: '<Button label="Descartar" onPress={() => outbox.discard(id)} />' }],
  ['lo-guardado-al-dia', 'suscribirse a mano a lo guardado', { [X]: "import { readCache, subscribe } from '@/lib/cache';" }],
  ['salir-sin-ciclo', 'repetir la salida a mano', { [X]: 'usePreventRemove(dirty, ({ data }) => navigation.dispatch(data.action));' }],
  ['lecturas', 'sin límite de tiempo', { [X]: "await supabase.from('pains').select('id');\n" }],
  ['memoria', 'borrar solo del disco', { [X]: "db.runSync('delete from cache where key = ?')" }],
  ['ventana', 'la app lee más', cambiar('apps/mobile/src/lib/history.ts', 'gym: 40', 'gym: 60')],
  ['ventana', 'la app ya no usa el tope', cambiar('apps/mobile/src/lib/history.ts', 'fetchSessions(DAY_LIMITS.gym)', 'fetchSessions(60)')],
  ['pruebas', 'sin atletas', { 'packages/core/src/atletas.test.ts': null }],
  ['pruebas', 'una del robot menos', cambiar('tools/oficinas/tecnica/robot.mjs', 'un entreno sin señal no se pierde', 'x')],
  ['pruebas', 'una apagada', { 'packages/core/src/x.test.ts': "it.skip('x')" }],
  ['ideas', 'hecha sin auditoría', { [IDEAS]: '| x | u | pendiente | hecha | `package.json` | 2026-12-26 |' }],
  ['ideas', 'hecha aunque no pasó', { [IDEAS]: '| x | u | no pasa: saca datos | hecha | `package.json` | 2026-12-26 |' }],
  ['ideas', 'hecha con una prueba que no existe', { [IDEAS]: '| x | u | pasa | hecha | `no/hay.test.ts` | 2026-12-26 |' }],
  ['ideas', 'elegida hace meses y olvidada', { [IDEAS]: '| x | u | pasa | elegida | | 2026-09-01 |' }],
  ['publicar', 'sin esperar a la nube', cambiar('.github/workflows/ota.yml', 'tools/prueba/nube-lista.sh', 'true')],
  ['publicar', 'otro paquete del que se revisó', cambiar('.github/workflows/ota.yml', '--skip-bundler', '')],
  ['publicar', 'migraciones sin pruebas', cambiar('.github/workflows/nube.yml', ' -w @rolar/nube', '')],
  ['publicar', 'migraciones pendientes en verde', cambiar('.github/workflows/nube.yml', 'exit 1\n            fi', 'fi')],
  ['guiones', 'uno que no existe', { '.github/workflows/x.yml': 'run: tools/no/existe.sh' }],
  ['peso', 'una pantalla enorme', { [X]: 'x\n'.repeat(1300) }],
];
for (const [id, que, cambios] of ROTOS) test(`${id} se da cuenta: ${que}`, async () => assert.ok((await mirar(id, cambios)).length > 0));

for (const r of reglas.filter((x) => x.donde === 'repo')) test(`${r.id}: hoy está bien`, async () => assert.deepEqual(await mirar(r.id), []));

test('fechas avisa cuando se acercan', async () => assert.ok((await mirar('fechas', {}, new Date('2027-07-01'))).length));

test('un flujo rojo en main es una falla, y uno cancelado no cuenta', () => {
  const r = (conclusion, created_at = '2026-12-25T00:00:00Z') => ({ status: 'completed', conclusion, created_at, html_url: 'u' });
  assert.equal(evaluarFlujo('x', [r('failure'), r('success')], HOY)[0].nivel, 'falla');
  assert.deepEqual(evaluarFlujo('x', [{ status: 'in_progress' }, r('cancelled'), r('success')], HOY), []);
  assert.equal(evaluarFlujo('x', [r('success', '2026-10-01T00:00:00Z')], HOY, 30)[0].nivel, 'aviso');
  assert.equal(evaluarFlujo('x', [], HOY)[0].nivel, 'aviso');
});
test('ramas: avisa de lo mergeado y de lo que lleva semanas quieto, no de lo de ahora', () => {
  const r = (nombre, enMain, fecha = '2026-12-25T00:00:00Z') => ({ nombre, enMain, fecha });
  assert.deepEqual(evaluarRamas([r('main', true), r('nueva', false), r('dependabot/x', false, '2026-01-01T00:00:00Z')], HOY), []);
  const h = evaluarRamas([r('lista', true, ''), r('olvidada', false, '2026-12-01T00:00:00Z')], HOY);
  assert.equal(h.length, 2);
  assert.match(JSON.stringify(h[0]), /lista/);
  assert.match(JSON.stringify(h[1]), /olvidada/);
});
test('piezas: a un peón o a un alfil no se le dan más poderes', async () => {
  assert.deepEqual(await mirar('piezas'), []);
  assert.equal((await mirar('piezas', cambiar('.claude/agents/peon.md', 'tools: Read', 'tools: Bash, Read'))).length, 1);
  assert.equal((await mirar('piezas', cambiar('.claude/agents/alfil.md', 'tools: Read', 'tools: Edit, Read'))).length, 1);
  assert.equal((await mirar('piezas', cambiar('.claude/agents/caballo.md', 'tools: Read', 'tools: WebFetch, Read'))).length, 1);
  for (const linea of ['permissionMode: bypassPermissions', 'mcpServers: gmail', 'tools: Bash']) assert.equal((await mirar('piezas', cambiar('.claude/agents/peon.md', 'model: sonnet', `model: sonnet\n${linea}`))).length, 1, linea);
  assert.equal((await mirar('piezas', cambiar('.claude/agents/peon.md', 'tools:', 'otra:'))).length, 1);
  assert.equal((await mirar('piezas', cambiar('.claude/agents/alfil.md', 'model: opus', 'model: sonnet'))).length, 1);
  assert.equal((await mirar('piezas', cambiar('.claude/agents/alfil.md', 'effort: high', 'effort: low'))).length, 1);
  assert.equal((await mirar('piezas', cambiar('.claude/agents/caballo.md', 'model: sonnet', 'model: opus'))).length, 1);
});
test('las listas no están vacías', () => assert.ok(ATLETAS.length >= 6 && ROBOT.length >= 8));
