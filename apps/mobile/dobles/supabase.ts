// Una Supabase de mentira, en memoria, para probar la app sin tocar datos reales: el recorrido en el emulador
// (tools/prueba/) y la vista en el navegador. Solo entra con ROLAR_DOBLES=1 (metro.config.js la pone en el lugar de
// src/lib/supabase.ts); la app de verdad nunca la incluye.
//
// Trae una cuenta con datos inventados, relativos al día del teléfono: tres semanas de gym (lunes, miércoles y
// viernes) y de jiu jitsu (martes y jueves, cinta azul). Cambiar la fecha del emulador cambia qué toca hoy.
// Responde lo que la app usa: auth, consultas con filtros simples, upsert/insert/update/delete, rpc, storage y funciones.
import { addDays, localDate } from '@rolar/core';

import { CONSENT_VERSION, POLICY_VERSION } from '../src/lib/consent';
import { plainError } from '../src/lib/plain-error';

/**
 * Otros mundos, para el robot de la oficina Técnica (tools/oficinas/tecnica/robot.mjs), que los pone antes de abrir la app:
 * cuánto tarda la red (ms), si no hay señal, y cuántos días de historia trae la cuenta (0: recién creada).
 */
const mundo = globalThis as unknown as { __RED?: number; __SIN_RED?: boolean; __DIAS?: number; __SOLO?: 'gym' | 'bjj'; __CINTA?: string; __NACIO?: number | null; __TABLAS?: unknown; __PERMISO?: number; __TUTOR?: string; __VENCIDA?: boolean; __CUENTA?: () => unknown; __TORNEO?: number; __DOLOR?: string[] };
const red = () => mundo.__RED ?? 60;

type Row = Record<string, unknown>;
type Result = { data: unknown; error: { message: string; code?: string } | null; count?: number | null };

/** Lo que contesta supabase-js cuando la llamada no salió del teléfono. */
const SIN_RED: Result = { data: null, error: { message: 'TypeError: Network request failed' } };

export const supabaseConfigured = true;

// ── Los datos inventados ─────────────────────────────────────────────────────
const today = localDate(new Date());
const at = (date: string, hour: number) => `${date}T${String(hour).padStart(2, '0')}:00:00.000Z`;
const weekday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();
let ids = 0;
const id = (prefix: string) => `${prefix}-${++ids}`;

const DAYS: Record<'push' | 'pull' | 'legs', [string, number, number][]> = {
  push: [['bench_press', 8, 70], ['overhead_press', 8, 40], ['incline_dumbbell_press', 10, 24]],
  pull: [['pull_up', 8, 0], ['barbell_row', 8, 60], ['dumbbell_curl', 12, 12]],
  legs: [['back_squat', 6, 90], ['romanian_deadlift', 8, 80], ['leg_curl', 12, 40]],
};

function gymSession(date: string, focus: keyof typeof DAYS): Row {
  return {
    id: id('gym'),
    parse_id: null,
    performed_at: at(date, 18),
    duration_min: 55,
    session_rpe: 7,
    source: 'manual',
    gym_exercises: DAYS[focus].map(([exercise_id, reps, weight], position) => ({
      position,
      exercise_id,
      superset_group: null,
      gym_sets: [0, 1, 2].map((p) => ({ position: p, reps, weight, unit: 'kg', per_side: false, duration_s: null, to_failure: false, rpe: null, rir: null, set_type: 'working' })),
    })),
  };
}

/** Lo que se anotó en cada clase: para ver «Tus rolas» con algo. */
const ROLLS = [
  'Con kimono.\nRolas: 5.\nFinalicé con: triángulo.\nMe finalizaron con: mataleón.',
  'Se trabajó: escapes, espalda.\nSin kimono.\nRolas: 4.\nMe finalizaron con: mataleón, heel hook.',
  'Se trabajó: guardia cerrada.\nCon kimono.\nRolas: 6.\nFinalicé con: triángulo, armbar.',
];

