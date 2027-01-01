// Lo que toca hoy, en un solo lugar (decisión 0085). Hoy, Comida y el entrenador preguntan aquí: antes Hoy decía «cuerpo completo» y Comida,
// «Descanso», el mismo día. Junta las reglas (recommend), tu plan, lo que dijiste con «No me tocaba» y tu tiempo. Puro.
import type { GymActivity } from './activity';
import { withTime } from './coach';
import { localDate, weekday } from './dates';
import { avoidedJoints } from './health';
import { isMatDay } from './mat';
import { withMisses, type Miss } from './misses';
import { trainingFor, type DayTraining } from './nutrition';
import type { Fit, TrainingGoal, TrainingStyle } from './profile';
import { painRest, recommend, type DayContext, type DayOption } from './recommend';
import { buildRoutine } from './routine';
import { sickPhase } from './sick';
import { nextInPlan, withPlan, type Template } from './templates';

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
  const history = ctx.activities.filter((a): a is GymActivity => a.type === 'gym');
  const routine = nextInPlan(templates, pains);
  const options = withTime(withMisses(withPlan(recommend(ctx), routine, pains), misses, today), minutes, routine);
  const some = options.filter((o) => {
    if (!o.focus || o.template) return true;
    return buildRoutine({ ...sheet, focus: o.focus, whole: !!o.whole, intensity: o.kind === 'light' ? 'light' : 'train', history, pains, today }).exercises.length > 0;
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
