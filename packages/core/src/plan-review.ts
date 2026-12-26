// Lo que un entrenador vería en tu plan (decisión 0065): con tus rutinas y los días que vas, cuántas series le tocan por
// semana a cada grupo grande, y si das la vuelta a tiempo. Dice a lo más dos cosas, lo que más pesa primero, y si se puede
// arreglar con un ejercicio, lo propone. Nunca cambia nada solo: son tus rutinas. Puro.
import type { Muscle } from '@rolar/catalog';

import type { GymActivity } from './activity';
import { catalogItem, FOCI, focusOfMuscle, FOCUS, isWhole, MUSCLE_NAME, sessionFocus, type Focus } from './body';
import { weeklyVolume, WEEKLY_SETS } from './book';
import { exerciseName } from './confirm';
import { capitalize } from './dates';
import { avoidedJoints, type Pain } from './health';
import type { Fit, TrainingGoal } from './profile';
import { buildRoutine, candidates, startingSetsFor } from './routine';
import type { Template } from './templates';
import { isCompound } from './training';

const GROUPS: readonly Muscle[] = ['chest', 'back', 'shoulders', 'quads', 'hamstrings'];
/** Por semana: con menos de esto un grupo casi no sale. */
const ALMOST_NONE = 2;
/** Va corto con menos de esto y menos de un tercio de lo que recibe el que más. */
const LOW = 6;
const SHARE = 1 / 3;
/** Una vuelta al plan de más de estos días deja a cada rutina muy lejos de la siguiente. */
const MAX_LAP = 10;
/** Una rutina con más ejercicios que esto ya no recibe otro. */
const FULL = 8;
const MAX_NOTES = 2;

export interface PlanNote {
  /** Lo que se ve, en una frase. */
  text: string;
  /** El arreglo, si es de un toque: ese ejercicio en esa rutina. */
  add?: { template: string; exercise_id: string };
  /** O un día entero que falta, ya armado. */
  create?: Pick<Template, 'name' | 'focus' | 'exercises'>;
}

export interface PlanReviewInput {
  /** Todas tus rutinas: solo cuentan las de tu plan. */
  templates: Template[];
  /** Tus días de gym por semana. Sin decirlos, una vuelta al plan por semana. */
  gymDays: readonly number[] | null | undefined;
  pains?: Pain[];
  exclude?: ReadonlySet<string>;
  fit?: Fit;
  goal?: TrainingGoal;
}

const DAY = '2000-01-03';
const DAY_NAME: Record<Focus, string> = { push: 'Empuje', pull: 'Espalda', legs: 'Pierna' };

/** Series por semana de cada grupo si sigues el plan tal cual. */
function perWeek(plan: Template[], days: number): Map<Muscle, { all: number; direct: number }> {
  const once = plan.map((t): GymActivity => ({ type: 'gym', at: `${DAY}T12:00:00`, exercises: t.exercises }));
  return new Map(weeklyVolume(once, DAY).map((v) => [v.muscle, { all: (v.sets * days) / plan.length, direct: (v.direct * days) / plan.length }]));
}