function seed(): Record<string, Row[]> {
  const gym: Row[] = [];
  const bjj: Row[] = [];
  const focus = ['push', 'pull', 'legs'] as const;
  let k = 0;
  for (let back = mundo.__DIAS ?? 21; back >= 1; back--) {
    const date = addDays(today, -back);
    const day = weekday(date);
    // __SOLO: quien solo hace una de las dos.
    if ((day === 1 || day === 3 || day === 5) && mundo.__SOLO !== 'bjj') gym.push(gymSession(date, focus[k++ % 3]!));
    if ((day === 2 || day === 4) && mundo.__SOLO !== 'gym') bjj.push({ id: id('bjj'), performed_at: at(date, 20), kind: 'mixed', duration_min: 75, rpe: 7, note: ROLLS[bjj.length % ROLLS.length] });
  }
  // El día de los fallos que viste en el teléfono (martes 15 de diciembre, tools/prueba/recorrido.sh): un jiu jitsu marcado
  // a mano que ya pasó (antes tapaba el de hoy y Hoy proponía gym) y la espalda anotada una sola vez hace 8 días (antes
  // decía «Llevas 9 días»; ahora pregunta si sigue).
  const fallos = today === ESCENA_FALLOS;
  const torneo = mundo.__TORNEO ?? (today === ESCENA_TORNEO ? 21 : null);
  return {
    gym_sessions: gym.reverse(),
    bjj_sessions: bjj.reverse(),
    parses: [],
    profiles: [{ user_id: USER_ID, next_bjj_on: fallos ? addDays(today, -5) : null, next_bjj_kind: fallos ? 'sparring' : null, tournament_on: torneo === null ? null : addDays(today, torneo) }],
    checkins: [],
    // __DOLOR: lo que te duele desde ayer.
    pains: fallos
      ? [{ id: id('pain'), user_id: USER_ID, joint: 'lower_back', level: 2, started_on: addDays(today, -8), ended_on: null }]
      : (mundo.__DOLOR ?? []).map((joint) => ({ id: id('pain'), user_id: USER_ID, joint, level: 2, started_on: addDays(today, -1), ended_on: null })),
    user_exercises: [],
    user_routines: [],
    recordings: [],
    // Cuatro semanas de báscula inventadas (de 79.6 a 78.5, con el ruido de cada día) y algo de comida: así Atleta
    // y Comida se ven con datos.
    athlete_days: Array.from({ length: 28 }, (_, i) => ({
      user_id: USER_ID,
      day: addDays(today, i - 28),
      body: i % 4 === 3 ? {} : { weight_kg: Math.round((79.6 - i * 0.04 + [0.3, -0.2, 0.1, 0.4, -0.3, 0][i % 6]!) * 10) / 10, ...(i === 0 ? { waist_cm: 86, neck_cm: 38 } : {}) },
      food: i >= 14 ? { portions: { proteina: 9, cereales: 9, verduras: 4, frutas: 2, leguminosas: 1, lacteos: 1, grasas: 5 }, water_glasses: 8 } : {},
      updated_at: `${addDays(today, i - 28)}T08:00:00.000Z`,
    })),
  };
}

const USER_ID = '00000000-0000-4000-8000-000000000001';
/** El día en que el recorrido revisa los fallos del 5 de diciembre (un martes, día de jiu jitsu). */
const ESCENA_FALLOS = '2026-12-15';
/** El día en que estás en campamento (un miércoles): torneo a tres semanas y un peso al que llegar. En el robot, `__TORNEO` (en cuántos días). */
const ESCENA_TORNEO = '2026-12-16';
const enCampamento = mundo.__TORNEO !== undefined || today === ESCENA_TORNEO;
const tables = seed();
// Para que el robot cuente qué llegó a la nube.
mundo.__TABLAS = tables;

