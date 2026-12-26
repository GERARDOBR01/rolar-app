// El entrenador: le cuentas cómo llegas con tus palabras y ajusta el día. Las reglas siguen decidiendo
// (docs/decisions/0010 y 0012): la IA solo lee lo que dijiste (un CoachRead) y aquí se convierte en contexto para
// `recommend`. Nunca propone un entreno por su cuenta ni escribe números: lo que no cabe en el CoachRead no existe.
//
// Sin señal o sin cuota, `readByRules` lee lo más común con palabras clave: sirve menos, pero sirve.
import type { CoachRead, GymSet, Joint } from '@rolar/catalog';
import { Joint as JointEnum } from '@rolar/catalog';

import { BJJ_KIND_NAME, dateOf, type Activity, type BjjKind, type GymActivity } from './activity';
import { FOCUS, JOINT, sessionFocus } from './body';
import { exerciseName, summarizeSets } from './confirm';
import { addDays, capitalize, daysBetween, futureDay, relativeDay } from './dates';
import { bjjDefaults } from './fatigue';
import { PAIN_LEVEL_NAME, type Pain, type PainLevel } from './health';
import { withMisses, type Miss } from './misses';
import { exerciseHistory, markOf, recordsOf } from './records';
import { sizeForMinutes } from './profile';
import { recommend, type DayContext, type DayOption, type Energy } from './recommend';
import { nextInPlan, shortCut, withPlan, type Template } from './templates';
import { setKg } from './weight';

/** Lo que hay que guardar después de escuchar. La app lo manda por el buzón. */
export type CoachOp =
  | { kind: 'checkin'; day: string; energy: Energy }
  | { kind: 'pain'; joint: Joint; level: 0 | PainLevel }
  | { kind: 'next_bjj'; date: string; bjj: BjjKind }
  | { kind: 'bjj_done'; at: string; bjj: BjjKind; minutes: number; rpe: number };

export interface CoachPlan {
  /** Lo que entendió, una línea por cosa, para que lo veas antes de aplicarlo. Vacío si no sacó nada en claro. */
  understood: string[];
  ops: CoachOp[];
  /** El día con lo que contaste ya aplicado. */
  ctx: DayContext;
  /** Las opciones de las reglas; la primera es la recomendación (o lo que pediste, si las reglas lo permiten). */
  options: DayOption[];
  /** Cuántos ejercicios caben en el tiempo que tienes. Null: los de siempre. */
  size: number | null;
  /** Una línea del entrenador, ya limpia. Null si no dijo nada que valga. */
  note: string | null;
  /** La respuesta, si era una pregunta sobre tu historial. */
  answer: string | null;
}

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const weekdayOf = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

/** Minúsculas y sin acentos, para comparar. */
export const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

const ENERGY_LINE: Record<Energy, string> = {
  low: 'Llegas con poca energía.',
  normal: 'Llegas normal.',
  high: 'Llegas con energía.',
};

/** La línea del modelo, en el tono de Rolar: sin signos de admiración ni emojis, dos frases como máximo. */
export function cleanNote(note: string | undefined): string | null {
  if (!note) return null;
  const text = note
    .replace(/[¡!]/g, '')
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  const sentences = text.match(/[^.?]+[.?]?/g)?.slice(0, 2).join('').trim() ?? '';
  // Un número en la nota sería un dato que nadie verificó: los números salen de las reglas.
  if (sentences.length < 8 || /\d/.test(sentences)) return null;
  return sentences.length > 160 ? null : sentences;
}

/**
 * Cuántos ejercicios caben en lo que dijiste: con prisa, unos 9 minutos por ejercicio y mínimo 3; con tiempo, como en
 * tu tiempo de siempre (`sizeForMinutes`). Null si no dijiste el tiempo: entonces vale el de Tú.
 */
export function sizeFor(minutes: number | undefined): number | null {
  if (minutes === undefined) return null;
  if (minutes >= 50) return sizeForMinutes(minutes) ?? null;
  return Math.max(3, Math.min(4, Math.floor(minutes / 9)));
}

/**
 * El día con el tiempo que tienes hoy (`DayOption.size`), para Hoy y para el entrenador. Con menos de 50 minutos va en
 * corto y lo dice, también una rutina tuya; con más, la tuya va entera, que su largo lo decides tú.
 */
