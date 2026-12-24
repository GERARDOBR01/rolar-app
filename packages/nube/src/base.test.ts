import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';

import { as, migrations, newBase } from './base';

const ANA = '00000000-0000-4000-8000-00000000000a';
const BETO = '00000000-0000-4000-8000-00000000000b';
const SESSION = '10000000-0000-4000-8000-000000000001';

let db: PGlite;
beforeAll(async () => {
  db = await newBase();
  await db.query('insert into auth.users (id) values ($1), ($2)', [ANA, BETO]);
}, 60_000);

const LOG = { exercises: [{ exercise_id: 'bench_press', sets: [{ reps: 8, weight: 80, unit: 'kg' }, { reps: 8, weight: 80, unit: 'kg' }] }] };
const save = (user: string | null, id: string, log: object) =>
  as<{ id: string }>(db, user, `select public.save_gym_session($1, $2, '2026-12-23T19:00:00Z', 'guided') as id`, [id, JSON.stringify(log)]);
const saved = (user: string, id: string) => as<{ intensity: string | null }>(db, user, 'select intensity from public.gym_sessions where id = $1', [id]);
const names = async (sql: string) => (await db.query<{ name: string }>(sql)).rows.map((r) => r.name);

describe('las migraciones', () => {
  it('cada una tiene su propia fecha, para que el orden no dependa del nombre', () => {
    const dates = migrations().map((f) => f.split('_')[0]);
    expect(new Set(dates).size).toBe(dates.length);
  });
});

describe('cada quien ve solo lo suyo', () => {
  it('todas las tablas tienen RLS', async () => {
    expect(await names(`select relname as name from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`)).toEqual([]);
  });

  it('sin sesión no se puede escribir en ninguna tabla', async () => {
    expect(
      await names(`select c.relname as name from pg_class c cross join unnest(array['INSERT','UPDATE','DELETE','TRUNCATE']) p
        where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and has_table_privilege('anon', c.oid, p)`),
    ).toEqual([]);
  });

  it('las funciones con permisos de dueño fijan su search_path', async () => {
    expect(
      await names(`select proname as name from pg_proc where pronamespace = 'public'::regnamespace and prosecdef
        and not coalesce(array_to_string(proconfig, ','), '') like '%search_path=%'`),
    ).toEqual([]);
  });

  it('borrar la cuenta se lleva todo: cada user_id cuelga de auth.users en cascada', async () => {
    expect(
      await names(`select a.attrelid::regclass::text as name from pg_attribute a join pg_class c on c.oid = a.attrelid
        where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.attname = 'user_id'
        and not exists (select 1 from pg_constraint k where k.conrelid = c.oid and k.contype = 'f'
          and k.confrelid = 'auth.users'::regclass and k.confdeltype = 'c' and k.conkey = array[a.attnum])`),
    ).toEqual([]);
  });

  it('otra persona no lee, no cambia ni borra tu sesión, y no puede guardar encima', async () => {
    await save(ANA, SESSION, LOG);
    for (const t of ['gym_sessions', 'gym_exercises', 'gym_sets']) {
      expect(await as(db, BETO, `select 1 from public.${t}`), t).toEqual([]);
      expect(await as(db, null, `select 1 from public.${t}`), t).toEqual([]);
    }
    expect(await as(db, BETO, 'delete from public.gym_sessions returning id')).toEqual([]);
    expect(await as(db, BETO, 'update public.gym_sessions set session_rpe = 1 returning id')).toEqual([]);
    await expect(save(BETO, SESSION, LOG)).rejects.toThrow();
    expect(await as(db, ANA, 'select 1 from public.gym_sets')).toHaveLength(2);
  });

  it('nadie se nombra administrador ni publica programas sin serlo', async () => {
    await expect(as(db, ANA, 'insert into public.app_admins (user_id) values ($1)', [ANA])).rejects.toThrow(/permission denied/);
    await expect(as(db, ANA, `insert into public.remote_programs (id, data) values ('x', '{"id":"x"}')`)).rejects.toThrow(/row-level security/);
  });
});

describe('save_gym_session', () => {
  it('guarda la intensidad, y corregir la sesión la reemplaza sin duplicarla', async () => {
    await save(ANA, SESSION, { ...LOG, intensity: 'light' });
    expect(await saved(ANA, SESSION)).toEqual([{ intensity: 'light' }]);
    await save(ANA, SESSION, { ...LOG, intensity: 'train' });
    expect(await saved(ANA, SESSION)).toEqual([{ intensity: 'train' }]);
    expect(await as(db, ANA, 'select 1 from public.gym_sets')).toHaveLength(2);
  });

  it('una app de antes, que no la manda, sigue guardando', async () => {
    await save(ANA, SESSION, LOG);
    expect(await saved(ANA, SESSION)).toEqual([{ intensity: null }]);
  });

  it('una intensidad inventada no entra, con un error que el buzón no reintenta', async () => {
    await expect(save(ANA, SESSION, { ...LOG, intensity: 'brutal' })).rejects.toMatchObject({ code: '23514' });
  });

  it('sin sesión no corre', async () => {
    await expect(save(null, SESSION, LOG)).rejects.toThrow(/permission denied/);
  });
});

// Lo que hace `sendNewest` (apps/mobile/src/lib/outbox.tsx): cambiar si lo de la nube no es más nuevo y, si no había nada, ponerlo.
describe('dos teléfonos', () => {
  const send = async (at: string, food: string) => {
    const changed = await as(db, ANA, `update public.athlete_days set food = $1, updated_at = $2 where user_id = $3 and day = '2026-12-23' and updated_at <= $2 returning day`, [food, at, ANA]);
    if (!changed.length)
      await as(db, ANA, `insert into public.athlete_days (user_id, day, body, food, updated_at) values ($1, '2026-12-23', '{}', $2, $3) on conflict (user_id, day) do nothing`, [ANA, food, at]);
  };
  it('el que estuvo sin señal no pisa lo que cambiaste después en el otro', async () => {
    const now = async () => (await as<{ food: unknown }>(db, ANA, 'select food from public.athlete_days'))[0]?.food;
    await send('2026-12-23T11:00:00.123Z', '{"n":1}');
    expect(await now()).toEqual({ n: 1 });
    await send('2026-12-23T10:00:00Z', '{"n":0}');
    expect(await now()).toEqual({ n: 1 });
    await send('2026-12-23T11:00:00.123Z', '{"n":1}');
    await send('2026-12-23T12:00:00Z', '{"n":2}');
    expect(await now()).toEqual({ n: 2 });
  });
});