let user = {
  id: USER_ID,
  aud: 'authenticated',
  role: 'authenticated',
  email: 'prueba@ejemplo.com',
  app_metadata: {},
  created_at: at(addDays(today, -60), 12),
  user_metadata: {
    health_consent_at: at(addDays(today, -60), 12),
    // __PERMISO: aceptó una versión anterior del permiso.
    health_consent_version: mundo.__PERMISO ?? CONSENT_VERSION,
    // Con la política anterior: así se ve que la app avisa el cambio (tools/prueba/recorrido.sh).
    prefs: {
      // De antes: con la hora de ahora, al recargar la «nube» siempre era más nueva y borraba lo que acababas de elegir.
      // En campamento sí gana: el peso al que quieres llegar lo trae la nube, aunque en el teléfono ya hayas tocado algo.
      at: Date.parse(at(addDays(today, enCampamento ? 0 : -60), 1)),
      prefs: { onboarded: true, welcome: 2, belt: mundo.__CINTA ?? 'blue', policy: enCampamento ? POLICY_VERSION : POLICY_VERSION - 1, guardianAt: mundo.__TUTOR ?? null, athlete: { height_cm: enCampamento ? 175 : null, born_year: mundo.__NACIO === undefined ? 1995 : mundo.__NACIO, sex: null, division: enCampamento ? 'custom' : null, custom_limit_kg: enCampamento ? 77.5 : null, custom_ruleset: null, weight_goal: 'keep' }, mode: 'sheet', gymDays: [1, 3, 5], bjj: { days: [2, 4], kind: 'mixed' } },
    },
  } as Row,
};
mundo.__CUENTA = () => user;
const session = () => ({ access_token: 'doble', refresh_token: 'doble', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user });

// ── Consultas ────────────────────────────────────────────────────────────────
type Filter = (r: Row) => boolean;

/** Lo que la app encadena: `from(t).select().eq().order().limit()` y después `await`. */
class Query implements PromiseLike<Result> {
  private filters: Filter[] = [];
  private sort: { column: string; ascending: boolean } | null = null;
  private max: number | null = null;
  private first = 0;
  private one: 'single' | 'maybe' | null = null;
  private action: { kind: 'select' } | { kind: 'insert' | 'upsert'; rows: Row[]; onConflict?: string; ignore?: boolean } | { kind: 'update'; patch: Row } | { kind: 'delete' } = { kind: 'select' };

  constructor(private table: string) {}

  /** Después de un `update`, `select` pide las filas que cambiaron. */
  private back = false;

  select() {
    this.back = this.action.kind === 'update';
    return this;
  }
  insert(rows: Row | Row[]) {
    this.action = { kind: 'insert', rows: Array.isArray(rows) ? rows : [rows] };
    return this;
  }
  upsert(rows: Row | Row[], opts?: { onConflict?: string; ignoreDuplicates?: boolean }) {
    this.action = { kind: 'upsert', rows: Array.isArray(rows) ? rows : [rows], onConflict: opts?.onConflict, ignore: opts?.ignoreDuplicates };
    return this;
  }
  update(patch: Row) {
    this.action = { kind: 'update', patch };
    return this;
  }
  delete() {
    this.action = { kind: 'delete' };
    return this;
  }
  eq(column: string, value: unknown) {
    this.filters.push((r) => r[column] === value);
    return this;
  }
  neq(column: string, value: unknown) {
    this.filters.push((r) => r[column] !== value);
    return this;
  }
  gte(column: string, value: string | number) {
    this.filters.push((r) => (r[column] as string | number) >= value);
    return this;
  }
  lte(column: string, value: string | number) {
    this.filters.push((r) => (r[column] as string | number) <= value);
    return this;
  }
  is(column: string, value: null) {
    this.filters.push((r) => (r[column] ?? null) === value);
    return this;
  }
  in(column: string, values: unknown[]) {
    this.filters.push((r) => values.includes(r[column]));
    return this;
  }
  order(column: string, opts?: { ascending?: boolean }) {
    this.sort = { column, ascending: opts?.ascending ?? true };
    return this;
  }
  range(from: number, to: number) {
    this.first = from;
    this.max = to - from + 1;
    return this;
  }
  limit(n: number) {
    this.max = n;
    return this;
  }
  abortSignal() {
    return this;
  }
  single() {
    this.one = 'single';
    return this;
  }
  maybeSingle() {
    this.one = 'maybe';
    return this;
  }

