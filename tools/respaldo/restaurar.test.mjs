// El ensayo de restaurar, con datos inventados y dos bases en memoria (packages/nube): se copia una, se cifra, se abre y se devuelve
// a otra vacía. Un respaldo que nadie ha devuelto no es un respaldo.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';

import { as, newBase } from '../../packages/nube/src/base.ts';
import { close, open } from './cifrar.mjs';
import { copiar as leer, restaurar } from './copia.mjs';

const ANA = '00000000-0000-4000-8000-00000000000a';
const BETO = '00000000-0000-4000-8000-00000000000b';
const id = (n) => `20000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
/** Lo que alguien podría escribir para que restaurar corra algo suyo. */
const MALA = `l'eche \\'); drop table public.pains; -- $$ \n ñ 🥋`;

const nueva = async () => {
  const db = await newBase();
  // Lo que la Supabase de verdad tiene en sus cuentas y la imitación no.
  await db.exec(`alter table auth.users add column instance_id uuid, add column aud text, add column role text, add column raw_app_meta_data jsonb, add column created_at timestamptz default now(),
      add column updated_at timestamptz, add column confirmation_token text, add column recovery_token text, add column email_change_token_new text, add column email_change text;
    create table auth.identities (provider_id text, user_id uuid, provider text, identity_data jsonb, created_at timestamptz, updated_at timestamptz, unique (provider_id, provider));`);
  return db;
};
const rows = (db) => async (q) => (await db.query(q)).rows;

/** Como queda en el archivo: todo en JSON. */
const copiar = async (db) => JSON.parse(JSON.stringify(await leer(rows(db))));

async function conDatos() {
  const db = await nueva();
  await db.query('insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3), ($4, $5, $6)', [ANA, 'ana@ejemplo.com', { health_consent_version: 3, x: MALA }, BETO, "o'beto@ejemplo.com", {}]);
  const log = JSON.stringify({ exercises: [{ exercise_id: 'bench_press', sets: [{ reps: 8, weight: 52.16310000000001, unit: 'kg' }, { reps: 6, weight: 80, unit: 'kg' }] }] });
  for (const [who, n] of [[ANA, 1], [BETO, 2]]) {
    await as(db, who, `select public.save_gym_session($1, $2, '2026-12-23T19:00:00Z', 'guided')`, [id(n), log]);
    await as(db, who, `insert into public.bjj_sessions (id, performed_at, kind, note) values ($1, '2026-12-24T02:00:00Z', 'mixed', $2)`, [id(n + 10), MALA]);
    await as(db, who, `insert into public.pains (id, joint, level, started_on) values ($1, 'knee', 2, '2026-12-20')`, [id(n + 20)]);
    await as(db, who, `insert into public.athlete_days (day, body) values ('2026-12-24', '{"weight_kg": 78.5}')`);
    await as(db, who, `insert into public.recordings (id, storage_path, mime) values ($1, $2, 'audio/mp4')`, [id(n + 30), `${who}/${id(n + 30)}.m4a`]);
    await db.query(`insert into public.parses (recording_id, user_id, parser_name, parser_version, catalog_version, transcript) values ($1, $2, 'x', 'x', 1, $3)`, [id(n + 30), who, MALA]);
    await as(db, who, `select public.report_error('algo falló', '/hoy', '1')`);
  }
  return db;
}

test('ida y vuelta: todo vuelve igual, cada quien ve lo suyo y la app puede seguir', async () => {
  const k = crypto.generateKeyPairSync('rsa', { modulusLength: 3072 });
  const antes = await conDatos();
  const copia = await copiar(antes);
  const llenas = Object.values(copia.tables).filter((r) => r.length).length;
  assert.ok(llenas >= 9, `solo ${llenas} tablas con datos: el ensayo no probaría nada`);
  const abierto = open(close({ at: 'hoy', ...copia }, k.publicKey), k.privateKey);

  const despues = await nueva();
  await despues.exec(restaurar(abierto));
  const vuelta = await copiar(despues);
  assert.deepEqual(vuelta, copia);

  // Los permisos y los disparadores siguen ahí, y lo nuevo no choca con lo que volvió.
  assert.equal((await as(despues, BETO, 'select * from public.gym_sessions')).length, 1);
  await as(despues, ANA, `select public.report_error('otra cosa', '/hoy', '1')`);
  await as(despues, ANA, `insert into public.pains (id, joint, level, started_on) values ($1, 'elbow', 1, '2026-12-30')`, [id(99)]);
  const nuevaCuenta = '00000000-0000-4000-8000-00000000000c';
  await despues.query('insert into auth.users (id) values ($1)', [nuevaCuenta]);
  assert.equal((await rows(despues)(`select 1 from public.profiles where user_id = '${nuevaCuenta}'`)).length, 1);
});

test('nunca encima de una base con cuentas', async () => {
  const db = await conDatos();
  const copia = await copiar(db);
  await assert.rejects(db.exec(restaurar(copia)), /ya tiene cuentas/);
  await db.exec('rollback');
  assert.deepEqual(await copiar(db), copia);
});

test('si falta algo de lo que otra cosa cuelga, no se queda a medias', async () => {
  const copia = await copiar(await conDatos());
  const db = await nueva();
  await assert.rejects(db.exec(restaurar({ ...copia, tables: { ...copia.tables, gym_sessions: [] } })), /cuelgan de algo que no volvió/);
  await db.exec('rollback');
  assert.equal((await rows(db)('select 1 from auth.users')).length, 0);
});

test('un respaldo de antes vuelve a una base con columnas nuevas', async () => {
  const copia = await copiar(await conDatos());
  const db = await nueva();
  await db.exec(`alter table public.pains add column nueva text not null default 'así'`);
  await db.exec(restaurar(copia));
  assert.deepEqual(new Set((await rows(db)('select nueva from public.pains')).map((r) => r.nueva)), new Set(['así']));
});

test('si alguien guarda o se borra a media copia, se copia otra vez; si nunca cuadra, lo dice', async () => {
  const db = await conDatos();
  let veces = 0;
  // Entre los ejercicios y las series: la sesión queda a medias. Solo la primera vez.
  const conGente = (q) => {
    if (/public\."gym_sets"/.test(q) && veces++ === 0)
      return as(db, ANA, `select public.save_gym_session($1, '{"exercises":[{"exercise_id":"bench_press","sets":[{"reps":8}]}]}', now(), 'guided')`, [id(70)]).then(() => rows(db)(q));
    return rows(db)(q);
  };
  const copia = JSON.parse(JSON.stringify(await leer(conGente)));
  assert.equal(veces, 2);
  await (await nueva()).exec(restaurar(copia));

  // Una fila que sale en dos páginas.
  const doble = async (q) => (/public\."pains"/.test(q) ? [...(await rows(db)(q)), ...(await rows(db)(q))] : rows(db)(q));
  await assert.rejects(leer(doble), /repetidas en pains/);
  // Una cuenta que se borra antes de copiar las cuentas.
  const sinBeto = async (q) => (/from auth\.users/.test(q) ? (await rows(db)(q)).filter((a) => a.id !== BETO) : rows(db)(q));
  await assert.rejects(leer(sinBeto), (e) => /cuelgan de auth\.users/.test(e.message) && !e.message.includes(BETO));
});