export function withTime(options: DayOption[], minutes: number | null | undefined, routine: Template | null = null): DayOption[] {
  const size = sizeFor(minutes ?? undefined);
  if (!size) return options;
  const quick = minutes! < 50;
  const cuts = quick && !!routine && shortCut(routine.exercises, size).length < routine.exercises.length;
  return options.map((o) => {
    if (!o.focus || (o.template ? !cuts : false)) return o;
    return { ...o, size, ...(quick ? { reasons: [`Va en corto, para ${minutes} minutos.`, ...o.reasons].slice(0, 2) } : {}) };
  });
}

/** El instante de un jiu jitsu ya hecho: las 8 de la noche de ese día o, si eso aún no llega, hace una hora. */
function doneAt(date: string, now: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(Math.min(new Date(y, m - 1, d, 20).getTime(), now - 3_600_000)).toISOString();
}

/**
 * De lo que se entendió al plan del día. Todo pasa por guardas: fechas fuera de rango, dolores que no existen o un
 * jiu jitsu ya anotado se ignoran en vez de guardarse.
 */
export function coachPlan(base: DayContext, read: CoachRead, mine: { templates?: Template[]; misses?: Miss[] } = {}): CoachPlan {
  const { today, now } = base;
  const understood: string[] = [];
  const ops: CoachOp[] = [];
  let ctx: DayContext = { ...base };

  if (read.energy) {
    ctx = { ...ctx, energy: read.energy };
    ops.push({ kind: 'checkin', day: today, energy: read.energy });
    understood.push(ENERGY_LINE[read.energy]);
  }

  const seen = new Set<Joint>();
  for (const p of read.pains ?? []) {
    if (seen.has(p.joint)) continue;
    seen.add(p.joint);
    const open = ctx.pains.find((x) => x.joint === p.joint);
    const name = capitalize(JOINT[p.joint].name);
    if (p.level === 0) {
      if (!open) continue;
      ctx = { ...ctx, pains: ctx.pains.filter((x) => x.joint !== p.joint) };
      ops.push({ kind: 'pain', joint: p.joint, level: 0 });
      understood.push(`${name}: ya no duele.`);
    } else {
      const level = p.level as PainLevel;
      if (open?.level === level) continue;
      const next: Pain = { joint: p.joint, level, since: open?.since ?? today };
      ctx = { ...ctx, pains: [...ctx.pains.filter((x) => x.joint !== p.joint), next] };
      ops.push({ kind: 'pain', joint: p.joint, level });
      understood.push(`${name}: ${PAIN_LEVEL_NAME[level].toLowerCase()}.`);
    }
  }

  const done = read.bjj_done;
  if (done) {
    const ago = daysBetween(done.date, today);
    const already = ctx.activities.some((a) => a.type === 'bjj' && dateOf(a) === done.date);
    if (ago >= 0 && ago <= 7 && !already) {
      const d = bjjDefaults(done.kind);
      const a: Activity = { type: 'bjj', at: doneAt(done.date, now), kind: done.kind, minutes: done.minutes ?? d.minutes, rpe: done.rpe ?? d.rpe };
      ctx = { ...ctx, activities: [...ctx.activities, a] };
      ops.push({ kind: 'bjj_done', at: a.at, bjj: done.kind, minutes: a.minutes!, rpe: a.rpe! });
      understood.push(`Jiu jitsu ${relativeDay(done.date, today)}, ${BJJ_KIND_NAME[done.kind]}: se anota.`);
    }
  }

  const next = read.next_bjj;
  if (next) {
    const until = daysBetween(today, next.date);
    const same = ctx.nextBjj?.date === next.date && ctx.nextBjj.kind === next.kind;
    if (until >= 0 && until <= 14 && !same) {
      ctx = { ...ctx, nextBjj: { date: next.date, kind: next.kind } };
      ops.push({ kind: 'next_bjj', date: next.date, bjj: next.kind });
      understood.push(`Jiu jitsu ${futureDay(next.date, today)}, ${BJJ_KIND_NAME[next.kind]}.`);
    }
  }

  const size = sizeFor(read.minutes);
  if (read.minutes !== undefined) understood.push(`Tienes ${read.minutes} minutos${read.minutes < 50 ? ': sesión corta' : ''}.`);

  // Lo mismo que Hoy: tu rutina en el lugar del gym y lo que dijiste con «No me tocaba». Si pides otro día, no se te impone; y con
  // poco tiempo va en corto (`routineFromTemplate`).
  const routine = nextInPlan(mine.templates ?? [], ctx.pains);
  const routineFocus = routine && (routine.focus ?? sessionFocus(routine.exercises));
  const other = read.wants && read.wants !== 'rest' && read.wants !== routineFocus;
  let options = withMisses(withPlan(recommend(ctx), other ? null : routine, ctx.pains), mine.misses ?? [], today);
  options = withTime(options, read.minutes, routine);
  if (read.wants) {
    const wanted = options.find((o) => (read.wants === 'rest' ? o.kind === 'rest' : o.focus === read.wants && !o.whole));
    if (wanted) {
      options = [wanted, ...options.filter((o) => o !== wanted)];
      understood.push(read.wants === 'rest' ? 'Quieres descansar.' : `Quieres ${FOCUS[read.wants].short}.`);
    }
  }

  const gym = base.activities.filter((a): a is GymActivity => a.type === 'gym');
  const answer = read.kind === 'question' ? (read.question ? answerQuestion(read.question, gym, today) : null) : null;
  return { understood, ops, ctx, options, size, note: cleanNote(read.note), answer };
}

