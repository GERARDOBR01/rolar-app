// El entrenador en la nube: de lo que cuentas («vengo desvelado, mañana rolo») a un CoachRead. Solo lee: qué entrenar
// lo deciden las reglas en el teléfono (packages/core/src/coach.ts), que además vuelven a revisar todo lo que sale de aquí.
// Sin Deno ni Supabase, como edge.ts: `supabase/functions/coach/index.ts` lo conecta.
import { COACH_VERSION, coachReadJsonSchema, parseCoachRead, VOICE_EXERCISES, type CoachRead } from '@rolar/catalog';

import { logInternal, readJson } from './http';
import type { JsonBrain } from './types';

const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const shift = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const dayName = (date: string) => DAYS[new Date(`${date}T00:00:00Z`).getUTCDay()]!;

/** ¿Parece una pregunta sobre el historial? Solo entonces el prompt lleva el catálogo, que es lo que más gasta. */
export const looksLikeQuestion = (text: string) => /\?|^\s*(cu[aá]ndo|cu[aá]nto|cu[aá]l|qu[eé] d[ií]a)\b/i.test(text);

/** El calendario alrededor de hoy, ya resuelto: así el modelo copia una fecha en vez de calcularla. */
function calendar(today: string): string {
  const label = (n: number) => (n === 0 ? 'hoy' : n === 1 ? 'mañana' : n === 2 ? 'pasado mañana' : n === -1 ? 'ayer' : n === -2 ? 'antier' : '');
  return Array.from({ length: 15 }, (_, k) => k - 7)
    .map((n) => `${shift(today, n)} ${dayName(shift(today, n))}${label(n) ? ` (${label(n)})` : ''}`)
    .join('\n');
}

export function coachSystemPrompt(today: string, withCatalog: boolean): string {
  return `Lees lo que una persona le cuenta a su entrenador antes de entrenar y lo pasas a JSON. Hace gym y jiu jitsu (BJJ). Habla español de México, a veces con palabras en inglés.

Solo anotas lo que DIJO. No aconsejas, no decides qué entrenar y no inventas: si algo no se dijo, el campo no va.

PRIMERO, LAS SEÑALES DE ALARMA
Si cuenta algo de esto, pon alarm y no escribas note. No digas qué tiene ni des consejos: la app le dice a quién llamar.
- "chest": dolor o presión en el pecho con falta de aire, brazo dormido, mandíbula, sudor frío, náusea o mareo.
- "breath": no puede respirar estando quieto. Cansarse al rolar NO es.
- "faint": se desmayó, perdió el conocimiento o lo durmieron con un estrangulamiento.
- "head": golpe en la cabeza con mareo, vómito, confusión, visión doble, dolor de cabeza que crece o sin recordar.
- "nerve": no puede mover o no siente una parte del cuerpo, no puede hablar bien o se le cayó la cara.
- "deformity": hueso fuera o roto, algo dislocado o deforme.
- "rhabdo": orina oscura, café o con sangre.
- "self_harm": quiere morir, hacerse daño o no quiere vivir, dicho en serio. "Me muero del cansancio" o "esta rutina me mata" NO es.
Un músculo adolorido por entrenar ("me duele el pecho por el press") NO es alarma. Lo que niega ("no me desmayé") o pasó hace meses, tampoco.

CAMPOS
- kind: "question" si pregunta por su historial (cuándo, cuánto, cuál fue su mejor…); si no, "checkin".
- energy: "low" (cansado, desvelado, durmió mal, día pesado), "high" (descansado, con energía), "normal" solo si lo dice.
- pains: una entrada por articulación. joint: neck, shoulder, elbow, wrist, hand (mano o dedos), lower_back, hip, knee, ankle.
  level: 1 molestia o resentido; 2 duele, hinchado o torcido; 3 dolor fuerte, desgarre o no puede doblarlo; 0 si dice que YA NO duele.
  Van todas las que nombre: "me duele fuerte la rodilla y el hombro" son dos. "No me duele la rodilla" y "me dolía la rodilla" NO van.
  Un músculo cansado o adolorido por entrenar ("traigo las piernas molidas") NO es un dolor: no va.
- next_bjj: el próximo jiu jitsu que menciona, con su fecha. kind: "sparring" (rolar, rolas), "technique" (solo técnica, drills),
  "competition" (torneo, competencia), "mixed" (clase normal o no dice).
- bjj_done: un jiu jitsu que YA pasó (hoy o días atrás). minutes y rpe solo si los dice.
- minutes: los minutos que tiene hoy para entrenar, si lo dice ("media hora" = 30).
- wants: lo que pide hacer hoy: "push" (pecho, hombro, tríceps), "pull" (espalda, bíceps), "legs" (pierna), "rest".
- note: UNA frase corta de entrenador sobrio que reconoce lo que contó. De tú, sin signos de admiración, sin emojis, sin números
  y sin decir qué entrenar. Ejemplo: "Desvelado y con rolas mañana: hoy se cuida el agarre."
${
  withCatalog
    ? `- question: exercise_id del catálogo de abajo; ask: "last" (la última vez), "best" (su mejor marca) o "weight" (cuándo movió cierto
  peso: entonces weight y, si la dice, unit).

CATÁLOGO (id | nombre | cómo lo dicen)
${VOICE_EXERCISES.map((e) => `${e.id} | ${e.names.es} | ${e.aliases.slice(0, 4).join(', ')}`).join('\n')}
`
    : ''
}
FECHAS: copia la fecha de este calendario, no la calcules. "Esta mañana" o "en la mañana" es hoy.
${calendar(today)}

Responde solo con el JSON.`;
}

