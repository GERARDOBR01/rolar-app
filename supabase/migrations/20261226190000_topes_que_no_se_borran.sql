-- Revisión de seguridad antes de abrir Rolar a más gente (decisión 0069):
--
-- 1. El tope diario de la IA se contaba con las filas de `parses` y `coach_turns`, que cada quien puede borrar (las del
--    entrenador directo; las de la voz, borrando su grabación). Borrarlas reiniciaba la cuenta, y muchas peticiones a la
--    vez pasaban todas antes de guardarse la primera. Ahora hay un contador aparte que solo toca la service role, y
--    se aparta el turno antes de llamar a la IA, en una sola instrucción.
-- 2. La función de la voz baja el audio con la service role, que salta RLS, de la ruta que dice `recordings`. Nada
--    obligaba a que esa ruta fuera de tu carpeta.
-- 3. `confirmed_json` lo escribe la app y no tenía tope de tamaño: una cuenta podía llenar la base de todos.

create table public.ai_uses (
  user_id uuid not null references auth.users (id) on delete cascade,
  -- El día en UTC, como el tope de antes.
  day date not null default (now() at time zone 'utc')::date,
  kind text not null check (kind in ('voice', 'coach')),
  times integer not null default 1,
  primary key (user_id, kind, day)
);
alter table public.ai_uses enable row level security;
revoke all on public.ai_uses from anon, authenticated;

-- Aparta un turno: true si todavía cabía. Si dos peticiones llegan juntas, la segunda espera a la primera.
create function public.take_ai_turn(p_user uuid, p_kind text, p_max integer)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_day constant date := (now() at time zone 'utc')::date;
begin
  if p_max < 1 then
    return false;
  end if;
  -- Solo sirve el de hoy: el resto no se guarda.
  delete from public.ai_uses where user_id = p_user and day < v_day;
  insert into public.ai_uses as u (user_id, day, kind) values (p_user, v_day, p_kind)
    on conflict (user_id, kind, day) do update set times = u.times + 1 where u.times < p_max;
  return found;
end;
$$;
revoke execute on function public.take_ai_turn(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.take_ai_turn(uuid, text, integer) to service_role;

-- `not valid`: no revisa lo ya guardado; sí todo lo nuevo.
alter table public.recordings
  add constraint recordings_path_propia check (starts_with(storage_path, user_id::text || '/') and storage_path !~ '\.\.' and char_length(storage_path) <= 200) not valid;

alter table public.parses
  add constraint parses_confirmed_size check (confirmed_json is null or octet_length(confirmed_json::text) <= 200000) not valid;
