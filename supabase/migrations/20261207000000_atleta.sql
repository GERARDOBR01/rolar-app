-- Tus datos de atleta, día por día (decisión 0030): lo que mediste (peso, grasa, medidas) y lo que comiste (porciones
-- del SMAE y vasos de agua). Una fila por día: el teléfono la escribe entera y la última versión gana. Lo que cambia
-- poco (altura, año en que naciste, categoría) va con tus preferencias, en la cuenta.
create table public.athlete_days (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  body jsonb not null default '{}'::jsonb,
  food jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, day),
  -- Objetos chicos: un día no necesita más. Así nadie llena la base con una fila.
  constraint athlete_days_body_objeto check (jsonb_typeof(body) = 'object' and octet_length(body::text) <= 1000),
  constraint athlete_days_food_objeto check (jsonb_typeof(food) = 'object' and octet_length(food::text) <= 1000),
  constraint athlete_days_dia_razonable check (day between date '2020-01-01' and date '2100-01-01')
);

alter table public.athlete_days enable row level security;

create policy "athlete_days: todo sobre los propios" on public.athlete_days
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Sin sesión no se escribe (como el resto desde 20261206000000_endurecer).
revoke insert, update, delete, truncate, references, trigger on public.athlete_days from anon;