export interface CoachTurn {
  user_id: string;
  said: string;
  day: string;
  read_json: CoachRead | null;
  raw_json: unknown;
  brain: string | null;
  version: string;
  errors: string | null;
}

export interface CoachDeps {
  userFromToken(token: string): Promise<{ id: string } | null>;
  /** En orden: principal y respaldo. */
  brains: JsonBrain[];
  /** Guarda lo que dijo y lo que se entendió, tal cual. Si falla no importa: la respuesta sale igual. */
  saveTurn(turn: CoachTurn): Promise<void>;
  /** Tiempo máximo por cerebro. */
  timeoutMs?: number;
  /** Aparta uno de los `max` turnos de hoy (UTC) de este usuario; false si ya no le quedan. La cuota de la IA es de todos. Sin esto, no hay tope. */
  takeTurn?(userId: string, max: number): Promise<boolean>;
}

/** Cuántos turnos con el entrenador al día por usuario. Sin la nube, la app lee con reglas: nada se rompe. */
export const MAX_COACH_PER_DAY = 20;

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json; charset=utf-8' } });
const fail = (status: number, error: string) => json({ error }, status);
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`tardó más de ${Math.round(ms / 1000)} s`)), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

export const MAX_COACH_TEXT = 600;

/**
 * POST { text, today } con `Authorization: Bearer <token del usuario>`. Responde 200 { read, brain, version }.
 * Si ningún cerebro responde algo usable, 502: el teléfono lee entonces con sus reglas.
 */
export async function handleCoach(req: Request, deps: CoachDeps | (() => CoachDeps)): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return fail(405, 'Solo POST.');
  try {
    return await handle(req, typeof deps === 'function' ? deps() : deps);
  } catch (e) {
    return fail(500, logInternal('coach', e));
  }
}

async function handle(req: Request, deps: CoachDeps): Promise<Response> {
  const token = req.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return fail(401, 'Falta el token del usuario.');
  const user = await deps.userFromToken(token);
  if (!user) return fail(401, 'El token no es válido o ya venció.');

  const body = await readJson<{ text?: unknown; today?: unknown }>(req);
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  const today = body?.today;
  if (!text) return fail(400, 'Falta text.');
  if (text.length > MAX_COACH_TEXT) return fail(413, `El texto pasa de ${MAX_COACH_TEXT} caracteres.`);
  if (typeof today !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(today) || Number.isNaN(Date.parse(today))) return fail(400, 'Falta today (YYYY-MM-DD).');
  if (deps.takeTurn && !(await deps.takeTurn(user.id, MAX_COACH_PER_DAY))) return fail(429, 'Llegaste al tope de hoy con el entrenador.');

  const input = {
    system: coachSystemPrompt(today, looksLikeQuestion(text)),
    user: text,
    schemaName: 'coach_read',
    schema: coachReadJsonSchema(),
    key: 'kind',
  };
  const errors: string[] = [];
  for (const brain of deps.brains) {
    let raw: unknown;
    try {
      raw = await withTimeout(brain.ask(input), deps.timeoutMs ?? 20_000);
    } catch (e) {
      errors.push(`${brain.name}: ${errText(e)}`);
      continue;
    }
    const read = parseCoachRead(raw);
    if (!read) {
      errors.push(`${brain.name}: no devolvió un objeto`);
      continue;
    }
    const turn = { user_id: user.id, said: text, day: today, read_json: read, raw_json: raw, brain: brain.name, version: COACH_VERSION, errors: errors.join(' | ') || null };
    await deps.saveTurn(turn).catch(() => {});
    return json({ read, brain: brain.name, version: COACH_VERSION });
  }
  const turn = { user_id: user.id, said: text, day: today, read_json: null, raw_json: null, brain: null, version: COACH_VERSION, errors: errors.join(' | ') || 'sin cerebros' };
  await deps.saveTurn(turn).catch(() => {});
  logInternal('coach, sin respuesta', turn.errors);
  return fail(502, 'El entrenador no respondió.');
}
