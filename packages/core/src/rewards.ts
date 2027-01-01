// Recompensas (decisión 0022): la racha de semanas, las insignias y el momento al terminar un entreno.
// (Los recuerdos de tus lugares sí se guardan: keepsakes.ts, decisión 0080.)
// Todo sale de tu historial: no se guarda nada aparte, se calcula cada vez (como los récords). Así nunca se desincroniza
// y, si borras una sesión, lo que dependía de ella se recalcula solo.
//
// La regla de fondo: premiar lo que te hace mejor peleador.
// - La racha es de **semanas**, no de días: una semana cuenta con 2 días de entreno (gym o jiu jitsu). Descansar entre
//   semana no la rompe; una semana de descarga con 2 días tampoco.
// - Ninguna insignia premia entrenar lastimado ni sin descanso: son hitos (sesiones, récords, constancia, volver bien).
// - Sin castigo: si la racha se corta, solo se ve tu mejor racha. Nada de «llevas 3 días sin entrenar».
import type { Activity, GymActivity } from './activity';
import { dateOf } from './activity';
import { addDays, daysBetween, weekStart } from './dates';
import { setKg } from './weight';

/** Días de entreno (distintos) que hacen contar una semana. */
export const WEEK_DAYS = 2;

export interface WeekStreak {
  /** Semanas seguidas que cuentan, hasta la pasada (y esta, si ya cuenta). */
  weeks: number;
  /** Si esta semana ya cuenta. Si no, la racha sigue viva hasta el domingo. */
  thisWeek: boolean;
  /** Días de entreno que llevas esta semana. */
  daysThisWeek: number;
  /** Tu racha más larga. */
  best: number;
}

/** Los días distintos con entreno, por semana (lunes, YYYY-MM-DD). */
function daysByWeek(activities: Activity[]): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const a of activities) {
    const d = dateOf(a);
    const w = weekStart(d);
    (out.get(w) ?? out.set(w, new Set()).get(w)!).add(d);
  }
  return out;
}

export function weekStreak(activities: Activity[], today: string): WeekStreak {
  const byWeek = daysByWeek(activities.filter((a) => dateOf(a) <= today));
  const counts = (w: string) => (byWeek.get(w)?.size ?? 0) >= WEEK_DAYS;
  const current = weekStart(today);
  const thisWeek = counts(current);
  let weeks = thisWeek ? 1 : 0;
  for (let w = addDays(current, -7); counts(w); w = addDays(w, -7)) weeks++;
  // La mejor: recorre todas las semanas desde la primera.
  let best = 0;
  let run = 0;
  const first = [...byWeek.keys()].sort()[0];
  if (first) {
    for (let w = first; w <= current; w = addDays(w, 7)) {
      run = counts(w) ? run + 1 : w === current ? run : 0;
      best = Math.max(best, run);
    }
  }
  return { weeks, thisWeek, daysThisWeek: byWeek.get(current)?.size ?? 0, best: Math.max(best, weeks) };
}

/** Un récord: más peso que nunca en un ejercicio que ya habías hecho. */
export interface WeightRecord {
  exercise_id: string;
  /** En kilos, en la cuenta del ejercicio (por mano en mancuernas). */
  kg: number;
  /** El récord anterior, en kilos. */
  previous: number;
  at: string;
}

/** La serie de trabajo más pesada de un ejercicio en una sesión, en kilos; null si no lleva peso. */
function heaviest(session: GymActivity, exerciseId: string): number | null {
  let top: number | null = null;
  for (const e of session.exercises) {
    if (e.exercise_id !== exerciseId) continue;
    for (const s of e.sets) {
      if (s.set_type === 'warmup' || !s.reps || s.weight === undefined || s.weight <= 0 || !s.unit) continue;
      const kg = setKg(s, exerciseId);
      if (top === null || kg > top) top = kg;
    }
  }
  return top;
}

/** Todos los récords, de la sesión más vieja a la más nueva. La primera vez de un ejercicio no es récord. */
export function weightRecords(activities: Activity[]): WeightRecord[] {
  const gym = activities.filter((a): a is GymActivity => a.type === 'gym').sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const best = new Map<string, number>();
  const out: WeightRecord[] = [];
  for (const s of gym) {
    for (const id of new Set(s.exercises.map((e) => e.exercise_id))) {
      const kg = heaviest(s, id);
      if (kg === null) continue;
      const before = best.get(id);
      if (before !== undefined && kg > before) out.push({ exercise_id: id, kg, previous: before, at: s.at });
      if (before === undefined || kg > before) best.set(id, kg);
    }
  }
  return out;
}

export interface Badge {
  id: string;
  title: string;
  /** Cómo se gana, en una frase. */
  how: string;
  /** El día que la ganaste (YYYY-MM-DD), o null si todavía no. */
  earnedOn: string | null;
}

/** Un dolor que ya se quitó: para «De vuelta». */
export interface PastPain {
  started_on: string;
  ended_on: string | null;
}

const SESSIONS = [1, 10, 25, 50, 100, 200];
const MAT = [10, 50, 100];
const RECORDS = [1, 10, 25];
const STREAKS = [4, 8, 12, 26, 52];

const sessionTitle = (n: number) => (n === 1 ? 'Primer entreno' : `${n} entrenos de gym`);

/** La fecha en que llegaste a la n-ésima de una lista ordenada de fechas, o null. */
const nth = (dates: string[], n: number) => dates[n - 1] ?? null;

