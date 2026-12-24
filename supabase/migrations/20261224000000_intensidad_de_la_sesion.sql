-- Con qué intensidad planeó Rolar cada sesión (decisión 0034): 'train' (fuerte) o 'light' (suave).
-- Un día suave trae la mitad de las series a propósito. Sin guardarlo, la siguiente rutina salía de esa mitad y la semana
-- de descarga contaba como fuerte: el volumen no volvía y la descarga no terminaba.
-- Null: no se sabe (a mano, con la voz o de antes). Las apps viejas no la mandan y siguen funcionando.

alter table public.gym_sessions
  add column intensity text check (intensity in ('train', 'light'));

-- La misma función de 20261112050451, que ahora también guarda `intensity` del registro. Los permisos no cambian.
create or replace function public.save_gym_session(p_id uuid, p_log jsonb, p_performed_at timestamptz, p_source text)
returns uuid
language plpgsql
-- Corre con los permisos del usuario: RLS decide qué puede leer y escribir.
security invoker
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_entry uuid;
  ex record;
  st record;
begin
  if v_user is null then
    raise exception 'no autenticado';
  end if;
  -- Los errores de datos van con un código de la clase 22: el teléfono sabe que repetir no los arregla.
  if p_source is null or p_source not in ('guided', 'manual') then
    raise exception 'origen inválido: %', p_source using errcode = '22023';
  end if;
  if jsonb_typeof(p_log -> 'exercises') is distinct from 'array' or jsonb_array_length(p_log -> 'exercises') = 0 then
    raise exception 'el registro no tiene ejercicios' using errcode = '22023';
  end if;
  if exists (select 1 from public.gym_sessions s where s.id = p_id and s.parse_id is not null) then
    raise exception 'esa sesión viene de una grabación: se corrige en Revisar' using errcode = '22023';
  end if;

  delete from public.gym_sessions where id = p_id;
  insert into public.gym_sessions (id, user_id, parse_id, performed_at, duration_min, session_rpe, source, intensity)
  values (p_id, v_user, null, p_performed_at, (p_log ->> 'duration_min')::numeric, (p_log ->> 'session_rpe')::numeric, p_source, p_log ->> 'intensity');

  for ex in select value, ordinality from jsonb_array_elements(p_log -> 'exercises') with ordinality loop
    insert into public.gym_exercises (session_id, user_id, position, exercise_id, superset_group)
    values (p_id, v_user, ex.ordinality, ex.value ->> 'exercise_id', (ex.value ->> 'superset_group')::integer)
    returning id into v_entry;

    for st in select value, ordinality from jsonb_array_elements(coalesce(ex.value -> 'sets', '[]'::jsonb)) with ordinality loop
      insert into public.gym_sets (
        exercise_entry_id, user_id, position, reps, weight, unit, per_side, duration_s, to_failure, rir, rpe, set_type, tempo
      ) values (
        v_entry, v_user, st.ordinality,
        (st.value ->> 'reps')::integer,
        (st.value ->> 'weight')::numeric,
        st.value ->> 'unit',
        coalesce((st.value ->> 'per_side')::boolean, false),
        (st.value ->> 'duration_s')::numeric,
        coalesce((st.value ->> 'to_failure')::boolean, false),
        (st.value ->> 'rir')::integer,
        (st.value ->> 'rpe')::numeric,
        st.value ->> 'set_type',
        st.value ->> 'tempo'
      );
    end loop;
  end loop;

  return p_id;
end;
$$;
