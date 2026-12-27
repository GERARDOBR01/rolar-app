// Se apaga una regla a la vez (contesta que todo está bien) y se corren las pruebas de su oficina: alguna tiene que fallar. Si
// todas pasan, a esa regla nadie la cuida: se puede vaciar sin que nadie lo note. Ningún archivo cambia: se apaga al cargarla.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';
import test from 'node:test';

import { cargar, OFICINAS } from '../lista.mjs';
import { contexto, RAIZ } from '../oficina.mjs';

const APAGAR = `data:text/javascript,${encodeURIComponent(`import { registerHooks } from 'node:module';
const [oficina, id] = process.env.REGLA_APAGADA.split('/');
registerHooks({ load(url, ctx, next) {
  const r = next(url, ctx);
  if (!url.endsWith('/tools/oficinas/' + oficina + '/reglas.mjs')) return r;
  return { ...r, source: r.source + '\\n;for (const r of reglas) if (r.id === ' + JSON.stringify(id) + ') r.revisar = () => [];' };
} });`)}`;
// Lo que tarda y no prueba una regla: el Postgres de mentira y abrir revisar.mjs.
const LENTAS = '/^(nube: las consultas|revisar\\.mjs: )/';

const ctx = contexto();
const pruebas = (o) => ctx.archivos(new RegExp(`^tools/oficinas/${o}/(?!mutantes)[^/]+\\.test\\.mjs$`));
/** Corre un archivo de pruebas; con `apagada`, sin esa regla. */
const correr = (f, apagada) =>
  new Promise((ok) => {
    const env = { ...process.env, REGLA_APAGADA: apagada };
    delete env.NODE_TEST_CONTEXT;
    execFile(process.execPath, [...(apagada ? ['--import', APAGAR] : []), '--test-reporter=tap', ...(apagada ? [`--test-skip-pattern=${LENTAS}`] : []), f], { cwd: RAIZ, env, maxBuffer: 1 << 26 }, (_e, out) => ok({ corrio: /^# tests [1-9]/m.test(out), fallan: [...out.matchAll(/^not ok \d+ - (.*)$/gm)].map((m) => m[1]), out }));
  });

test('ninguna regla es de adorno: al apagarla, sus pruebas fallan', async () => {
  const sanas = new Map();
  const cola = [];
  for (const o of OFICINAS) {
    for (const f of pruebas(o)) cola.push(async () => sanas.set(f, await correr(f)));
  }
  const todas = async (tareas) => {
    const pendientes = [...tareas];
    await Promise.all(Array.from({ length: availableParallelism() }, async () => { while (pendientes.length) await pendientes.shift()(); }));
  };
  await todas(cola);
  assert.deepEqual([...sanas].filter(([, r]) => !r.corrio).map(([f]) => f), [], 'estas no corren');
  assert.deepEqual([...sanas].filter(([, r]) => !/^# skipped 0$/m.test(r.out) || !/^# todo 0$/m.test(r.out)).map(([f]) => f), [], 'estas tienen pruebas saltadas');

  /** Si alguna prueba se da cuenta de que esta regla ya no mira. Primero el archivo que la nombra: casi siempre basta con ese. */
  const seNota = async (o, id) => {
    const nombra = (f) => Number(ctx.leer(f).includes(`'${id}'`));
    for (const f of pruebas(o).sort((a, b) => nombra(b) - nombra(a))) {
      const con = await correr(f, `${o}/${id}`);
      // Una prueba que ya fallaba no dice nada de esta regla: tiene que fallar una nueva.
      if (con.corrio && con.fallan.some((t) => !sanas.get(f).fallan.includes(t))) return true;
    }
    return false;
  };
  // Apagar una que no existe no cambia nada: si esto «se notara», lo de abajo no probaría nada.
  assert.equal(await seNota('leyes', 'no-existe'), false);

  const adorno = [];
  const apagadas = [];
  for (const o of OFICINAS)
    for (const r of await cargar(o))
      apagadas.push(async () => {
        // La que pregunta a la red puede decidir con una función aparte: «reglas-con-prueba» ya vio que la prueben.
        const aparte = !['repo', 'dueño'].includes(r.donde) && /\bevaluar\w+\(/.test(String(r.revisar));
        if (!(await seNota(o, r.id)) && !aparte) adorno.push(`${o}/${r.id}`);
      });
  await todas(apagadas);
  assert.deepEqual(adorno.sort(), [], 'se pueden vaciar sin que ninguna prueba lo note');
});
