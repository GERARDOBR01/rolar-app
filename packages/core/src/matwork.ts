// Fuerza para el tapete (decisión 0038): uno o dos ejercicios cortos al final de un día de gym, si haces jiu jitsu.
// Cuatro cosas que la rutina de gym casi no toca: agarre, cuello, cadera y un abdomen que no gira. El jalón pesado ya va en
// el día de espalda. Entra primero lo que llevas más tiempo sin trabajar, así se reparten solas en la semana.
// - El día de rolar y el anterior, nada que canse agarre, cuello ni aductores: solo tronco y puente.
// - El cuello en isométrico cansa poco: si llevas una semana sin él, también entra el día antes (decisión 0058).
// - En un día suave, uno solo y nada más si es suave por el jiu jitsu; cansado o en descarga, nada. Ni que cargue lo que te duele, no te guste o no puedas hacer donde entrenas.
import { partOf, type Part } from './panel';
import type { CatalogItem, Joint } from '@rolar/catalog';

import { dateOf, type Activity, type GymActivity } from './activity';
import { catalogItem } from './body';
import { daysBetween } from './dates';
import { fatigueAt, zoneState } from './fatigue';
import { avoidedJoints, type Pain } from './health';
import type { Fit } from './profile';
import type { NextBjj } from './recommend';
import { fits, planWith, type Routine } from './routine';

export type MatNeed = 'grip' | 'neck' | 'hip' | 'trunk';

export const MAT_NEEDS: Record<MatNeed, { name: string; why: string; work: readonly string[] }> = {
  grip: { name: 'Agarre', why: 'El agarre es de lo primero que se cansa al rolar.', work: ['dead_hang', 'farmer_walk', 'plate_pinch', 'hand_gripper'] },
  neck: { name: 'Cuello', why: 'Un cuello fuerte aguanta mejor la presión.', work: ['neck_isometric', 'neck_extension', 'neck_flexion'] },
  hip: { name: 'Cadera', why: 'Cerrar la guardia, el puente y salir de abajo son cadera.', work: ['copenhagen_plank', 'hip_adduction', 'cossack_squat', 'glute_bridge'] },
  trunk: { name: 'Tronco', why: 'Un abdomen que no gira es el que no te dejan voltear.', work: ['pallof_press', 'side_plank', 'dead_bug'] },
};
const ORDER = Object.keys(MAT_NEEDS) as MatNeed[];
/** Lo que se puede cerca de rolar: no cansa agarre, cuello ni aductores. */
const NEAR_MAT = ['pallof_press', 'side_plank', 'dead_bug', 'glute_bridge'];
/** Sin clases en este tiempo y sin días fijos, no hay para qué. */
const ROLLING_DAYS = 28;

/** Cuántos días sin cuello para que entre también el día antes de rolar, y con qué. */
const NECK_DUE = 7;
const NECK_NEAR = 'neck_isometric';

export interface MatWorkContext {
  /** Cuántos ejercicios caben en el tiempo que dijiste (`sizeForMinutes`). */
  size?: number;
  /** El día va suave solo por el jiu jitsu de ayer o el que viene, o solo por el campamento (DayOption.matwork): entra uno. */
  mild?: boolean;
  /** Lo que viene cargado (DayOption.care): tampoco entra aquí. */
  care?: readonly Part[];
  activities: Activity[];
  pains: Pain[];
  today: string;
  now: number;
  /** Tu próximo jiu jitsu (`scheduledBjj`). */
  nextBjj: NextBjj | null;
  exclude?: ReadonlySet<string>;
  fit?: Fit;
}

const loads = (e: CatalogItem, avoid: Set<Joint>) => (e.joints ?? []).some((j) => avoid.has(j));

/** Hace cuántos días trabajaste cada cosa: con sus ejercicios de aquí. */
function daysSince(need: MatNeed, gym: GymActivity[], today: string): number {
  const days = gym.filter((a) => a.exercises.some((e) => MAT_NEEDS[need].work.includes(e.exercise_id))).map((a) => daysBetween(dateOf(a), today));
  return days.length ? Math.min(...days) : Infinity;
}

/** Los de hoy: a lo más `count`, uno por cada cosa. */
export function matWork(routine: Routine, ctx: MatWorkContext, count: number): { id: string; need: MatNeed }[] {
  const { activities, today, now, nextBjj } = ctx;
  const rolls = !!nextBjj || activities.some((a) => a.type === 'bjj' && daysBetween(dateOf(a), today) <= ROLLING_DAYS);
  if (!rolls || (routine.intensity === 'light' && !ctx.mild)) return [];
  const until = nextBjj ? daysBetween(today, nextBjj.date) : null;
  const near = until !== null && until <= 1;
  const fatigue = fatigueAt(activities, now);
  const gym = activities.filter((a): a is GymActivity => a.type === 'gym');
  const taken = new Set(routine.exercises.map((e) => e.exercise_id));
  const avoid = avoidedJoints(ctx.pains);
  const neckDue = until === 1 && daysSince('neck', gym, today) >= NECK_DUE;
  const ok = (id: string) => {
    const e = catalogItem(id);
    return !!e && !ctx.care?.includes(partOf(id)!) && !taken.has(id) && !ctx.exclude?.has(id) && !loads(e, avoid) && fits(e, ctx.fit ?? {}) && (!near || NEAR_MAT.includes(id) || (id === NECK_NEAR && neckDue));
  };
  return ORDER.filter((n) => (n !== 'grip' && n !== 'neck') || zoneState(fatigue[n]) === 'fresh')
    .map((need) => ({ need, since: daysSince(need, gym, today), id: MAT_NEEDS[need].work.find(ok) }))
    .filter((x): x is typeof x & { id: string } => x.id !== undefined)
    .sort((a, b) => (a.since === b.since ? 0 : b.since - a.since))
    .slice(0, count)
    .map(({ id, need }) => ({ id, need }));
}

/** La rutina con su fuerza para el tapete al final: uno si es corta (hasta 4 ejercicios), dos si no. */
export function withMatWork(routine: Routine, ctx: MatWorkContext): Routine {
  if (!routine.exercises.length) return routine;
  // Con media hora y un día fuerte ya no cabe: salían sesiones de cuarenta minutos (decisión 0071). En uno suave, sí.
  if (ctx.size && ctx.size <= 3 && routine.intensity !== 'light') return routine;
  const work = matWork(routine, ctx, routine.exercises.length > 4 && routine.intensity !== 'light' ? 2 : 1);
  if (!work.length) return routine;
  const plan = planWith({ history: ctx.activities.filter((a): a is GymActivity => a.type === 'gym'), intensity: routine.intensity, pains: ctx.pains, today: ctx.today, style: 'athlete', ...(ctx.fit ? { fit: ctx.fit } : {}) });
  return { ...routine, exercises: [...routine.exercises, ...work.map(({ id, need }) => ({ ...plan(id), mat: need }))] };
}
