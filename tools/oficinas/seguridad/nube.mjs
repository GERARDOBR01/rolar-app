// Las reglas que miran la Supabase de verdad: que lo que probamos aquí sea lo que hay allá. Solo leen. La mitad pregunta como
// lo haría un extraño (con la llave pública y sin sesión); la otra, con el token del dueño, y nunca saca filas: solo cuentas.
import fs from 'node:fs';
import path from 'node:path';

import { sql } from '../../nube/sql.mjs';
import { aviso, falla, RAIZ, sinRevisar } from '../oficina.mjs';

const REF = process.env.SUPABASE_PROJECT_REF || 'ckzbjztpmnjmesvkdhry';
const API = `https://${REF}.supabase.co`;
const KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || 'sb_publishable_OkfnAsAqndt0BJ28XG_QOg_0EYwRvVX';
const FUNCIONES = ['parse-recording', 'coach', 'delete-account'];
/** Lo gratis de Supabase: base y almacenamiento. */
export const LIMITES = { base: 500 * 1024 ** 2, audios: 1024 ** 3 };

const pedir = async (url, op = {}) => {
  try {
    return await fetch(url, { signal: AbortSignal.timeout(20_000), ...op });
  } catch (e) {
    throw sinRevisar(`no respondió ${new URL(url).host} (${e.cause?.code ?? e.name})`);
  }
};
const extraño = (ruta, op = {}) => pedir(API + ruta, { ...op, headers: { apikey: KEY, 'content-type': 'application/json', ...op.headers } });
const dueño = async (consulta) => {
  if (!process.env.SUPABASE_ACCESS_TOKEN) throw sinRevisar('falta SUPABASE_ACCESS_TOKEN');
  return sql(consulta);
};
const tablas = (ctx) => [...new Set(ctx.archivos(/^supabase\/migrations\/.*\.sql$/).flatMap((f) => [...ctx.leer(f).matchAll(/^create table (?:if not exists )?public\.(\w+)/gm)].map((m) => m[1])))];

/** Las consultas, aparte: las pruebas las corren contra el Postgres de packages/nube. Solo devuelven cuentas. */
export const PERMISOS = `with t as (select oid, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r')
        select (select count(*) from t where not relrowsecurity) as sin_rls,
          (select count(*) from pg_policies where schemaname in ('public', 'storage') and tablename <> 'remote_programs' and (coalesce(qual, '') || coalesce(with_check, '')) not like '%uid()%') as politicas_abiertas,
          (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and prosecdef and has_function_privilege('anon', oid, 'EXECUTE')) as dueno_anon,
          (select count(*) from t where has_table_privilege('anon', oid, 'INSERT, UPDATE, DELETE, TRUNCATE')) as anon_escribe,
          (select count(*) from t where has_table_privilege('authenticated', oid, 'TRUNCATE')) as truncate,
          (select count(*) from storage.buckets where public or file_size_limit is null or allowed_mime_types is null) as bucket_mal`;
export const DATOS = `select (select count(*) from public.recordings where not starts_with(storage_path, user_id::text || '/') or storage_path like '%..%') as ruta_ajena,
          (select count(*) from storage.objects o where o.bucket_id = 'recordings' and not exists (select 1 from auth.users u where u.id::text = split_part(o.name, '/', 1))) as huerfanos,
          (select count(*) from public.gym_exercises e join public.gym_sessions s on s.id = e.session_id where s.user_id <> e.user_id)
            + (select count(*) from public.gym_sets x join public.gym_exercises e on e.id = x.exercise_entry_id where e.user_id <> x.user_id) as colgado,
          (select count(*) from public.app_admins) as admins`;
export const ESPACIO = `select pg_database_size(current_database()) as base, (select coalesce(sum((metadata ->> 'size')::bigint), 0) from storage.objects) as audios`;

/** El tope de audios (interno.cabe_audio) cuenta con los permisos de `postgres`. Si no pudiera ver todo, no dejaría subir a nadie. */
export const CONTAR = `select rolbypassrls or rolsuper as salta_rls, has_schema_privilege('postgres', 'storage', 'USAGE') and has_table_privilege('postgres', 'storage.objects', 'SELECT') as ve_audios,
    has_schema_privilege('postgres', 'auth', 'USAGE') and has_table_privilege('postgres', 'auth.users', 'SELECT') as ve_cuentas from pg_roles where rolname = 'postgres'`;

