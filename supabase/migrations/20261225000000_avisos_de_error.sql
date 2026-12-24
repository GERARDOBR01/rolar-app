-- Avisos de error (decisión 0039): qué falló, en qué pantalla y en qué versión, para arreglarlo sin que nadie lo reporte.
-- A propósito no hay usuario, correo ni nada de lo que anotas: se suman por día y no se sabe de quién fue cada uno.
-- El teléfono ya limpia el texto (apps/mobile/src/lib/error-text.ts); aquí se recorta por si acaso.

create table public.app_errors (
  id bigint generated always as identity primary key,
  day date not null default current_date,
  version text not null check (char_length(version) <= 40),
  screen text not null check (char_length(screen) <= 80),
  message text not null check (char_length(message) <= 200),
  times integer not null default 1,
  unique (day, version, screen, message)
);

-- Nadie la lee ni la escribe desde la app: se ve en el panel de Supabase. Solo entra por la función de abajo.
alter table public.app_errors enable row level security;
revoke all on public.app_errors from anon, authenticated;

create function public.report_error(p_message text, p_screen text, p_version text)
returns void
language plpgsql
-- Con permisos de dueño porque la tabla está cerrada; por eso revisa la sesión y pone los límites aquí.
security definer
set search_path = ''
as $$
declare
  -- Lo más que se guarda en un día: si algo se repite sin parar, suma en su renglón y no llena la base.
  max_rows constant integer := 200;
begin
  if (select auth.uid()) is null then
    raise exception 'no autenticado' using errcode = '42501';
  end if;
  if coalesce(btrim(p_message), '') = '' then
    return;
  end if;
  -- Tres meses bastan para arreglarlo.
  delete from public.app_errors where day < current_date - 90;

  update public.app_errors
    set times = least(times, 1000000) + 1
    where day = current_date and version = left(coalesce(p_version, ''), 40) and screen = left(coalesce(p_screen, ''), 80) and message = left(p_message, 200);
  if found or (select count(*) from public.app_errors where day = current_date) >= max_rows then
    return;
  end if;
  insert into public.app_errors (version, screen, message)
    values (left(coalesce(p_version, ''), 40), left(coalesce(p_screen, ''), 80), left(p_message, 200))
    on conflict (day, version, screen, message) do update set times = public.app_errors.times + 1;
end;
$$;

revoke execute on function public.report_error(text, text, text) from public, anon;
grant execute on function public.report_error(text, text, text) to authenticated;
