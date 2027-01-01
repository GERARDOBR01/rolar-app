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

describe('avisos de error', () => {
  const report = (user: string | null, message: string, screen = 'hoy') => as(db, user, 'select public.report_error($1, $2, $3)', [message, screen, '1.0.0']);
  const rows = async () => (await db.query<{ message: string; times: number }>('select message, times from public.app_errors order by id')).rows;
  it('sin sesión no entra, y nadie la lee ni la escribe directo', async () => {
    await expect(report(null, 'x')).rejects.toThrow(/permission denied/);
    for (const sql of ['select * from public.app_errors', `insert into public.app_errors (version, screen, message) values ('1', 'a', 'b')`])
      await expect(as(db, ANA, sql)).rejects.toThrow(/permission denied/);
  });
  it('no guarda de quién es, y el mismo error de dos personas suma en un renglón', async () => {
    await report(ANA, 'TypeError: algo');
    await report(BETO, 'TypeError: algo');
    await report(ANA, '   ');
    expect(await rows()).toEqual([{ message: 'TypeError: algo', times: 2 }]);
    expect(await names(`select attname as name from pg_attribute where attrelid = 'public.app_errors'::regclass and attnum > 0`)).toEqual(['id', 'day', 'version', 'screen', 'message', 'times']);
  });
  it('se recorta, no pasa de 200 distintos al día y se olvida a los 90 días', async () => {
    await db.exec(`insert into public.app_errors (day, version, screen, message) values (current_date - 91, '1', 'a', 'viejo')`);
    await report(ANA, 'a'.repeat(900));
    expect((await rows()).map((r) => r.message.length)).toEqual([15, 200]);
    await db.exec(`insert into public.app_errors (version, screen, message) select '1', 'a', 'e' || n from generate_series(1, 198) n`);
    await report(ANA, 'uno más');
    expect(await rows()).toHaveLength(200);
  });
});

describe('el tope de la IA', () => {
  // Como la Edge Function: con la service role.
  const take = (user: string, max: number, kind = 'voice') =>
    db.transaction(async (tx) => {
      await tx.exec('set local role service_role');
      return (await tx.query<{ ok: boolean }>('select public.take_ai_turn($1, $2, $3) as ok', [user, kind, max])).rows[0]?.ok;
    });
  it('deja pasar hasta el tope, por persona y por tipo', async () => {
    expect([await take(ANA, 2), await take(ANA, 2), await take(ANA, 2)]).toEqual([true, true, false]);
    expect(await take(BETO, 2)).toBe(true);
    expect(await take(ANA, 2, 'coach')).toBe(true);
  });
  it('nadie lo ve, lo borra ni aparta turnos desde la app', async () => {
    for (const sql of ['select * from public.ai_uses', 'delete from public.ai_uses', `select public.take_ai_turn('${BETO}', 'voice', 9)`])
      for (const who of [ANA, null]) await expect(as(db, who, sql)).rejects.toThrow(/permission denied/);
    expect(await take(ANA, 2)).toBe(false);
  });
  it('al otro día empieza de cero y no guarda los de antes', async () => {
    await db.exec(`update public.ai_uses set day = day - 1 where user_id = '${ANA}'`);
    expect(await take(ANA, 1)).toBe(true);
    expect((await db.query(`select 1 from public.ai_uses where user_id = '${ANA}'`)).rows).toHaveLength(1);
  });
  describe('la cuota es de todos', () => {
    const NUEVA = (n: number) => `00000000-0000-4000-8000-0000000001${String(n).padStart(2, '0')}`;
    const run = (sql: string, args: unknown[]) => db.transaction(async (tx) => (await tx.exec('set local role service_role'), (await tx.query<{ x: unknown }>(sql, args)).rows[0]?.x));
    const spend = (user: string, cost: number, kind = 'voice') => run('select public.take_ai_turn($1, $2, 99, $3) as x', [user, kind, cost]);
    const settle = (user: string, extra: number) => run(`select public.settle_ai_turn($1, 'voice', $2) as x`, [user, extra]);
    const total = async () => (await db.query<{ cost: number }>('select cost from interno.ai_day')).rows[0]?.cost;
    beforeAll(async () => {
      await db.exec('delete from interno.ai_day; delete from public.ai_uses');
      for (let n = 0; n < 6; n++) await db.query('insert into auth.users (id) values ($1)', [NUEVA(n)]);
    });

    it('una cuenta no se la acaba, tampoco juntando voz y entrenador, ni borrándose y volviendo', async () => {
      expect([await spend(NUEVA(0), 1500), await spend(NUEVA(0), 1000, 'coach'), await spend(NUEVA(0), 1), await spend(NUEVA(0), 1, 'coach')]).toEqual([true, true, false, false]);
      expect(await total()).toBe(2500);
      await db.query('delete from auth.users where id = $1', [NUEVA(0)]);
      expect(await total()).toBe(2500);
    });
    it('entre todas tampoco pasan del tope, y lo negado no cuenta', async () => {
      for (const n of [1, 2]) expect(await spend(NUEVA(n), 2500)).toBe(true);
      expect(await spend(NUEVA(3), 1501)).toBe(false);
      expect(await spend(NUEVA(3), 1500)).toBe(true);
      expect(await spend(NUEVA(4), 1)).toBe(false);
      expect(await total()).toBe(9000);
    });
    it('un turno devuelto sirve otra vez; lo que costó de más se cobra', async () => {
      await settle(NUEVA(3), -1500);
      expect(await total()).toBe(7500);
      expect(await spend(NUEVA(4), 100)).toBe(true);
      await settle(NUEVA(4), 2400);
      expect(await spend(NUEVA(4), 1)).toBe(false);
    });
    it('las funciones de antes, que no dicen cuánto cuesta, siguen dando sus 12 audios o sus 20 preguntas', async () => {
      await db.exec('delete from interno.ai_day; delete from public.ai_uses');
      for (let n = 0; n < 12; n++) expect(await take(NUEVA(1), 12)).toBe(true);
      for (let n = 0; n < 20; n++) expect(await take(NUEVA(2), 20, 'coach')).toBe(true);
    });
    it('nadie los mueve desde la app', async () => {
      for (const sql of [`select public.settle_ai_turn('${ANA}', 'voice', -9)`, 'select * from interno.ai_day', `select public.take_ai_turn('${ANA}', 'voice', 1, 1)`])
        for (const who of [ANA, null]) await expect(as(db, who, sql)).rejects.toThrow(/permission denied/);
    });
  });
});

describe('las grabaciones', () => {
  const record = (path: string) => as(db, ANA, `insert into public.recordings (storage_path, mime) values ($1, 'audio/mp4') returning id`, [path]);
  it('solo apuntan a tu carpeta', async () => {
    expect(await record(`${ANA}/uno.m4a`)).toHaveLength(1);
    for (const path of [`${BETO}/uno.m4a`, `${ANA}/../${BETO}/uno.m4a`, 'uno.m4a']) await expect(record(path)).rejects.toThrow(/recordings_path_propia/);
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
  it('con la hora adelantada no se congela: lo de después sí entra', async () => {
    const now = async () => (await as<{ food: unknown }>(db, ANA, 'select food from public.athlete_days'))[0]?.food;
    await send('2099-01-01T00:00:00Z', '{"n":3}');
    expect(await now()).toEqual({ n: 3 });
    await send(new Date(Date.now() + 1000).toISOString(), '{"n":4}');
    expect(await now()).toEqual({ n: 4 });
  });
});
