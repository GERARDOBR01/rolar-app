-- La oficina de seguridad (decisión 0070). Cada punto salió de un ataque que entraba (packages/nube/src/ataques.test.ts).
-- Ninguno dejaba leer lo ajeno: RLS ya lo impedía. Eran para llenar lo que es de todos (500 MB de base, 1 GB de audios) o
-- para dejar datos donde no van.
--
-- 1. Audios: 20261206000000_endurecer dice en su comentario que el bucket queda en 10 MB y solo audio, pero la instrucción
--    nunca se escribió: no tenía tope de tamaño, de tipo ni de cantidad. Ahora sí, y también por día y por cuenta. Solo entra
--    el nombre que pone la app (<cuenta>/<uuid>.<extensión>), y una cuenta borrada ya no sube, aunque su token siga vivo.
-- 2. Filas: cada tabla donde escribe la app tiene un máximo por cuenta, holgado para más de diez años de uso diario.
-- 3. Tamaños: los textos y números que faltaban.
-- 4. Un ejercicio o una serie solo cuelga de una sesión tuya.
-- 5. Con sesión no se puede vaciar una tabla entera (TRUNCATE no pasa por RLS), ni en las tablas que vengan.

-- Fuera de `public` a propósito: PostgREST no lo expone, así que nadie llama esto por la API.
create schema if not exists interno;
revoke all on schema interno from public;
grant usage on schema interno to authenticated;

-- ============ 1. AUDIOS ============

-- Una grabación de cinco minutos, el máximo, a 64 kbps pesa unos 2.4 MB.
update storage.buckets
  set public = false, file_size_limit = 10485760,
    allowed_mime_types = array['audio/mp4', 'audio/m4a', 'audio/x-m4a', 'audio/aac', 'audio/webm', 'audio/ogg']
  where id = 'recordings';

-- Con permisos de dueño: tiene que contar los archivos sin depender de RLS y ver si la cuenta existe.
create function interno.cabe_audio()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from auth.users u where u.id = (select auth.uid()))
    and (
      -- La voz procesa 12 al día; 40 deja subir de golpe lo grabado en días sin señal. 200 MB son unas 80 grabaciones
      -- de cinco minutos, el máximo, o cientos de las normales.
      select count(*) filter (where o.created_at > now() - interval '24 hours') < 40
        and coalesce(sum((o.metadata ->> 'size')::bigint), 0) < 200 * 1024 * 1024
      from storage.objects o
      where o.bucket_id = 'recordings' and starts_with(o.name, (select auth.uid())::text || '/')
    );
$$;
revoke execute on function interno.cabe_audio() from public, anon;
grant execute on function interno.cabe_audio() to authenticated;

drop policy "audio: subir el propio" on storage.objects;
create policy "audio: subir el propio" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'recordings'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ '^[0-9a-f-]{36}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(m4a|aac|webm|ogg)$'
    and (select interno.cabe_audio())
  );

-- ============ 2. FILAS POR CUENTA ============

-- Después de cada instrucción, una sola cuenta por persona. 23514 es de los errores que el teléfono no reintenta: lo que
-- no cupo se queda guardado en el teléfono y lo dice.
create function interno.tope_de_filas()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_max constant bigint := tg_argv[0]::bigint;
  v_user uuid;
  v_n bigint;
begin
  for v_user in select distinct n.user_id from nuevas n loop
    execute format('select count(*) from (select 1 from %I.%I where user_id = $1 limit $2) t', tg_table_schema, tg_table_name)
      into v_n using v_user, v_max + 1;
    if v_n > v_max then
      raise exception 'Llegaste al tope de lo que se puede guardar aquí.' using errcode = '23514';
    end if;
  end loop;
  return null;
end;
$$;
revoke execute on function interno.tope_de_filas() from public, anon, authenticated;

do $$
declare
  t record;
begin
  for t in select * from (values
    ('recordings', 10000), ('gym_sessions', 10000), ('gym_exercises', 40000), ('gym_sets', 120000),
    ('bjj_sessions', 6000), ('checkins', 6000), ('pains', 6000), ('athlete_days', 6000),
    ('user_exercises', 500), ('user_aliases', 2000), ('alias_suggestion_votes', 2000)
  ) as x (name, max_rows) loop
    execute format(
      'create trigger tope_de_filas after insert on public.%I referencing new table as nuevas for each statement execute function interno.tope_de_filas(%L)',
      t.name, t.max_rows);
  end loop;