  private run(): Result {
    const rows = (tables[this.table] ??= []);
    const match = (r: Row) => this.filters.every((f) => f(r));
    const a = this.action;
    if (a.kind === 'insert' || a.kind === 'upsert') {
      const keys = a.onConflict?.split(',') ?? ['id'];
      for (const row of a.rows) {
        const found = a.kind === 'upsert' ? rows.findIndex((r) => keys.every((k) => r[k] === row[k])) : -1;
        if (found >= 0 && a.kind === 'upsert' && a.ignore) continue;
        if (found >= 0) rows[found] = { ...rows[found], ...row };
        else rows.push({ id: id(this.table), ...row });
      }
      return { data: null, error: null };
    }
    if (a.kind === 'update') {
      const changed = rows.filter(match);
      for (const r of changed) Object.assign(r, a.patch);
      return { data: this.back ? changed.map((r) => ({ ...r })) : null, error: null };
    }
    if (a.kind === 'delete') {
      tables[this.table] = rows.filter((r) => !match(r));
      return { data: null, error: null };
    }
    let out = rows.filter(match);
    if (this.sort) {
      const { column, ascending } = this.sort;
      out = [...out].sort((x, y) => (String(x[column]) < String(y[column]) ? -1 : String(x[column]) > String(y[column]) ? 1 : 0) * (ascending ? 1 : -1));
    }
    if (this.max !== null) out = out.slice(this.first, this.first + this.max);
    // Una copia: la app no debe poder cambiar lo guardado sin pasar por aquí.
    const copy = JSON.parse(JSON.stringify(out)) as Row[];
    if (this.one) return copy.length || this.one === 'maybe' ? { data: copy[0] ?? null, error: null } : { data: null, error: { message: 'Sin filas', code: 'PGRST116' } };
    return { data: copy, error: null, count: copy.length };
  }

  then<A = Result, B = never>(ok?: ((v: Result) => A | PromiseLike<A>) | null, fail?: ((e: unknown) => B | PromiseLike<B>) | null): PromiseLike<A | B> {
    // Un respiro, como la red: así se ven los estados de carga y el orden de las cosas es el de verdad.
    return new Promise<Result>((resolve) => setTimeout(() => resolve(mundo.__SIN_RED ? SIN_RED : this.run()), red())).then(ok, fail);
  }
}

/** La sesión de gym que guarda `save_gym_session`, como la deja la base. */
function savedSession(p: { p_id: string; p_log: { exercises: Row[]; intensity?: string; session_rpe?: number | null; duration_min?: number | null }; p_performed_at: string; p_source: string }): Row {
  return {
    id: p.p_id,
    parse_id: null,
    performed_at: p.p_performed_at,
    duration_min: p.p_log.duration_min ?? null,
    session_rpe: p.p_log.session_rpe ?? null,
    source: p.p_source,
    intensity: p.p_log.intensity ?? null,
    gym_exercises: p.p_log.exercises.map((e, position) => ({
      position,
      exercise_id: e.exercise_id,
      superset_group: e.superset_group ?? null,
      gym_sets: ((e.sets as Row[]) ?? []).map((s, k) => ({ position: k, per_side: false, to_failure: false, ...s })),
    })),
  };
}

// ── Auth ─────────────────────────────────────────────────────────────────────
type Listener = (event: string, s: ReturnType<typeof session> | null) => void;
const listeners = new Set<Listener>();
let signedIn = true;
const ok = <T,>(data: T) => Promise.resolve({ data, error: null });
/** La cuenta que se acaba de crear en la pantalla «Crear cuenta», mientras no entres con ella. */
let nueva: typeof user | null = null;
const NEW_ID = '00000000-0000-4000-8000-000000000002';

async function runRpc(name: string, args: Row): Promise<Result> {
  await new Promise((r) => setTimeout(r, red()));
  if (mundo.__SIN_RED) return SIN_RED;
  if (name === 'save_gym_session') {
    const row = savedSession(args as Parameters<typeof savedSession>[0]);
    const rows = (tables.gym_sessions ??= []);
    const found = rows.findIndex((r) => r.id === row.id);
    if (found >= 0) rows[found] = row;
    else rows.unshift(row);
  }
  if (name === 'confirm_parse') for (const p of tables.parses ?? []) if (p.id === args.p_parse_id) p.status = 'confirmed';
  return { data: null, error: null };
}

