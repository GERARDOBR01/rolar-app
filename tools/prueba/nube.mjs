// El contrato con la Supabase real: que exista todo lo que la app usa, sin sesión y sin escribir nada.
// - Lo que la app lee: saca cada `.from('tabla')…select('columnas')` del código de la app (con las tablas anidadas) y lo
//   pide con la llave pública y `limit=0`. RLS devuelve una lista vacía, pero si falta una tabla o una columna, la base
//   lo dice.
// - Lo que la app escribe: las columnas de cada tabla (de los tipos de apps/mobile/src/lib/rows.ts y upload-steps.ts),
//   pedidas igual.
// - Las funciones de la base: se llaman con argumentos que no se pueden usar. «Permiso denegado» o «valor inválido»
//   quiere decir que existen (y que sin sesión no corren); «no existe» es el error.
// - Las Edge Functions: que estén desplegadas (OPTIONS, sin correr nada). Y que se pueda entrar con correo.
//
//   node tools/prueba/nube.mjs     (usa EXPO_PUBLIC_SUPABASE_URL y _PUBLISHABLE_KEY; si no están, las públicas conocidas)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const APP = path.resolve(AQUI, '../../apps/mobile/src');
// Públicas por diseño (van dentro de cada APK): las mismas de los workflows.
const URL_ = (process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://ckzbjztpmnjmesvkdhry.supabase.co').trim();
const KEY = (process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_OkfnAsAqndt0BJ28XG_QOg_0EYwRvVX').trim();

/** Lo que la app escribe en cada tabla. Si cambia un tipo de rows.ts o upload-steps.ts, se cambia aquí. */
const WRITES = {
  bjj_sessions: 'id, performed_at, kind, duration_min, rpe, note, user_id',
  checkins: 'day, energy, user_id, updated_at',
  pains: 'id, joint, level, started_on, ended_on, user_id, updated_at',
  profiles: 'next_bjj_on, next_bjj_kind, tournament_on, user_id, updated_at',
  user_exercises: 'id, names, regions, user_id',
  user_routines: 'templates, updated_at, user_id',
  athlete_days: 'day, body, food, updated_at, user_id',
  recordings: 'id, storage_path, mime, duration_s, recorded_at',
  parses: 'id, status',
  gym_sessions: 'id, parse_id, intensity',
};

/** Las funciones de la base, con argumentos con los nombres de verdad pero valores que no se pueden convertir. */
const RPCS = {
  save_gym_session: { p_id: 'no-es-uuid', p_log: {}, p_performed_at: 'no-es-fecha', p_source: 'contrato' },
  report_error: { p_message: '', p_screen: 'contrato', p_version: '0' },
  take_ai_turn: { p_user: 'no-es-uuid', p_kind: 'contrato', p_max: 0 },
  confirm_parse: { p_parse_id: 'no-es-uuid', p_log: {}, p_aliases: [] },
};

const FUNCTIONS = ['parse-recording', 'coach', 'delete-account'];

// ── Lo que la app lee, sacado de su código ───────────────────────────────────
function sourceFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return sourceFiles(p);
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [p] : [];
  });
}

function reads() {
  const found = [];
  for (const file of sourceFiles(APP)) {
    const code = fs.readFileSync(file, 'utf8');
    for (const m of code.matchAll(/\.from\(\s*'([a-z_]+)'\s*\)/g)) {
      // La consulta sigue hasta el final de la instrucción: ahí busca su `.select(...)`.
      const rest = code.slice(m.index, m.index + 600).split(/;\s*\n/)[0];
      const sel = rest.match(/\.select\(\s*(?:'([^']*)'|([A-Z_]+))/);
      if (!sel) continue;
      let cols = sel[1];
      if (!cols) {
        const def = code.match(new RegExp(`const ${sel[2]}\\s*=\\s*'([^']*)'`, 's'));
        if (!def) throw new Error(`${path.relative(APP, file)}: no encontré qué columnas son ${sel[2]}.`);
        cols = def[1];
      }
      found.push({ table: m[1], cols: cols.replace(/\s+/g, ' ').trim(), where: path.relative(APP, file) });
    }
  }
  return found;
}

// ── Las consultas ────────────────────────────────────────────────────────────
const headers = { apikey: KEY, 'Content-Type': 'application/json' };
async function get(p) {
  const r = await fetch(`${URL_}${p}`, { headers });
  return { status: r.status, body: await r.json().catch(() => null) };
}

const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });

async function main() {
  const seen = new Set();
  for (const { table, cols, where } of reads()) {
    const k = `${table}|${cols}`;
    if (seen.has(k)) continue;
    seen.add(k);
    const r = await get(`/rest/v1/${table}?select=${encodeURIComponent(cols.replace(/ /g, ''))}&limit=0`);
    check(`lee ${table} (${where})`, r.status === 200, r.status === 200 ? '' : `${r.status} ${r.body?.message ?? ''}`);
  }
  for (const [table, cols] of Object.entries(WRITES)) {
    const r = await get(`/rest/v1/${table}?select=${encodeURIComponent(cols.replace(/ /g, ''))}&limit=0`);
    check(`escribe ${table}: ${cols}`, r.status === 200, r.status === 200 ? '' : `${r.status} ${r.body?.message ?? ''}`);
  }
  for (const [fn, args] of Object.entries(RPCS)) {
    const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers, body: JSON.stringify(args) });
    const body = await r.json().catch(() => null);
    // 42501: existe y sin sesión no se puede correr (como debe). 22P02/22007: existe; el valor no se pudo convertir.
    const exists = ['42501', '22P02', '22007', '22008'].includes(body?.code);
    check(`función ${fn}`, exists, exists ? `(${body.code}: sin sesión no corre)` : `${r.status} ${body?.code ?? ''} ${body?.message ?? ''}`);
  }
  for (const fn of FUNCTIONS) {
    const r = await fetch(`${URL_}/functions/v1/${fn}`, { method: 'OPTIONS', headers });
    check(`Edge Function ${fn}`, r.status !== 404, r.status === 404 ? 'no está desplegada' : '');
  }
  const auth = await get('/auth/v1/settings');
  check('entrar con correo', auth.status === 200 && auth.body?.external?.email === true, auth.status === 200 ? '' : `${auth.status}`);
  check('crear cuentas', auth.status === 200 && auth.body?.disable_signup === false, auth.body?.disable_signup ? 'las cuentas nuevas están apagadas' : '');

  for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.detail ? `  ${r.detail}` : ''}`);
  const bad = results.filter((r) => !r.ok);
  console.log(bad.length ? `\nFalla el contrato con la nube: ${bad.length} de ${results.length}.` : `\nLa nube tiene todo lo que usa la app (${results.length} revisiones).`);
  if (bad.length) process.exit(1);
}

main().catch((e) => {
  // Un proyecto pausado pierde su dirección: eso no es un problema de red (pasó en diciembre de 2026).
  const gone = ['ENOTFOUND', 'EAI_AGAIN'].includes(e.cause?.code);
  console.error(`No se pudo revisar la nube: ${e.message}`);
  if (gone) console.error(`${new URL(URL_).host} no existe en el DNS: revisa si el proyecto está pausado en supabase.com/dashboard («Resume project»).`);
  process.exit(1);
});
