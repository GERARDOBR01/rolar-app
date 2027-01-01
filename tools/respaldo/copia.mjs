// Qué lleva un respaldo y cómo vuelve a la base. Sin red ni archivos: se prueba de ida y vuelta con una base en memoria
// (restaurar.test.mjs). Lo usan respaldar.mjs y restaurar.mjs.

const PAGE = 2000;
const CHUNK = 500;
const name = (n) => `"${String(n).replace(/"/g, '""')}"`;
/** Un texto dentro de una instrucción. Aquí va lo que escribió la gente: nunca se pega sin esto. */
const text = (s) => `E'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "''")}'`;
const json = (v) => `${text(JSON.stringify(v))}::jsonb`;

/** Todas las tablas de `public` y las cuentas (id, correo y preferencias, sin contraseñas). `sql` corre una consulta y da sus filas. */
export async function copiar(sql) {
  const names = (await sql(`select table_name as t from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1`)).map((r) => r.t);
  // Si esto baja de golpe, algo está mal: mejor en rojo que un respaldo vacío que se ve bien.
  if (names.length < 10) throw new Error(`Solo se vieron ${names.length} tablas.`);
  const tables = {};
  for (const t of names) {
    tables[t] = [];
    for (let from = 0; ; from += PAGE) {
      const rows = await sql(`select to_jsonb(x) as r from public.${name(t)} x order by x::text limit ${PAGE} offset ${from}`);
      tables[t].push(...rows.map((r) => r.r));
      if (rows.length < PAGE) break;
    }
  }
  const accounts = await sql(`select id, email, created_at, raw_user_meta_data as meta from auth.users order by created_at`);
  if (!accounts.length) throw new Error('No se vio ninguna cuenta.');
  return { tables, accounts };
}

/**
 * Las instrucciones para devolver un respaldo a una base nueva, ya con las migraciones. Todo o nada, y nunca encima de otra cosa: si
 * ya hay una cuenta, se detiene sin tocar nada. Las cuentas vuelven sin contraseña y sin confirmar: cada quien entra con «Olvidé mi
 * contraseña», que le llega a su correo.
 */
export function restaurar({ tables, accounts }) {
  const out = [
    'begin;',
    `do $$ begin if exists (select 1 from auth.users) then raise exception 'Esta base ya tiene cuentas: restaurar es solo para una nueva.'; end if; end $$;`,
    // Sin disparadores ni orden entre tablas: las filas vuelven tal cual estaban. Lo que cuelga de algo que no vino se revisa al final.
    `set local session_replication_role = replica;`,
  ];
  for (const a of accounts)
    out.push(
      `insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', ${text(a.id)}, 'authenticated', 'authenticated', ${a.email == null ? 'null' : text(a.email)}, ${json(a.meta ?? {})}, '{"provider":"email","providers":["email"]}', ${a.created_at ? text(a.created_at) : 'now()'}, now(), '', '', '', '');`,
      ...(a.email == null
        ? []
        : [
            `insert into auth.identities (provider_id, user_id, provider, identity_data, created_at, updated_at)
  values (${text(a.id)}, ${text(a.id)}, 'email', ${json({ sub: a.id, email: a.email, email_verified: false })}, now(), now());`,
          ]),
    );
  for (const [t, rows] of Object.entries(tables)) {
    if (!rows.length) continue;
    // Solo las columnas que trae el respaldo: las que se agregaron después se quedan con su valor de siempre.
    const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))].map(name).join(', ');
    for (let i = 0; i < rows.length; i += CHUNK)
      out.push(`insert into public.${name(t)} (${cols}) overriding system value select ${cols} from jsonb_populate_recordset(null::public.${name(t)}, ${json(rows.slice(i, i + CHUNK))});`);
    out.push(`do $$ begin if (select count(*) from public.${name(t)}) <> ${rows.length} then raise exception 'No volvieron todas las filas de %', ${text(t)}; end if; end $$;`);
  }
  out.push(
    // Que nada cuelgue de algo que no volvió, y que los contadores sigan donde iban.
    `do $$
declare r record; n bigint;
begin
  for r in
    select c.conrelid::regclass as child, c.confrelid::regclass as parent, c.conname,
      (select string_agg(format('c.%I = p.%I', a.attname, b.attname), ' and ') from unnest(c.conkey, c.confkey) as k(x, y)
        join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.x join pg_attribute b on b.attrelid = c.confrelid and b.attnum = k.y) as joined,
      (select string_agg(format('c.%I is not null', a.attname), ' and ') from unnest(c.conkey) as k(x) join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.x) as filled
    from pg_constraint c where c.contype = 'f' and c.connamespace = 'public'::regnamespace
  loop
    execute format('select count(*) from %s c where %s and not exists (select 1 from %s p where %s)', r.child, r.filled, r.parent, r.joined) into n;
    if n > 0 then raise exception '% filas de % cuelgan de algo que no volvió (%)', n, r.child, r.conname; end if;
  end loop;
  for r in select c.table_name as t, c.column_name as col from information_schema.columns c where c.table_schema = 'public' and c.is_identity = 'YES' loop
    execute format('select setval(pg_get_serial_sequence(%L, %L), coalesce(max(%I), 0) + 1, false) from public.%I', 'public.' || quote_ident(r.t), r.col, r.col, r.t);
  end loop;
end $$;`,
    'commit;',
  );
  return `${out.join('\n')}\n`;
}
