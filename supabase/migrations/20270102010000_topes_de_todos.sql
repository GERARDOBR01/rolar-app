-- Antes de abrir Rolar a testers (decisión 0099). No borra nada; de lo guardado solo cambia fechas que estén en el futuro.
--
-- 1. El tope de la IA era solo por persona, y una cuenta podía gastar casi toda la cuota gratis del día, que es de todos. Además se
--    reiniciaba borrando la cuenta y haciéndola otra vez. Ahora cada turno aparta lo que va a costar, contra un tope por persona y uno de todos.
-- 2. Con la hora del teléfono adelantada, lo guardado quedaba con fecha del futuro y todo cambio de después se descartaba en silencio.
-- 3. Menos espacio por cuenta en las notas de jiu jitsu: 3 000 son más de diez años de clases.

-- ============ 1. LA CUOTA DE LA IA ============

-- En unidades de Cloudflare (10 000 gratis al día, docs/research/voz.md). Sin dueño: borrar una cuenta no lo regresa.
create table interno.ai_day (
  day date primary key,
  cost integer not null
);
revoke all on interno.ai_day from public, anon, authenticated;

alter table public.ai_uses add column cost integer not null default 0;

-- Con `p_cost` opcional, las funciones ya desplegadas siguen sirviendo: se les cuenta lo que cuesta un audio normal, para que nadie
-- pierda turnos mientras se despliegan las nuevas.
drop function public.take_ai_turn(uuid, text, integer);
create function public.take_ai_turn(p_user uuid, p_kind text, p_max integer, p_cost integer default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day constant date := (now() at time zone 'utc')::date;
  v_cost constant integer := greatest(1, coalesce(p_cost, case p_kind when 'voice' then 180 else 125 end));
  c_persona constant integer := 2500;
  c_todos constant integer := 9000;
begin
  if p_max < 1 or v_cost > c_persona then
    return false;
  end if;
  -- Solo sirve lo de hoy: el resto no se guarda.
  delete from interno.ai_day where day < v_day;
  delete from public.ai_uses where user_id = p_user and day < v_day;
  -- Primero el de todos: quien llega a la vez espera aquí.
  insert into interno.ai_day as d (day, cost) values (v_day, v_cost)
    on conflict (day) do update set cost = d.cost + excluded.cost where d.cost + excluded.cost <= c_todos;
  if not found then
    return false;
  end if;
  -- Lo de la persona va junto entre voz y entrenador; los turnos, por separado.
  if coalesce((select sum(u.cost) from public.ai_uses u where u.user_id = p_user and u.day = v_day), 0) + v_cost <= c_persona then
    insert into public.ai_uses as u (user_id, day, kind, cost) values (p_user, v_day, p_kind, v_cost)
      on conflict (user_id, kind, day) do update set times = u.times + 1, cost = u.cost + excluded.cost where u.times < p_max;
    if found then
      return true;
    end if;
  end if;
  update interno.ai_day set cost = cost - v_cost where day = v_day;
  return false;
end;
$$;

-- Después de llamar a la IA: negativo devuelve el turno y su costo; positivo cobra lo que costó de más.
create function public.settle_ai_turn(p_user uuid, p_kind text, p_extra integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day constant date := (now() at time zone 'utc')::date;
  v_extra constant integer := least(greatest(p_extra, -100000), 100000);
begin
  update interno.ai_day set cost = greatest(0, cost + v_extra) where day = v_day;
  update public.ai_uses set cost = greatest(0, cost + v_extra), times = greatest(0, times - (v_extra < 0)::integer)
    where user_id = p_user and kind = p_kind and day = v_day;
end;
$$;

revoke execute on function public.take_ai_turn(uuid, text, integer, integer) from public, anon, authenticated;
revoke execute on function public.settle_ai_turn(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.take_ai_turn(uuid, text, integer, integer) to service_role;
grant execute on function public.settle_ai_turn(uuid, text, integer) to service_role;

-- ============ 2. LA HORA DEL TELÉFONO ============

create function interno.hora_de_verdad()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := least(new.updated_at, now());
  return new;
end;
$$;
revoke execute on function interno.hora_de_verdad() from public, anon, authenticated;

-- Las que ya quedaron en el futuro no dejan entrar ningún cambio desde un teléfono con la hora bien.
update public.user_routines set updated_at = now() where updated_at > now();
update public.athlete_days set updated_at = now() where updated_at > now();

create trigger hora_de_verdad before insert or update on public.user_routines for each row execute function interno.hora_de_verdad();
create trigger hora_de_verdad before insert or update on public.athlete_days for each row execute function interno.hora_de_verdad();

-- ============ 3. ESPACIO ============

drop trigger tope_de_filas on public.bjj_sessions;
create trigger tope_de_filas after insert on public.bjj_sessions referencing new table as nuevas
  for each statement execute function interno.tope_de_filas('3000');
