// Un Postgres de verdad en memoria (PGlite) con todas las migraciones de supabase/migrations, en orden: para probar el
// esquema, los permisos y las funciones sin tocar la nube. Lo que pone Supabase por su cuenta (roles, auth, storage y
// los permisos por defecto) se imita aquí con lo mínimo que usan las migraciones.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import { PGlite } from '@electric-sql/pglite';

const MIGRATIONS = fileURLToPath(new URL('../../../supabase/migrations/', import.meta.url));

const SUPABASE = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;

  create schema auth;
  grant usage on schema auth to anon, authenticated, service_role;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}'::jsonb);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  grant usage on schema storage to anon, authenticated, service_role;
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, created_at timestamptz default now(), metadata jsonb);
  alter table storage.objects enable row level security;
  grant all on storage.objects to anon, authenticated, service_role;
  create function storage.foldername(name text) returns text[] language sql immutable as $$ select string_to_array(name, '/') $$;
`;

export const migrations = () => fs.readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort();

export async function newBase(): Promise<PGlite> {
  const db = await PGlite.create();
  await db.exec(SUPABASE);
  for (const file of migrations()) {
    try {
      await db.exec(fs.readFileSync(MIGRATIONS + file, 'utf8'));
    } catch (e) {
      throw new Error(`${file}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return db;
}

/** Corre una consulta como lo haría la app: con sesión (`userId`) o sin ella (null). */
export async function as<T>(db: PGlite, userId: string | null, sql: string, params: unknown[] = []): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [userId ?? '']);
    await tx.exec(`set local role ${userId ? 'authenticated' : 'anon'}`);
    return (await tx.query<T>(sql, params)).rows;
  });
}