/**
 * Tus insignias, ganadas o no, en el orden en que se muestran. `pains` es tu historial de dolores (para «De vuelta»);
 * sin él, esa no se puede ganar.
 */
export function badges(activities: Activity[], today: string, pains: PastPain[] = []): Badge[] {
  const done = activities.filter((a) => dateOf(a) <= today);
  const gymDates = done.filter((a) => a.type === 'gym').map(dateOf).sort();
  const matDates = done.filter((a) => a.type === 'bjj').map(dateOf).sort();
  const records = weightRecords(done).map((r) => dateOf({ type: 'gym', at: r.at, exercises: [] }));
  const out: Badge[] = [];

  for (const n of SESSIONS) out.push({ id: `gym-${n}`, title: sessionTitle(n), how: n === 1 ? 'Anota tu primer entreno de gym.' : `Anota ${n} entrenos de gym.`, earnedOn: nth(gymDates, n) });
  for (const n of RECORDS)
    out.push({ id: `record-${n}`, title: n === 1 ? 'Primer récord' : `${n} récords`, how: n === 1 ? 'Levanta más peso que nunca en un ejercicio que ya hacías.' : `Rompe ${n} récords de peso.`, earnedOn: nth(records, n) });

  // Rachas: el día en que la racha llegó a n semanas (el domingo de esa semana, o hoy si es esta).
  const byWeek = daysByWeek(done);
  const first = [...byWeek.keys()].sort()[0];
  const reached = new Map<number, string>();
  if (first) {
    let run = 0;
    for (let w = first; w <= weekStart(today); w = addDays(w, 7)) {
      const counts = (byWeek.get(w)?.size ?? 0) >= WEEK_DAYS;
      run = counts ? run + 1 : 0;
      if (counts) {
        // El día en que la semana empezó a contar: su segundo día de entreno.
        const when = [...byWeek.get(w)!].sort()[WEEK_DAYS - 1]!;
        for (const n of STREAKS) if (run === n && !reached.has(n)) reached.set(n, when);
      }
    }
  }
  for (const n of STREAKS) out.push({ id: `racha-${n}`, title: `${n} semanas seguidas`, how: `Entrena al menos ${WEEK_DAYS} días por semana, ${n} semanas seguidas.`, earnedOn: reached.get(n) ?? null });

  for (const n of MAT) out.push({ id: `tapete-${n}`, title: `${n} sesiones de jiu jitsu`, how: `Anota ${n} sesiones de jiu jitsu.`, earnedOn: nth(matDates, n) });

  // Gym y tapete en la misma semana: 2 de cada uno.
  let both: string | null = null;
  for (const [w, days] of [...byWeek.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const gym = new Set(done.filter((a) => a.type === 'gym' && weekStart(dateOf(a)) === w).map(dateOf));
    const mat = new Set(done.filter((a) => a.type === 'bjj' && weekStart(dateOf(a)) === w).map(dateOf));
    if (gym.size >= 2 && mat.size >= 2) {
      both = [...days].sort().at(-1)!;
      break;
    }
  }
  out.push({ id: 'gym-y-tapete', title: 'Gym y tapete', how: 'En una misma semana: 2 días de gym y 2 de jiu jitsu.', earnedOn: both });

  // Competiste: una sesión de jiu jitsu anotada como competencia.
  const comp = done.filter((a) => a.type === 'bjj' && a.kind === 'competition').map(dateOf).sort()[0] ?? null;
  out.push({ id: 'competencia', title: 'Competiste', how: 'Anota una competencia en jiu jitsu.', earnedOn: comp });

  // De vuelta: un entreno de gym en las 3 semanas después de que se quitó un dolor.
  let back: string | null = null;
  for (const p of pains) {
    if (!p.ended_on) continue;
    const after = gymDates.find((d) => d >= p.ended_on! && daysBetween(p.ended_on!, d) <= 21);
    if (after && (!back || after < back)) back = after;
  }
  out.push({ id: 'de-vuelta', title: 'De vuelta', how: 'Vuelve al gym en las tres semanas después de que se quite un dolor.', earnedOn: back });

  return out;
}

/** Las insignias que se ganaron con esta sesión: las que están en `after` y no en `before`. */
export const newBadges = (before: Badge[], after: Badge[]): Badge[] =>
  after.filter((b) => b.earnedOn && !before.find((x) => x.id === b.id)?.earnedOn);

export interface Moment {
  /** Qué número de entreno de gym (o de clase de jiu jitsu) es este. */
  number: number;
  records: WeightRecord[];
  badges: Badge[];
  streak: WeekStreak;
}

/**
 * Lo que se celebra al terminar un entreno: su número, los récords de esta sesión, las insignias nuevas y tu racha.
 * `history` es todo lo de antes (sin esta sesión).
 */
export function momentFor(history: Activity[], session: Activity, today: string, pains: PastPain[] = []): Moment {
  const all = [...history, session];
  // Récords solo hay en el gym; en el tapete se cuenta la clase.
  const records = session.type === 'gym' ? weightRecords(all).filter((r) => r.at === session.at) : [];
  return {
    number: all.filter((a) => a.type === session.type).length,
    records,
    badges: newBadges(badges(history, today, pains), badges(all, today, pains)),
    streak: weekStreak(all, today),
  };
}
