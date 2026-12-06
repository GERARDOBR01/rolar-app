-- El embudo de la beta, por semana: solo cuentas, nunca quién. Se corre en Supabase > SQL Editor (es de lectura).
-- Activo = anotó al menos un entreno de gym o de jiu jitsu esa semana (lunes a domingo, hora de México).
-- Las descargas del APK salen aparte: node tools/metricas/descargas.mjs
with semanas as (
  select generate_series(date_trunc('week', now() at time zone 'America/Mexico_City') - interval '7 weeks',
                         date_trunc('week', now() at time zone 'America/Mexico_City'), interval '1 week')::date as semana
),
entrenos as (
  select user_id, (performed_at at time zone 'America/Mexico_City')::date as dia, 'gym' as tipo from public.gym_sessions
  union all
  select user_id, (performed_at at time zone 'America/Mexico_City')::date, 'bjj' from public.bjj_sessions
),
altas as (
  select id, (created_at at time zone 'America/Mexico_City')::date as dia, email_confirmed_at is not null as confirmada
  from auth.users
)
select
  s.semana,
  (select count(*) from altas a where a.dia >= s.semana and a.dia < s.semana + 7) as cuentas_nuevas,
  (select count(*) from altas a where a.dia >= s.semana and a.dia < s.semana + 7 and a.confirmada) as confirmadas,
  (select count(distinct e.user_id) from entrenos e where e.dia >= s.semana and e.dia < s.semana + 7) as activos,
  (select count(*) from entrenos e where e.dia >= s.semana and e.dia < s.semana + 7) as entrenos,
  -- Se quedan: de las cuentas de la semana anterior, cuántas anotaron algo esta semana.
  (select count(distinct e.user_id) from entrenos e join altas a on a.id = e.user_id
    where a.dia >= s.semana - 7 and a.dia < s.semana and e.dia >= s.semana and e.dia < s.semana + 7) as siguen_de_la_anterior,
  (select count(*) from altas a where a.dia < s.semana + 7) as cuentas_total
from semanas s
order by s.semana desc;