/** Como supabase-js sin red. */
const noAnswer = () => Object.assign(new Error('Network request failed'), { name: 'AuthRetryableFetchError', status: 0 });

export const storedSession = () => (signedIn ? session() : null);
export const forgetStoredSession = () => {
  signedIn = false;
};

export const supabase = {
  auth: {
    // __VENCIDA: pasó más de una hora y no hay red para renovar el pase.
    getSession: async () => (mundo.__VENCIDA ? { data: { session: null }, error: noAnswer() } : ok({ session: signedIn ? session() : null })),
    getUser: () => ok({ user: signedIn ? user : null }),
    onAuthStateChange(fn: Listener) {
      listeners.add(fn);
      return { data: { subscription: { unsubscribe: () => listeners.delete(fn) } } };
    },
    async updateUser(attrs: { data?: Row }) {
      await new Promise((r) => setTimeout(r, red()));
      if (mundo.__SIN_RED) return { data: { user: null }, error: noAnswer() };
      user = { ...user, user_metadata: { ...user.user_metadata, ...(attrs.data ?? {}) } };
      // Como Supabase: el aviso llega después, nunca dentro de la llamada.
      setTimeout(() => listeners.forEach((fn) => fn('USER_UPDATED', session())), 0);
      return { data: { user }, error: null };
    },
    async signOut() {
      signedIn = false;
      setTimeout(() => listeners.forEach((fn) => fn('SIGNED_OUT', null)), 0);
      return { error: null };
    },
    async signInWithPassword(who?: { email?: string }) {
      if (nueva && who?.email === nueva.email) {
        user = nueva;
        nueva = null;
        // Una cuenta nueva no trae historia: solo la fila de perfil que la base crea al registrarte.
        for (const name of Object.keys(tables)) tables[name] = [];
        tables.profiles = [{ user_id: user.id, next_bjj_on: null, next_bjj_kind: null, tournament_on: null }];
      }
      signedIn = true;
      setTimeout(() => listeners.forEach((fn) => fn('SIGNED_IN', session())), 0);
      return { data: { session: session(), user }, error: null };
    },
    // La cuenta nace como la de verdad, con lo que manda «Crear cuenta» (el permiso y tu año). El correo se da por
    // confirmado: con él ya se puede entrar. Así el recorrido ve la primera entrada de alguien nuevo.
    signUp({ email, options }: { email: string; options?: { data?: Row } }) {
      nueva = { ...user, id: NEW_ID, email, created_at: new Date().toISOString(), user_metadata: { ...(options?.data ?? {}) } };
      return ok({ session: null, user: null });
    },
    exchangeCodeForSession: () => ok({ session: session(), user }),
    resend: () => ok({}),
    resetPasswordForEmail: () => ok({}),
    startAutoRefresh: () => {},
    stopAutoRefresh: () => {},
  },
  from: (table: string) => new Query(table),
  /** Como la de verdad: se puede cortar con `abortSignal` antes de esperarla. */
  rpc(name: string, args: Row) {
    const call = runRpc(name, args);
    return Object.assign(call, { abortSignal: () => call });
  },
  storage: {
    from: () => ({
      upload: () => ok({ path: 'doble' }),
      remove: () => ok([]),
      createSignedUrl: () => ok({ signedUrl: 'https://ejemplo.com/audio.m4a' }),
    }),
  },
  functions: {
    // El entrenador sin red responde con las reglas (lectura sin IA): aquí, como si la nube no contestara.
    invoke: (name: string) => {
      ((globalThis as { __LLAMADAS?: string[] }).__LLAMADAS ??= []).push(name);
      return Promise.resolve({ data: null, error: { message: 'Sin nube en la prueba.' } });
    },
  },
};

/** Como en src/lib/supabase.ts. */
export function timeoutSignal(ms = 12_000): AbortSignal {
  const c = new AbortController();
  setTimeout(() => c.abort(), ms);
  return c.signal;
}

export async function errorMessage(e: unknown): Promise<string> {
  return plainError(e);
}