/** Null si no hay plan. Una lista vacía es que trae de todo. */
export function reviewPlan({ templates, gymDays, pains = [], exclude = new Set(), fit = {}, goal }: PlanReviewInput): PlanNote[] | null {
  const plan = templates.filter((t) => t.in_plan && t.exercises.length > 0);
  if (!plan.length) return null;
  const days = new Set(gymDays ?? []).size || plan.length;
  const notes: PlanNote[] = [];

  const lap = Math.round((plan.length / days) * 7);
  if (lap > MAX_LAP) notes.push({ text: `Vas ${days === 1 ? 'un día' : `${days} días`} por semana y tu plan trae ${plan.length} rutinas: cada una te toca cada ${lap} días. Con ${days === 1 ? 'una' : 'dos'} de cuerpo completo rinde más.` });

  const sets = perWeek(plan, days);
  const of = (m: Muscle) => sets.get(m)?.all ?? 0;
  const direct = (m: Muscle) => sets.get(m)?.direct ?? 0;
  const n = (k: number) => (Math.round(k) === 1 ? '1 serie' : `${Math.round(k)} series`);
  const top = GROUPS.reduce((a, b) => (of(b) > of(a) ? b : a));
  const avoid = avoidedJoints(pains);

  // Si te sobra un día de gym y ninguna rutina trabaja una parte, lo que falta es ese día, no un ejercicio suelto.
  const works = (t: Template, f: Focus) => sessionFocus(t.exercises) === f || t.exercises.some((e) => focusOfMuscle(catalogItem(e.exercise_id)?.muscle ?? 'neck') === f);
  const missing = plan.length < days ? FOCI.find((f) => !plan.some((t) => works(t, f))) : undefined;
  if (missing) {
    const { exercises } = buildRoutine({ focus: missing, intensity: 'train', history: [], pains, today: DAY, exclude, fit, ...(goal ? { goal } : {}) });
    const name = DAY_NAME[missing];
    if (exercises.length) {
      const sets = exercises.map((e) => ({ exercise_id: e.exercise_id, sets: startingSetsFor(e.exercise_id, goal) }));
      notes.push({ text: `Vas ${days} días y a tu plan le falta uno de ${name.toLowerCase()}.`, create: { name, focus: missing, exercises: sets } });
    }
  }

  // Cada propuesta cuenta la anterior: dos ejercicios no caen en la misma rutina si hay otra con lugar.
  let next = plan;
  for (const m of GROUPS.filter((g) => !missing || focusOfMuscle(g) !== missing).filter((g) => of(g) < LOW && of(g) < of(top) * SHARE).sort((a, b) => of(a) - of(b))) {
    const none = of(m) < ALMOST_NONE;
    const add = whatToAdd(m, next, avoid, exclude, fit);
    if (add) next = next.map((t) => (t.id === add.template ? withExercise(t, add.exercise_id, goal) : t));
    const what = none
      ? `Tu plan casi no trae ${MUSCLE_NAME[m]}.`
      : `${capitalize(MUSCLE_NAME[m])} va corto: ${n(of(m))} por semana, contra ${Math.round(of(top))} de ${MUSCLE_NAME[top]}.`;
    notes.push(add ? { text: `${what} Agrega ${exerciseName(add.exercise_id).toLowerCase()} a «${add.name}».`, add: { template: add.template, exercise_id: add.exercise_id } } : { text: what });
  }

  // Aquí solo las directas: contando lo que reciben de paso, casi cualquier plan se pasaría de hombro.
  const over = GROUPS.find((m) => direct(m) > WEEKLY_SETS.max);
  if (over) notes.push({ text: `Mucho de ${MUSCLE_NAME[over]}: ${n(direct(over))} por semana. Pasando de ${WEEKLY_SETS.max} suma cansancio más que músculo.` });
  return notes.slice(0, MAX_NOTES);
}

/** Qué ejercicio y en cuál rutina: el que mejor va en ese día, donde ya se trabaja lo parecido y con menos ejercicios. */
function whatToAdd(m: Muscle, plan: Template[], avoid: ReturnType<typeof avoidedJoints>, exclude: ReadonlySet<string>, fit: Fit) {
  const focus = focusOfMuscle(m)!;
  const room = plan.filter((t) => t.exercises.length < FULL);
  const near = room.filter((t) => sessionFocus(t.exercises) === focus || isWhole(t.exercises));
  const target = (near.length ? near : room).sort((a, b) => a.exercises.length - b.exercises.length)[0];
  if (!target) return null;
  const all = new Set(plan.flatMap((t) => t.exercises.map((e) => e.exercise_id)));
  const order = FOCUS[focus].order;
  const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length);
  const best = candidates(focus, avoid, exclude, fit)
    .filter((e) => e.muscle === m && e.pattern !== 'power' && !all.has(e.id))
    .sort((a, b) => rank(a.id) - rank(b.id))[0];
  return best ? { template: target.id, name: target.name, exercise_id: best.id } : null;
}

/** La rutina con ese ejercicio: un básico va después de tus básicos, lo demás al final; nunca en medio de una superserie. */
export function withExercise(t: Template, exerciseId: string, goal?: TrainingGoal): Template {
  if (t.exercises.some((e) => e.exercise_id === exerciseId)) return t;
  const basics = t.exercises.map((e) => isCompound(e.exercise_id)).lastIndexOf(true);
  const here = isCompound(exerciseId) && catalogItem(exerciseId) && t.exercises[basics]?.superset_group === undefined ? basics + 1 : t.exercises.length;
  const exercises = [...t.exercises];
  exercises.splice(here, 0, { exercise_id: exerciseId, sets: startingSetsFor(exerciseId, goal) });
  return { ...t, exercises };
}
