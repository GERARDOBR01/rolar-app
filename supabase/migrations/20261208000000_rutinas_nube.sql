-- Rutinas en la nube (decisión 0031): los programas del libro se pueden cambiar sin sacar otra versión de la app.
-- La app trae los suyos de respaldo; lo que hay aquí los cambia (mismo id), los agrega (id nuevo) o los esconde
-- (`hidden`). Lo que llega se valida en la app con el mismo esquema que el libro (mergePrograms en packages/catalog):
-- algo mal escrito se ignora y queda el de la app.
--
-- Solo publica quien está en `app_admins`. A esa tabla nadie se agrega desde la app: el dueño se pone una vez desde el
-- editor SQL del panel (su id no va en el repo, que es público):
--   insert into public.app_admins (user_id) values ('<tu id de Authentication > Users>');

create table public.app_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);

alter table public.app_admins enable row level security;

-- Cada quien solo puede ver si él mismo está (así la app sabe si enseñar «Publicar para todos»). Nadie escribe aquí
-- desde la app: no hay políticas de insert, update ni delete.
create policy "app_admins: verse a sí mismo" on public.app_admins
  for select to authenticated using ((select auth.uid()) = user_id);

revoke all on public.app_admins from anon;
revoke insert, update, delete, truncate, references, trigger on public.app_admins from authenticated;

create table public.remote_programs (
  id text primary key,
  data jsonb not null,
  hidden boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid() references auth.users (id) on delete set null,
  constraint remote_programs_id_valido check (id ~ '^[a-z0-9_]{1,60}$'),
  -- Un programa es un objeto con su mismo id y de tamaño razonable (los del libro pesan 1 a 3 KB).
  constraint remote_programs_data_objeto check (jsonb_typeof(data) = 'object' and data ->> 'id' = id and octet_length(data::text) <= 20000)
);

alter table public.remote_programs enable row level security;

-- Leer: todos, también sin sesión (la bienvenida y el libro pueden abrirse antes de entrar).
create policy "remote_programs: leer todos" on public.remote_programs
  for select to anon, authenticated using (true);

-- Escribir: solo quien está en app_admins. La subconsulta pasa por la política de app_admins (solo ves tu renglón),
-- así que es verdad solo si el que escribe es admin.
create policy "remote_programs: publicar admins" on public.remote_programs
  for insert to authenticated with check (exists (select 1 from public.app_admins a where a.user_id = (select auth.uid())));
create policy "remote_programs: cambiar admins" on public.remote_programs
  for update to authenticated
  using (exists (select 1 from public.app_admins a where a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.app_admins a where a.user_id = (select auth.uid())));
create policy "remote_programs: quitar admins" on public.remote_programs
  for delete to authenticated using (exists (select 1 from public.app_admins a where a.user_id = (select auth.uid())));

revoke insert, update, delete, truncate, references, trigger on public.remote_programs from anon;
-- Quién publicó (updated_by) no se lee desde la app: solo el programa, si está escondido y cuándo cambió.
revoke select on public.remote_programs from anon, authenticated;
grant select (id, data, hidden, updated_at) on public.remote_programs to anon, authenticated;

-- Quién lo cambió y cuándo los pone la base, no la app.
create or replace function public.remote_programs_sello() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;

revoke execute on function public.remote_programs_sello() from public, anon, authenticated;

create trigger remote_programs_sello before insert or update on public.remote_programs
  for each row execute function public.remote_programs_sello();

create index remote_programs_updated_by_idx on public.remote_programs (updated_by);
