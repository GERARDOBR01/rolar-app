// Personas inventadas para probar las reglas (people.test.ts): horarios, metas, equipo, dolores, torneos, semanas perdidas
// y días malos. Con semilla: la misma persona sale igual siempre, y un fallo se puede repetir. Solo lo usan las pruebas.
import { catalogItem } from './body';
import type { GymSet, Joint } from '@rolar/catalog';

import type { Activity, BjjKind, GymActivity } from './activity';
import { addDays, daysBetween, weekday } from './dates';
import type { Pain } from './health';
import { markCared } from './panel';
import { EXPERIENCES, fitFor, GOALS, PLACES, scheduledBjj, sizeForMinutes, styleFor, type Experience, type Place, type TrainingGoal } from './profile';
import { recommend, type DayOption, type Energy } from './recommend';
import { buildRoutine, type Routine } from './routine';
import { at } from './test-helpers';
import { FEEL_RIR, withFeel, type Feel } from './training';

/** Cuántas sesiones tiene a la mano la app (fetchDay, en apps/mobile/src/lib/history.ts). */
export const WINDOW = { gym: 40, bjj: 30 };
export const FIRST_DAY = '2026-08-03';

/** Números al azar que se repiten con la misma semilla (mulberry32). */
export function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Person {
  seed: number;
  gymDays: number[];
  bjjDays: number[];
  kind: BjjKind;
  goal: TrainingGoal;
  experience: Experience;
  place: Place;
  minutes: number | null;
  tournamentOn: string | null;
  /** Días sin entrenar nada: vacaciones o enfermedad. */
  away: [number, number][];
  /** [desde, hasta, articulación, nivel]. */
  pains: [number, number, Joint, 1 | 2 | 3][];
  /** Qué tan seguido falta (0 a 0.3) y contesta cómo se sintió (0 a 1). */
  skips: number;
  answers: number;
}

export interface Day {
  person: Person;
  n: number;
  date: string;
  options: DayOption[];
  option: DayOption;
  routine: Routine | null;
  pains: Pain[];
  /** Días desde el último gym, o null. */
  sinceGym: number | null;
  history: GymActivity[];
}

const JOINTS: Joint[] = ['shoulder', 'elbow', 'wrist', 'lower_back', 'hip', 'knee', 'ankle', 'neck'];

export function person(seed: number, days: number): Person {
  const r = random(seed);
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)]!;
  const some = (n: number, from: number[]) => {
    const left = [...from];
    return Array.from({ length: Math.min(n, left.length) }, () => left.splice(Math.floor(r() * left.length), 1)[0]!).sort();
  };
  const week = [0, 1, 2, 3, 4, 5, 6];
  const gymDays = some(1 + Math.floor(r() * 6), week);
  // A veces caen el mismo día: técnica en la mañana y pesas en la tarde.
  const bjjDays = some(Math.floor(r() * 6), r() < 0.3 ? week : week.filter((d) => !gymDays.includes(d)));
  const span = (len: number): [number, number] => {
    const from = Math.floor(r() * (days - len));
    return [from, from + len];
  };
  return {
    seed,
    gymDays,
    bjjDays,
    kind: pick(['technique', 'mixed', 'sparring'] as const),
    goal: pick(GOALS),
    experience: pick(EXPERIENCES),
    place: pick(PLACES),
    minutes: pick([null, 30, 45, 60, 90]),
    tournamentOn: r() < 0.3 ? addDays(FIRST_DAY, 50 + Math.floor(r() * (days - 60))) : null,
    away: r() < 0.5 ? [span(7 + Math.floor(r() * 40))] : [],
    pains: Array.from({ length: Math.floor(r() * 3) }, () => {
      const [from, to] = span(5 + Math.floor(r() * 25));
      return [from, to, pick(JOINTS), pick([1, 2, 2, 3] as const)] as [number, number, Joint, 1 | 2 | 3];
    }),
    skips: r() * 0.3,
    answers: r() < 0.3 ? 0 : r(),
  };
}

/** Vive `days` días haciendo lo primero que Rolar recomienda, como alguien real: falta, tiene días malos y sube cuando toca. */
/**
 * Con `own`, además hace lo que quiere, como la gente: escoge otra opción, entrena en descanso, deja la sesión a medias, va a
 * una clase que no estaba o no la anota.
 */
