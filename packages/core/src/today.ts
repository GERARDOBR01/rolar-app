// Lo que toca hoy, en un solo lugar (decisión 0085). Hoy, Comida y el entrenador preguntan aquí: antes Hoy decía «cuerpo completo» y Comida,
// «Descanso», el mismo día. Junta las reglas (recommend), tu plan, lo que dijiste con «No me tocaba» y tu tiempo. Puro.
import type { Activity } from './activity';
import { withTime } from './coach';
import { localDate, weekday } from './dates';
import { avoidedJoints, type Pain } from './health';
import { isMatDay } from './mat';
import { withMisses, type Miss } from './misses';
import { trainingFor, type DayTraining } from './nutrition';
import { markCared } from './panel';
import { sizeForMinutes, type Fit, type TrainingGoal, type TrainingStyle } from './profile';
import { painRest, recommend, type DayContext, type DayOption, type NextBjj } from './recommend';
import { withMatWork } from './matwork';
import { buildRoutine, type Routine } from './routine';
import { sickPhase } from './sick';
import { nextInPlan, routineFromTemplate, withPlan, type Template } from './templates';
import { restSeconds } from './training';

export interface TodayInput {
  ctx: DayContext;
  templates?: Template[];
  misses?: Miss[];
  /** El tiempo que tienes hoy, si lo dijiste. */
  minutes?: number | null;
  /** Con qué se armaría la hoja: lo que no daría ningún ejercicio no se ofrece. */
  sheet?: { style?: TrainingStyle; goal?: TrainingGoal; fit?: Fit; exclude?: ReadonlySet<string> };
}

/** Las opciones de hoy; la primera es la que toca. Ninguna abre una hoja vacía. */
export function dayOptions({ ctx, templates = [], misses = [], minutes = null, sheet = {} }: TodayInput): DayOption[] {
  const { pains, today } = ctx;
  const history = markCared(ctx.activities);
  const routine = nextInPlan(templates, pains);
  const options = withTime(withMisses(withPlan(recommend(ctx), routine, pains), misses, today), minutes, routine);
  const some = options.filter((o) => {
    if (!o.focus || o.template) return true;
    return buildRoutine({ ...sheet, focus: o.focus, whole: !!o.whole, intensity: o.kind === 'light' ? 'light' : 'train', ...(o.care ? { care: o.care } : {}), history, pains, today }).exercises.length > 0;
  });
  if (some.length === options.length || some.some((o) => o.focus)) return some;
  // Había gym y no quedó nada: por lo que duele, o porque con tu equipo y lo que quitaste no hay con qué.
  if (avoidedJoints(pains).size) return [painRest(pains)];
  return [{ kind: 'rest', focus: null, title: 'Descanso', reasons: ['Con lo que tienes para entrenar no queda ningún ejercicio. Cámbialo en Tú.'] }];
}

/** Si hoy hay clase de jiu jitsu por delante. Enfermo, con una señal de alarma o con dolor en demasiadas zonas, no. */
export const matToday = (ctx: DayContext, options: DayOption[]): boolean =>
  !options[0]?.stop && sickPhase(ctx.sick, ctx.activities, ctx.today)?.phase !== 'sick' && isMatDay(ctx.nextBjj, ctx.activities, ctx.today);

/** Lo que entrenas hoy, para la cuenta de la comida: lo que anotaste o lo que Hoy propone primero. Así Hoy y Comida dicen lo mismo. */
export function trainingToday(ctx: DayContext, options: DayOption[], gymMinutes: number | null): DayTraining[] {
  const matDay = matToday(ctx, options);
  // En día de clase el gym solo cuenta si también es tu día de gym: si no, es opcional.
  const gym = !!options[0]?.focus && (!matDay || !!ctx.gymDays?.includes(weekday(ctx.today)));
  return trainingFor({ activities: ctx.activities, day: ctx.today, dateOf: (at) => localDate(new Date(at)), matDay, gymDays: gym ? [weekday(ctx.today)] : null, gymMinutes });
}

export interface SheetInput {
  option: Pick<DayOption, 'kind' | 'focus' | 'whole' | 'grow' | 'trim' | 'matwork' | 'size' | 'care'>;
  /** Si es una rutina tuya, esa. */
  template?: Template | undefined;
  activities: Activity[];
  pains: Pain[];
  today: string;
  now: number;
  nextBjj: NextBjj | null;
  /** Tu tiempo de siempre (Tú). El que dijiste hoy viene en `option.size` y manda. */
  minutes?: number | null;
  /** «Muy largo» o «Muy corto» (misses.ts). */
  nudge?: -1 | 0 | 1;
  style?: TrainingStyle;
  goal?: TrainingGoal;
  fit?: Fit;
  exclude?: ReadonlySet<string>;
}

/** La hoja de una opción. Hoy la anuncia y Entreno la abre con esta misma función: no pueden decir cosas distintas (decisión 0086). */
export function sheetFor({ option, template, activities, pains, today, now, nextBjj, minutes, nudge = 0, exclude, ...mine }: SheetInput): Routine | null {
  const history = markCared(activities);
  const care = option.care?.length ? { care: option.care } : {};
  const how = { intensity: option.kind === 'light' ? ('light' as const) : ('train' as const), grow: !!option.grow, ...(option.trim ? { trim: option.trim } : {}), ...care, history, pains, today, ...(exclude ? { exclude } : {}) };
  // Tu rutina va entera, salvo que hoy tengas poco tiempo.
  if (template) return { ...routineFromTemplate({ template, ...how, ...(mine.fit ? { fit: mine.fit } : {}), ...(option.size ? { size: option.size } : {}) }), ...care };
  if (!option.focus) return null;
  const size = option.size ?? sizeForMinutes(minutes);
  const base = buildRoutine({ focus: option.focus, whole: !!option.whole, ...how, ...mine, ...(size ? { size } : {}), nudge: option.size ? 0 : nudge });
  if (!base.exercises.length) return base;
  // Si haces jiu jitsu, uno o dos para el tapete al final (matwork.ts).
  return { ...withMatWork(base, { ...(size ? { size } : {}), mild: !!option.matwork, ...care, activities, pains, today, now, nextBjj, ...(exclude ? { exclude } : {}), ...(mine.fit ? { fit: mine.fit } : {}) }), ...care };
}

/** Lo que hace falta para decir cuánto tarda: sirve igual con la rutina y con la hoja ya movida. */
type Sized = Pick<Routine, 'intensity'> & { exercises: readonly { exercise_id: string; sets: readonly unknown[] }[] };

/** Lo que tarda, de 5 en 5 minutos: cada serie con su descanso y un rato para cambiar de ejercicio. Sin calentar. */
export function sheetMinutes(r: Sized): number {
  const light = r.intensity === 'light';
  const seconds = r.exercises.reduce((n, e) => n + 90 + e.sets.length * (40 + restSeconds(e.exercise_id, light)), 0);
  return Math.max(5, Math.round(seconds / 300) * 5);
}

/** «5 ejercicios, unos 35 min». */
export const sheetSummary = (r: Sized): string => `${r.exercises.length} ${r.exercises.length === 1 ? 'ejercicio' : 'ejercicios'}, unos ${sheetMinutes(r)} min`;