/** Qué dice cada número que devuelve la base. Aparte, para probarlo sin red. */
export function evaluarBase(r) {
  const h = [];
  const cero = { sin_rls: 'tablas sin RLS', politicas_abiertas: 'políticas que no miran de quién es la fila', dueno_anon: 'funciones con permisos de dueño que corren sin sesión', anon_escribe: 'tablas donde se puede escribir sin sesión', truncate: 'tablas que se pueden vaciar con sesión', bucket_mal: 'bucket de audios público o sin tope' };
  for (const [k, que] of Object.entries(cero)) if (Number(r[k]) !== 0) h.push(falla(`${r[k]} ${que}`));
  return h;
}
export function evaluarDatos(r) {
  const h = [];
  if (Number(r.ruta_ajena)) h.push(falla(`${r.ruta_ajena} grabaciones apuntan a la carpeta de otra cuenta: alguien pudo usar esa falla`));
  if (Number(r.huerfanos)) h.push(falla(`${r.huerfanos} audios de cuentas que ya se borraron`));
  if (Number(r.colgado)) h.push(falla(`${r.colgado} ejercicios o series cuelgan de la sesión de otro`));
  if (Number(r.admins) > 1) h.push(aviso(`${r.admins} personas pueden publicar programas para todos; debería ser una`));
  return h;
}
export function evaluarEspacio(r) {
  const h = [];
  for (const [que, usado, limite] of [['la base', r.base, LIMITES.base], ['los audios', r.audios, LIMITES.audios]]) {
    const p = Math.round((100 * Number(usado)) / limite);
    if (p >= 85) h.push(falla(`${que}: ${p} % de lo gratis. Al llenarse, nadie podrá guardar`));
    else if (p >= 60) h.push(aviso(`${que}: ${p} % de lo gratis. Toca decidir: borrar audios viejos o pagar el plan`));
  }
  return h;
}
export function evaluarAuth(c) {
  const h = [];
  if (!(c.password_min_length >= 8)) h.push(falla('Authentication > Email: el mínimo de la contraseña debe ser 8'));
  if (c.mailer_autoconfirm) h.push(falla('se puede crear una cuenta con el correo de otro: prende «Confirm email»'));
  if (c.mailer_secure_email_change_enabled === false) h.push(falla('con una sesión robada se cambia el correo sin que el dueño se entere: prende «Secure email change»'));
  if (c.external_anonymous_users_enabled) h.push(falla('las cuentas anónimas están prendidas: cada una estrena topes nuevos'));
  if (c.refresh_token_rotation_enabled === false) h.push(falla('sin rotación, un token robado sirve para siempre'));
  if (c.jwt_exp > 3600) h.push(falla('las sesiones robadas duran más de una hora'));
  const vuelta = String(c.uri_allow_list ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  // Un enlace de correo solo puede volver a Rolar: si volviera a cualquier lado, ahí iría a dar el código.
  for (const u of vuelta) if (!/^(rolar:\/\/|https:\/\/gerardobr01\.github\.io\/)/.test(u)) h.push(falla('una dirección de vuelta que no es de Rolar (Authentication > URL Configuration)'));
  if (!c.security_captcha_enabled) h.push(aviso('sin captcha al crear cuentas: con mucha gente, un robot podría crear miles'));
  return h;
}

export const reglasDeLaNube = [
  {
    id: 'nube-extrano',
    que: 'sin sesión, la nube no enseña ni una fila de nadie',
    donde: 'nube',
    reservado: true,
    async revisar(ctx) {
      const h = [];
      const lista = tablas(ctx);
      if (lista.length < 15) return [falla('no encontré las tablas en las migraciones')];
      await Promise.all(lista.map(async (t) => {
        const r = await extraño(`/rest/v1/${t}?select=*&limit=1`);
        const cuerpo = await r.json().catch(() => null);
        // Los programas del libro son de todos; 401 y 403 es que ni pregunta.
        if (r.ok && Array.isArray(cuerpo) && cuerpo.length && t !== 'remote_programs') h.push(falla(`${t} se puede leer sin sesión`));
        else if (r.status >= 500) throw sinRevisar(`${t} respondió ${r.status}`);
      }));
      const audios = await extraño('/storage/v1/object/list/recordings', { method: 'POST', body: '{"prefix":"","limit":1}' });
      const vistos = await audios.json().catch(() => null);
      if (audios.ok && Array.isArray(vistos) && vistos.length) h.push(falla('la lista de audios se ve sin sesión'));
      return h;
    },
  },
  {
    id: 'nube-funciones',
    que: 'las funciones de la nube rechazan a quien no trae sesión, o trae una falsa',
    donde: 'nube',
    reservado: true,
    async revisar() {
      const h = [];
      await Promise.all(FUNCIONES.flatMap((f) => [{}, { authorization: 'Bearer eyJhbGciOiJub25lIn0.e30.' }].map(async (headers) => {
        const r = await extraño(`/functions/v1/${f}`, { method: 'POST', body: '{}', headers });
        if (r.status >= 500) throw sinRevisar(`${f} respondió ${r.status}`);
        if (r.status !== 401) h.push(falla(`${f} respondió ${r.status} sin sesión; debía ser 401`));
      })));
      return h;
    },
  },
  {
    id: 'nube-permisos',
    que: 'los permisos de la base de verdad son los que probamos',
    donde: 'nube',
    reservado: true,
    async revisar() {
      const [r] = await dueño(PERMISOS);
      return evaluarBase(r);
    },
  },
  {
    id: 'nube-topes',
    que: 'la base puede contar los audios de cada quien, para el tope',
    donde: 'nube',
    async revisar() {
      const [r] = await dueño(CONTAR);
      return r.salta_rls && r.ve_audios && r.ve_cuentas ? [] : [falla('postgres no ve los audios o las cuentas: interno.cabe_audio no dejaría subir a nadie')];
    },
  },
  {
    id: 'nube-datos',
    que: 'nadie usó las fallas que ya cerramos, y borrar una cuenta no deja nada',
    donde: 'nube',
    reservado: true,
    async revisar() {
      const [r] = await dueño(DATOS);
      return evaluarDatos(r);
    },
  },
  {
    id: 'nube-espacio',
    que: 'queda lugar para los datos de todos',
    donde: 'nube',
    async revisar() {
      const [r] = await dueño(ESPACIO);
      return evaluarEspacio(r);
    },
  },
  {
    id: 'nube-migraciones',
    que: 'la base tiene todas las migraciones del repo',
    donde: 'nube',
    async revisar() {
      const puestas = new Set((await dueño('select version from supabase_migrations.schema_migrations')).map((r) => String(r.version)));
      const faltan = fs.readdirSync(path.join(RAIZ, 'supabase/migrations')).map((f) => f.split('_')[0]).filter((v) => !puestas.has(v));
      return faltan.length ? [falla(`faltan ${faltan.length}: ${faltan.join(', ')}`)] : [];
    },
  },
  {
    id: 'nube-cuentas',
    que: 'entrar y crear cuenta en Supabase está bien configurado',
    donde: 'nube',
    // Sin `reservado`: todo esto lo puede comprobar cualquiera desde fuera, y así el dueño sabe qué cambiar.
    async revisar() {
      const token = process.env.SUPABASE_ACCESS_TOKEN;
      if (!token) throw sinRevisar('falta SUPABASE_ACCESS_TOKEN');
      const r = await pedir(`https://api.supabase.com/v1/projects/${REF}/config/auth`, { headers: { authorization: `Bearer ${token}` } });
      if (!r.ok) throw sinRevisar(`Supabase respondió ${r.status}`);
      // Trae la contraseña del correo saliente: de aquí no sale nada más que lo que dice evaluarAuth.
      return evaluarAuth(await r.json());
    },
  },
  {
    id: 'nube-respaldo',
    que: 'hay un respaldo de esta semana',
    donde: 'nube',
    async revisar(ctx) {
      const repo = process.env.GITHUB_REPOSITORY || 'GERARDOBR01/rolar-app';
      const token = process.env.GITHUB_TOKEN;
      const r = await pedir(`https://api.github.com/repos/${repo}/actions/workflows/respaldo.yml/runs?status=success&per_page=1`, { headers: token ? { authorization: `Bearer ${token}` } : {} });
      if (r.status !== 404 && !r.ok) throw sinRevisar(`GitHub respondió ${r.status}`);
      const ultimo = r.ok ? (await r.json()).workflow_runs?.[0]?.created_at : null;
      const dias = ultimo ? (ctx.hoy.getTime() - Date.parse(ultimo)) / 86_400_000 : Infinity;
      return dias > 9 ? [falla(ultimo ? `el último es de hace ${Math.floor(dias)} días` : 'nunca ha corrido uno')] : [];
    },
  },
];