end;
$$;

-- ============ 3. TAMAÑOS ============

-- `not valid`: no revisa lo ya guardado; sí todo lo nuevo o editado. 40 bytes son más de 60 cifras: caben los decimales
-- que manda JavaScript (52.16310000000001).
alter table public.recordings
  add constraint recordings_mime_size check (char_length(mime) <= 100) not valid,
  add constraint recordings_duration_size check (duration_s is null or (duration_s < 1000000 and pg_column_size(duration_s) <= 40)) not valid;
alter table public.gym_sessions
  add constraint gym_sessions_duration_size check (duration_min is null or (duration_min < 1000000 and pg_column_size(duration_min) <= 40)) not valid,
  add constraint gym_sessions_rpe_size check (session_rpe is null or pg_column_size(session_rpe) <= 40) not valid;
alter table public.gym_sets
  add constraint gym_sets_weight_size check (weight is null or (weight < 1000000 and pg_column_size(weight) <= 40)) not valid,
  add constraint gym_sets_duration_size check (duration_s is null or (duration_s < 1000000 and pg_column_size(duration_s) <= 40)) not valid,
  add constraint gym_sets_rpe_size check (rpe is null or pg_column_size(rpe) <= 40) not valid;
alter table public.bjj_sessions
  add constraint bjj_sessions_duration_size check (duration_min is null or (duration_min < 1000000 and pg_column_size(duration_min) <= 40)) not valid,
  add constraint bjj_sessions_rpe_size check (rpe is null or pg_column_size(rpe) <= 40) not valid;
-- El tope de antes contaba cuántas regiones, no cuánto mide cada una.
alter table public.user_exercises
  add constraint user_exercises_regions_bytes check (pg_column_size(regions) <= 1000) not valid;
alter table public.alias_suggestion_votes
  add constraint alias_votes_term_size check (char_length(term) <= 80) not valid,
  add constraint alias_votes_exercise_id_size check (char_length(exercise_id) <= 80) not valid;

-- ============ 4. SOLO CUELGA DE LO TUYO ============

-- Una llave foránea no pasa por RLS: dejaba colgar un ejercicio tuyo de la sesión de otro (sabiendo su id). La subconsulta
-- sí pasa por RLS; el user_id va explícito para no depender de eso. Se cambian las políticas y no las llaves: con dos
-- llaves entre las mismas tablas, PostgREST ya no sabría cuál usar al leer una sesión con sus ejercicios.
drop policy "gym_sessions: todo sobre las propias" on public.gym_sessions;
create policy "gym_sessions: todo sobre las propias" on public.gym_sessions
  for all to authenticated using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (parse_id is null or exists (select 1 from public.parses p where p.id = parse_id and p.user_id = (select auth.uid())))
  );
drop policy "gym_exercises: todo sobre los propios" on public.gym_exercises;
create policy "gym_exercises: todo sobre los propios" on public.gym_exercises
  for all to authenticated using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.gym_sessions s where s.id = session_id and s.user_id = (select auth.uid()))
  );
drop policy "gym_sets: todo sobre las propias" on public.gym_sets;
create policy "gym_sets: todo sobre las propias" on public.gym_sets
  for all to authenticated using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.gym_exercises e where e.id = exercise_entry_id and e.user_id = (select auth.uid()))
  );

-- ============ 5. PERMISOS QUE SOBRAN ============

revoke truncate, references, trigger on all tables in schema public from authenticated;
alter default privileges in schema public revoke truncate, references, trigger on tables from authenticated;
-- RLS ya lo impedía por no tener política; sin el permiso, tampoco pasa si algún día se agrega una por error.
revoke insert, delete on public.parses from authenticated;
revoke delete on public.profiles from authenticated;
revoke update on public.recordings, public.coach_turns from authenticated;
revoke insert, update, delete on public.alias_suggestion_votes from authenticated;