const LB_TO_KG = 0.45359237;
const num = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10));

/** La respuesta a una pregunta sobre tu historial. Los números salen de tus sesiones, nunca del modelo. */
export function answerQuestion(q: NonNullable<CoachRead['question']>, gym: GymActivity[], today: string): string {
  const name = exerciseName(q.exercise_id).toLowerCase();
  const history = exerciseHistory(gym, q.exercise_id);
  if (!history.length) return `Todavía no has anotado ${name}.`;
  const last = history[0]!;
  if (q.ask === 'last') return `${capitalize(name)}, ${relativeDay(last.date, today)}: ${summarizeSets(last.sets, q.exercise_id)}.`;
  const r = recordsOf(history);
  if (q.ask === 'weight' && q.weight !== undefined) {
    const unit = q.unit ?? r.heaviest?.unit ?? 'kg';
    // En la cuenta del ejercicio: «100 en sentadilla» también lo es «40 por lado».
    const target = (unit === 'lb' ? q.weight * LB_TO_KG : q.weight) - 0.01;
    const heavy = (s: GymSet) => s.weight !== undefined && setKg(s, q.exercise_id) >= target;
    const hit = history.find((h) => h.sets.some(heavy));
    if (!hit) return `Todavía no llegas a ${num(q.weight)} ${unit} en ${name}.${r.heaviest ? ` Lo más: ${markOf(r)}.` : ''}`;
    const sets = hit.sets.filter(heavy);
    return `La última vez con ${num(q.weight)} ${unit} o más en ${name} fue ${relativeDay(hit.date, today)}: ${summarizeSets(sets, q.exercise_id)}.`;
  }
  const mark = markOf(r);
  if (!mark) return `${capitalize(name)}: ${r.sessions} ${r.sessions === 1 ? 'vez' : 'veces'}, sin marca todavía.`;
  return `Tu mejor marca en ${name}: ${mark}.${r.best1rm !== null ? ` 1RM estimado, ${num(r.best1rm)} kg.` : ''}`;
}

// ---- Leer sin IA ----

const JOINT_WORDS: Record<Joint, RegExp> = {
  neck: /\bcuello\b/,
  shoulder: /\bhombros?\b/,
  elbow: /\bcodos?\b/,
  wrist: /\bmunecas?\b/,
  hand: /\b(manos?|dedos?)\b/,
  lower_back: /\b(espalda baja|lumbar(es)?|cintura)\b/,
  hip: /\bcaderas?\b/,
  knee: /\brodillas?\b/,
  ankle: /\btobillos?\b/,
};

const GONE = /\bya no\b.*\b(duele|molesta)|\bya esta bien\b|\bse me quito\b|\bya quedo\b/;
const STRONG = /\b(fuerte|muchisimo|mucho|no puedo|punzada|trono)\b/;
const HURTS = /\b(duele|dolor|lastim\w*|adolorid\w*)\b/;
const BOTHERS = /\b(molest\w*|resentid\w*|sentid\w*|cargad\w*|rar[oa])\b/;

const LOW = /\b(cansad\w*|agotad\w*|desvelad\w*|molid\w*|muert\w*|reventad\w*|fundid\w*|sin energia|poca energia|sin pila|dormi (muy )?(mal|poco)|no dormi)\b/;
const HIGH = /\b(con (mucha )?energia|descansad\w*|fresc\w*|dormi (muy )?bien|al cien|con todo)\b/;

