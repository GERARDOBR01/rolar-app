// Los ataques que la oficina de seguridad intenta contra la base (docs/oficinas/seguridad.md): Beto, con su cuenta y su
// sesión de verdad, contra Ana y contra lo que es de todos. Cada prueba es un ataque que no debe entrar.
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';

import { as, newBase } from './base';

const ANA = '00000000-0000-4000-8000-00000000000a';
const BETO = '00000000-0000-4000-8000-00000000000b';
const BORRADA = '00000000-0000-4000-8000-00000000000c';
const id = (n: number) => `20000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

let db: PGlite;
let anaParse: string;
beforeAll(async () => {
  db = await newBase();
  await db.query('insert into auth.users (id) values ($1), ($2)', [ANA, BETO]);
  const LOG = JSON.stringify({ exercises: [{ exercise_id: 'bench_press', sets: [{ reps: 8, weight: 80, unit: 'kg' }] }] });
  for (const [who, sid] of [[ANA, id(1)], [BETO, id(2)]] as const)
    await as(db, who, `select public.save_gym_session($1, $2, '2026-12-23T19:00:00Z', 'guided')`, [sid, LOG]);
  await db.query(`insert into public.recordings (id, user_id, storage_path, mime) values ($1, $2, $3, 'audio/mp4')`, [id(3), ANA, `${ANA}/${id(3)}.m4a`]);
  anaParse = (
    await db.query<{ id: string }>(
      `insert into public.parses (recording_id, user_id, parser_name, parser_version, catalog_version) values ($1, $2, 'x', 'x', 1) returning id`,
      [id(3), ANA],
    )
  ).rows[0]!.id;
}, 60_000);

const names = async (sql: string) => (await db.query<{ name: string }>(sql)).rows.map((r) => r.name);
const upload = (who: string | null, name: string, bucket = 'recordings') =>
  as(db, who, 'insert into storage.objects (bucket_id, name) values ($1, $2)', [bucket, name]);
const DENIED = /row-level security|permission denied/;

describe('robar o tocar lo ajeno', () => {
  it('Beto no ve ni una fila de Ana en ninguna tabla que tenga dueño', async () => {
    const tables = await names(`select table_name as name from information_schema.columns where table_schema = 'public' and column_name = 'user_id'`);
    expect(tables.length).toBeGreaterThan(12);
    for (const t of tables) {
      for (const who of [BETO, null]) {
        const rows = await as(db, who, `select 1 from public.${t} where user_id = $1`, [ANA]).catch((e: Error) => {
          expect(e.message).toMatch(DENIED);
          return [];
        });
        expect(rows, `${t} como ${who ? 'Beto' : 'nadie'}`).toEqual([]);
      }
    }
  });

  it('no puede escribir a nombre de Ana', async () => {
    for (const sql of [
      `insert into public.bjj_sessions (id, user_id, performed_at, kind) values ('${id(90)}', '${ANA}', now(), 'mixed')`,
      `insert into public.pains (id, user_id, joint, level, started_on) values ('${id(91)}', '${ANA}', 'knee', 3, '2026-12-23')`,
      `insert into public.user_aliases (user_id, term, exercise_id) values ('${ANA}', 'banca', 'x')`,
      `insert into public.athlete_days (user_id, day) values ('${ANA}', '2026-12-24')`,
      `insert into public.coach_turns (user_id, day, said, version) values ('${ANA}', '2026-12-24', 'hola', 'x')`,
      `insert into public.parses (user_id, recording_id, parser_name, parser_version, catalog_version) values ('${ANA}', '${id(3)}', 'x', 'x', 1)`,
    ])
      await expect(as(db, BETO, sql), sql).rejects.toThrow(DENIED);
  });

  it('no puede colgar ejercicios ni series de una sesión de Ana, ni enlazar su grabación', async () => {
    await expect(as(db, BETO, `insert into public.gym_exercises (session_id, position, exercise_id) values ('${id(1)}', 99, 'x')`)).rejects.toThrow(DENIED);
    const entry = (await db.query<{ id: string }>(`select id from public.gym_exercises where session_id = '${id(1)}'`)).rows[0]!.id;
    await expect(as(db, BETO, `insert into public.gym_sets (exercise_entry_id, position) values ('${entry}', 99)`)).rejects.toThrow(DENIED);
    await expect(as(db, BETO, `insert into public.gym_sessions (parse_id) values ('${anaParse}')`)).rejects.toThrow(DENIED);
  });

  it('no puede regalarle una fila suya a Ana', async () => {
    await expect(as(db, BETO, `update public.gym_sessions set user_id = '${ANA}' where id = '${id(2)}'`)).rejects.toThrow(DENIED);
  });
});

describe('los audios', () => {
  it('nadie oye, sube ni borra en la carpeta de otro', async () => {
    await db.query(`insert into storage.objects (bucket_id, name) values ('recordings', $1)`, [`${ANA}/${id(3)}.m4a`]);
    for (const who of [BETO, null]) {
      expect(await as(db, who, `select name from storage.objects`)).toEqual([]);
      expect(await as(db, who, `delete from storage.objects where name like '${ANA}/%' returning name`)).toEqual([]);
      await expect(upload(who, `${ANA}/${id(4)}.m4a`)).rejects.toThrow(DENIED);
    }
    expect((await db.query(`select 1 from storage.objects where name like '${ANA}/%'`)).rows).toHaveLength(1);
  });

  it('nadie cambia un audio ya subido, ni el suyo', async () => {
    expect(await as(db, ANA, `update storage.objects set name = '${ANA}/${id(5)}.m4a' returning name`)).toEqual([]);
  });

  it('solo entra el nombre que pone la app: ni subcarpetas que borrar la cuenta no vería, ni otras extensiones', async () => {
    await upload(BETO, `${BETO}/${id(10)}.m4a`);
    for (const name of [`${BETO}/sub/${id(11)}.m4a`, `${BETO}/x.m4a`, `${BETO}/${id(11)}.html`, `${BETO}/../${ANA}/${id(11)}.m4a`, `${BETO}/${id(11)}.m4a/x`])
      await expect(upload(BETO, name), name).rejects.toThrow(DENIED);
    await expect(upload(BETO, `${BETO}/${id(11)}.m4a`, 'otro')).rejects.toThrow(DENIED);
  });

  it('el bucket es privado, con tope por archivo y solo audio', async () => {
    // El tamaño y el tipo los revisa Storage con esto; aquí se comprueba que esté puesto y que quepa lo que graba la app.
    const [b] = (await db.query<{ public: boolean; file_size_limit: number; allowed_mime_types: string[] }>(`select * from storage.buckets where id = 'recordings'`)).rows;
    expect(b).toMatchObject({ public: false, file_size_limit: 10 * 1024 * 1024 });
    expect(b!.allowed_mime_types).toContain('audio/mp4');
    expect(b!.allowed_mime_types.every((t) => t.startsWith('audio/'))).toBe(true);
  });

  it('una cuenta borrada, con su token todavía vivo, ya no sube nada', async () => {
    await expect(upload(BORRADA, `${BORRADA}/${id(12)}.m4a`)).rejects.toThrow(DENIED);
  });

  it('una cuenta no puede llenar el almacenamiento de todos: tope de audios por día', async () => {
    const mine = async () => (await db.query(`select 1 from storage.objects where name like '${BETO}/%'`)).rows.length;
    let error: unknown;
    for (let n = 100; n < 200 && !error; n++) await upload(BETO, `${BETO}/${id(n)}.m4a`).catch((e: unknown) => (error = e));
    expect(String(error)).toMatch(DENIED);
    expect(await mine()).toBe(40);
    // Y no le quita nada a Ana.
    await upload(ANA, `${ANA}/${id(13)}.m4a`);
    // Al otro día vuelve a poder.
    await db.exec(`update storage.objects set created_at = now() - interval '25 hours' where name like '${BETO}/%'`);
    await upload(BETO, `${BETO}/${id(14)}.m4a`);
  });

  it('ni con pocos archivos grandes: tope de espacio por cuenta', async () => {
    await db.exec(`update storage.objects set metadata = '{"size": 10485760}', created_at = now() - interval '2 days' where name like '${BETO}/%'`);
    await expect(upload(BETO, `${BETO}/${id(15)}.m4a`)).rejects.toThrow(DENIED);
  });
});

describe('llenar la base de todos', () => {
  const USER_TABLES = `select distinct c.oid, c.relname from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attname = 'user_id'
    where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
      and (has_table_privilege('authenticated', c.oid, 'INSERT') or c.relname = 'alias_suggestion_votes')`;

  it('cada tabla donde escribe la app tiene tope de filas (o es de una fila por persona)', async () => {
    expect(
      await names(`select t.relname as name from (${USER_TABLES}) t
        where not exists (select 1 from pg_trigger g where g.tgrelid = t.oid and g.tgname = 'tope_de_filas' and g.tgenabled = 'O')
          and not exists (select 1 from pg_constraint k where k.conrelid = t.oid and k.contype = 'p'
            and k.conkey = array[(select attnum from pg_attribute where attrelid = t.oid and attname = 'user_id')])`),
    ).toEqual([]);
  });

  it('cada texto, número largo o JSON que escribe la app tiene tope de tamaño', async () => {
    expect(
      await names(`select t.relname || '.' || a.attname as name from (${USER_TABLES}) t join pg_attribute a on a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped
        join pg_type y on y.oid = a.atttypid
        where (y.typname in ('text', 'numeric', 'jsonb', 'json', 'varchar', 'bytea') or y.typcategory = 'A')
          and not exists (select 1 from pg_constraint k where k.conrelid = t.oid and k.contype = 'c' and a.attnum = any (k.conkey)
            and pg_get_constraintdef(k.oid) ~* '(length|pg_column_size|= ANY)')
        order by 1`),
    ).toEqual([]);
  });

  it('el tope de filas de verdad detiene, y solo a quien se pasa', async () => {
    const many = (who: string, from: number, n: number) =>
      as(db, who, `insert into public.user_aliases (term, exercise_id) select 't' || g, 'bench_press' from generate_series(${from}, ${from + n - 1}) g`);
    await many(BETO, 0, 2000);
    await expect(many(BETO, 2000, 1)).rejects.toThrow(/Llegaste al tope/);
    await many(ANA, 0, 1);
    // Corregir uno que ya tenía sigue sirviendo aunque esté lleno.
    await as(db, BETO, `insert into public.user_aliases (term, exercise_id) values ('t0', 'squat') on conflict (user_id, term) do update set exercise_id = excluded.exercise_id`);
  });

  it('proponer alias tampoco es una puerta: tiene tope y tamaño', async () => {
    await expect(as(db, BETO, `select public.suggest_alias(repeat('x', 100000), 'bench_press')`)).rejects.toThrow(/check constraint/);
    await expect(as(db, BETO, `select public.suggest_alias('x' || g, 'bench_press') from generate_series(1, 2100) g`)).rejects.toThrow(/Llegaste al tope/);
  });

  it('no caben números de miles de cifras', async () => {
    await expect(as(db, BETO, `insert into public.gym_sessions (duration_min) values (('1' || repeat('0', 50000))::numeric)`)).rejects.toThrow(/check constraint/);
    await as(db, BETO, `insert into public.gym_sessions (duration_min, session_rpe) values (52.16310000000001, 8.5)`);
  });
});

describe('subir de rango', () => {
  it('una función con permisos de dueño solo corre con sesión, y son las que conocemos', async () => {
    const OWNER = `select proname as name from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'interno') and prosecdef`;
    expect(await names(`${OWNER} and has_function_privilege('anon', p.oid, 'EXECUTE')`)).toEqual([]);
    expect((await names(`${OWNER} and has_function_privilege('authenticated', p.oid, 'EXECUTE')`)).sort()).toEqual(['cabe_audio', 'report_error', 'suggest_alias']);
  });

  it('nadie con sesión puede vaciar una tabla saltándose RLS, ni en las tablas que vengan', async () => {
    await db.exec('create table public.nueva (id int)');
    const open = await names(`select c.relname || ' ' || p as name from pg_class c cross join unnest(array['TRUNCATE', 'REFERENCES', 'TRIGGER']) p
      where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and has_table_privilege('authenticated', c.oid, p)`);
    await db.exec('drop table public.nueva');
    expect(open).toEqual([]);
  });

  it('no hay permiso de escribir sin una política que lo acote', async () => {
    expect(
      await names(`select c.relname || ' ' || p.priv as name from pg_class c cross join (values ('INSERT', 'a'), ('UPDATE', 'w'), ('DELETE', 'd')) p (priv, cmd)
        where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and has_table_privilege('authenticated', c.oid, p.priv)
          and not exists (select 1 from pg_policy q where q.polrelid = c.oid and q.polcmd::text in (p.cmd, '*'))`),
    ).toEqual([]);
  });

  it('una política sin dueño solo existe donde es a propósito: los programas del libro', async () => {
    expect(
      await names(`select tablename as name from pg_policies where schemaname in ('public', 'storage')
        and (coalesce(qual, '') || coalesce(with_check, '')) not like '%uid()%'`),
    ).toEqual(['remote_programs']);
    expect(await names(`select tablename as name from pg_policies where 'anon' = any (roles) or 'public' = any (roles)`)).toEqual(['remote_programs']);
  });
});