export function live(p: Person, days: number, own = false): Day[] {
  const r = random(p.seed + 1_000_003);
  const w = random(p.seed + 2_000_003);
  const wants = (x: number) => own && w() < x;
  const acts: Activity[] = [];
  const out: Day[] = [];
  for (let n = 0; n < days; n++) {
    const date = addDays(FIRST_DAY, n);
    if (p.away.some(([a, b]) => n >= a && n < b)) continue;
    const pains = p.pains.flatMap(([a, b, joint, level]): Pain[] => (n >= a && n < b ? [{ joint, level, since: addDays(FIRST_DAY, a), checked: date }] : []));
    const energy: Energy | null = r() < 0.1 ? 'low' : r() < 0.1 ? 'high' : null;
    const nextBjj = scheduledBjj(null, { days: p.bjjDays, kind: p.kind }, acts, date);
    // Lo que la app tiene en el teléfono: lo último de cada tipo.
    const history = acts.filter((a): a is GymActivity => a.type === 'gym').slice(-WINDOW.gym);
    const known = [...history, ...acts.filter((a) => a.type === 'bjj').slice(-WINDOW.bjj)];
    const options = recommend({ now: Date.parse(at(date, 17)), today: date, activities: known, nextBjj, energy, pains, gymDays: p.gymDays, matDays: p.bjjDays, tournamentOn: p.tournamentOn });
    const option = wants(0.25) ? options[Math.floor(w() * options.length)]! : options[0]!;
    const last = history.at(-1);
    let routine: Routine | null = null;
    if (option.focus) {
      const size = sizeForMinutes(p.minutes);
      const intensity = option.kind === 'light' ? 'light' : 'train';
      routine = buildRoutine({
        focus: option.focus, whole: !!option.whole, intensity, grow: !!option.grow, ...(option.trim ? { trim: option.trim } : {}), ...(option.care ? { care: option.care } : {}), history: markCared(known), pains, today: date, goal: p.goal,
        style: styleFor(p.goal, p.gymDays.length), fit: fitFor(p.experience, p.place), ...(size ? { size } : {}),
      });
    }
    out.push({ person: p, n, date, options, option, routine, pains, sinceGym: last ? daysBetween(last.at.slice(0, 10), date) : null, history });
    if (routine && routine.exercises.length && r() >= p.skips) {
      const bad = r() < 0.12;
      acts.push({
        type: 'gym',
        at: at(date),
        rpe: bad ? 9 : 6 + Math.floor(r() * 3),
        minutes: p.minutes ?? 60,
        intensity: routine.intensity,
        exercises: (wants(0.2) ? routine.exercises.slice(0, Math.ceil(routine.exercises.length / 2)) : routine.exercises).map((e) => {
          const take = e.progression && r() < 0.8 ? e.progression : null;
          const id = take?.to ?? e.exercise_id;
          return { exercise_id: id, sets: lift(take?.sets ?? e.sets, r, bad, p.answers, loaded(id, p.place)) };
        }),
      });
    }
    const mat = p.bjjDays.includes(weekday(date)) ? r() >= p.skips && !wants(0.2) : wants(0.06);
    if (mat) acts.push({ type: 'bjj', at: at(date, 20), kind: p.kind, minutes: 90 });
  }
  return out;
}

/** Si ese ejercicio se hace con peso: lo del puro cuerpo y la liga no, y sin equipo, nada. */
const loaded = (id: string, place: Person['place']) => place !== 'bodyweight' && !['bodyweight', 'band'].includes(catalogItem(id)?.equipment ?? '');

/** Lo que de verdad levantó: el primer peso lo pone la persona; luego una rep más, igual o, en un día malo, menos. */
function lift(planned: GymSet[], r: () => number, bad: boolean, answers: number, withLoad: boolean): GymSet[] {
  // Sin peso nadie mejora sin fin: su techo son 25.
  const more = bad ? -2 : r() < 0.6 ? 1 : 0;
  const start = 10 + 2.5 * Math.floor(r() * 20);
  const sets = planned.map((s) => (s.reps === undefined ? s : { ...s, reps: Math.max(1, withLoad ? s.reps + more : Math.min(25, s.reps + more)), ...(withLoad ? { weight: s.weight ?? start, unit: s.unit ?? ('kg' as const) } : {}) }));
  if (r() >= answers) return sets;
  const feel: Feel = bad ? 'limit' : (Object.keys(FEEL_RIR) as Feel[])[Math.floor(r() * 3)]!;
  return withFeel(sets, feel);
}