const BJJ = /\b(jiu ?jitsu|jiujitsu|bjj|rol\w+|competencia|torneo|compit\w+|lucha)\b/;
const PAST = /\b(fui|role|rolamos|rolando|tuve|entrene|competi|hubo|estuvo)\b/;

function bjjKindOf(clause: string): BjjKind {
  if (/\b(competencia|torneo|compit\w+|competi)\b/.test(clause)) return 'competition';
  if (/\brol\w+\b/.test(clause)) return 'sparring';
  if (/\btecnica\b/.test(clause)) return 'technique';
  return 'mixed';
}

/** A qué día se refiere una frase, en días desde hoy. Null si no dice. «Esta mañana» es hoy, no mañana. */
function dayOffset(clause: string, today: string): number | null {
  if (/\bpasado manana\b/.test(clause)) return 2;
  if (/\b(antier|anteayer|antes de ayer)\b/.test(clause)) return -2;
  if (/\b(ayer|anoche)\b/.test(clause)) return -1;
  if (/\b(esta|en la|por la|de la) manana\b/.test(clause)) return 0;
  if (/\bmanana\b/.test(clause)) return 1;
  if (/\b(hoy|ahorita|al rato|en la noche|esta noche|en la tarde)\b/.test(clause)) return 0;
  const k = WEEKDAYS.findIndex((d) => new RegExp(`\\b${d}\\b`).test(clause));
  if (k === -1) return null;
  const ahead = (k - weekdayOf(today) + 7) % 7 || 7;
  // «El lunes rolé» mira hacia atrás; «el lunes rolo», hacia adelante.
  return PAST.test(clause) ? ahead - 7 : ahead;
}

/** Lo más común, leído con palabras clave. No entiende todo: lo que no reconoce, lo deja pasar. */
export function readByRules(text: string, today: string): CoachRead {
  const all = plain(text);
  const read: CoachRead = { kind: /\?|^\s*(cuando|cuanto|cual|que dia)\b/.test(all) ? 'question' : 'checkin' };
  if (read.kind === 'question') return read;
  const clauses = all.split(/[.,;\n]| pero | aunque | y /).map((c) => c.trim()).filter(Boolean);

  if (LOW.test(all)) read.energy = 'low';
  else if (HIGH.test(all)) read.energy = 'high';

  const pains: NonNullable<CoachRead['pains']> = [];
  for (const c of clauses) {
    const level = GONE.test(c) ? 0 : HURTS.test(c) ? (STRONG.test(c) ? 3 : 2) : BOTHERS.test(c) ? 1 : null;
    if (level === null) continue;
    for (const j of JointEnum.options) if (JOINT_WORDS[j].test(c)) pains.push({ joint: j, level });
  }
  if (pains.length) read.pains = pains;

  for (const c of clauses) {
    if (!BJJ.test(c)) continue;
    const off = dayOffset(c, today);
    if (off === null) continue;
    const kind = bjjKindOf(c);
    if (off < 0 || (off === 0 && PAST.test(c))) read.bjj_done ??= { date: addDays(today, off), kind };
    else read.next_bjj ??= { date: addDays(today, off), kind };
  }

  const m = all.match(/\b(\d{2,3}) ?min/);
  if (m) read.minutes = Math.max(10, Math.min(240, Number(m[1])));
  else if (/\bhora y media\b/.test(all)) read.minutes = 90;
  else if (/\bmedia hora\b/.test(all)) read.minutes = 30;
  else if (/\buna hora\b/.test(all)) read.minutes = 60;
  else if (/\b(poco tiempo|prisa|rapido|algo corto)\b/.test(all)) read.minutes = 30;

  for (const c of clauses) {
    if (!/\b(quiero|ganas de|prefiero|me toca|hacer)\b/.test(c) || HURTS.test(c) || BOTHERS.test(c)) continue;
    if (/\b(descans\w+|no entrenar)\b/.test(c)) read.wants = 'rest';
    else if (/\b(pierna|piernas|sentadilla)\b/.test(c)) read.wants = 'legs';
    else if (/\b(pecho|empuje|press|triceps)\b/.test(c)) read.wants = 'push';
    else if (/\b(espalda|jalon|biceps|dominadas)\b/.test(c)) read.wants = 'pull';
    if (read.wants) break;
  }
  return read;
}

/** ¿Se entendió algo? Si no, mejor decirlo que aplicar nada. */
export const isEmptyRead = (r: CoachRead) =>
  !r.energy && !r.pains?.length && !r.next_bjj && !r.bjj_done && r.minutes === undefined && !r.wants && !r.question;

