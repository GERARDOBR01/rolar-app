// Lo que viene (decisión 0056): los próximos días, con las mismas reglas que deciden Hoy. Se vive cada día por adelantado
// como si hicieras lo que toca, y el siguiente se decide con eso. Es una idea y no una promesa: lo que hagas, cómo llegues
// y lo que te duela lo acomodan. Puro: la pantalla solo pinta esto.
import { dateOf, type Activity, type GymActivity } from './activity';
import { FOCUS, type Focus } from './body';
import { campFor } from './camp';
import { bjjDefaults } from './fatigue';
import { addDays, capitalize, daysBetween, futureDay } from './dates';
import { scheduledBjj, type BjjSchedule } from './profile';
import { effortOf, recommend, type DayContext, type DayOption, type NextBjj } from './recommend';
import { buildRoutine } from './routine';
import { nextInPlan, routineFromTemplate, withPlan, type Template } from './templates';

export interface AheadDay {
  /** YYYY-MM-DD. */
  date: string;
  /** «Mañana», «El viernes». */
  when: string;
  kind: 'gym' | 'bjj' | 'tournament' | 'rest';
  focus: Focus | null;
  /** «Pecho, hombro y tríceps», el nombre de tu rutina, «Jiu jitsu», «Descanso». */
  title: string;
  /** Por qué va suave, en una frase. Null si es un día normal. */
  why: string | null;
  /** Va suave de verdad. Con menos series por el tapete (normal), no (decisión 0086). */
  light?: true;
  /** Ese día también hay jiu jitsu: gym primero (decisión 0059). */
  mat?: true;
}

export interface AheadInput {
  ctx: DayContext;
  /** El jiu jitsu que marcaste a mano, si hay. Los días fijos van en `schedule`. */
  marked: NextBjj | null;
  schedule: BjjSchedule | null;
  /** Lo que Hoy propone: se da por hecho si hoy todavía no entrenas. */
  todayOption: DayOption | null;
  templates: Template[];
  days?: number;
}

/** Una sesión de gym supuesta: lo normal, para que la fatiga del día siguiente salga parecida. */
const GYM = { rpe: 7, minutes: 60 };

export function daysAhead({ ctx, marked, schedule, todayOption, templates, days = 6 }: AheadInput): AheadDay[] {
  const { today, pains } = ctx;
  const acts: Activity[] = [...ctx.activities];
  let plan = templates;
  const at = (date: string, hour: number) => new Date(`${date}T${String(hour).padStart(2, '0')}:00:00`);

  function doGym(o: DayOption, date: string) {
    if (!o.focus) return;
    const intensity = o.kind === 'light' ? ('light' as const) : ('train' as const);
    const history = acts.filter((a): a is GymActivity => a.type === 'gym');
    const template = plan.find((t) => t.id === o.template);
    const how = { intensity, grow: !!o.grow, ...(o.trim ? { trim: o.trim } : {}), ...(o.care ? { care: o.care } : {}), history, pains, today: date };
    const routine = template ? routineFromTemplate({ template, ...how }) : buildRoutine({ focus: o.focus, whole: !!o.whole, ...how });
    const when = at(date, 17).toISOString();
    acts.push({ type: 'gym', at: when, ...GYM, intensity, exercises: routine.exercises.map((e) => ({ exercise_id: e.exercise_id, sets: e.sets })) });
    if (template) plan = plan.map((t) => (t.id === template.id ? { ...t, used_at: when } : t));
  }
  function doMat(b: NextBjj) {
    acts.push({ type: 'bjj', at: at(b.date, 20).toISOString(), kind: b.kind, ...bjjDefaults(b.kind) });
  }

  // Hoy, si todavía no haces nada: lo que toca.
  if (!ctx.activities.some((a) => dateOf(a) === today)) {
    if (todayOption) doGym(todayOption, today);
    if (ctx.nextBjj?.date === today) doMat(ctx.nextBjj);
  }

  return Array.from({ length: days }, (_, k): AheadDay => {
    const date = addDays(today, k + 1);
    const when = capitalize(futureDay(date, today));
    const nextBjj = scheduledBjj(marked, schedule, acts, date);
    if (date === ctx.tournamentOn) {
      doMat({ date, kind: 'competition' });
      return { date, when, kind: 'tournament', focus: null, title: 'Tu torneo', why: null };
    }
    const options = recommend({ ...ctx, now: at(date, 12).getTime(), today: date, activities: acts, nextBjj, askBjj: null, energy: null });
    const o = withPlan(options, nextInPlan(plan, pains), pains)[0]!;
    if (nextBjj?.date === date) {
      doGym(o, date);
      doMat(nextBjj);
      if (o.focus) return { date, when, kind: 'gym', focus: o.focus, title: o.title, why: { strong: 'Fuerte, y después jiu jitsu.', normal: 'Gym, y después jiu jitsu.', light: 'Suave, y después jiu jitsu.' }[effortOf(o)], mat: true };
      return { date, when, kind: 'bjj', focus: null, title: nextBjj.kind === 'competition' ? 'Competencia' : 'Jiu jitsu', why: null };
    }
    if (!o.focus) return { date, when, kind: 'rest', focus: null, title: 'Descanso', why: null };
    doGym(o, date);
    return { date, when, kind: 'gym', focus: o.focus, title: o.title, why: effortOf(o) === 'light' ? lightWhy(o, date, nextBjj, ctx.tournamentOn) : null, ...(effortOf(o) === 'light' ? { light: true as const } : {}) };
  });
}

/** Por qué un día va suave, dicho desde hoy: las razones de Hoy hablan de «ayer» y «mañana», y aquí confundirían. */
function lightWhy(o: DayOption, date: string, nextBjj: NextBjj | null, tournamentOn: string | null | undefined): string {
  const camp = campFor(date, tournamentOn)?.phase;
  if (camp === 'taper' || camp === 'camp') return 'Suave: se acerca tu torneo.';
  if (camp === 'recover') return 'Suave: vienes de competir.';
  if (o.reasons.some((r) => r.includes('de descarga'))) return 'Suave: semana de descarga.';
  if (nextBjj && (o.whole || o.focus !== 'push') && daysBetween(date, nextBjj.date) === 1) return 'Suave: al otro día hay jiu jitsu.';
  return 'Suave: para que te recuperes.';
}

/** Lo de mañana en pocas palabras: «Jiu jitsu», «Pierna, suave». */
export function tomorrowShort(days: AheadDay[]): string {
  const d = days[0];
  if (!d) return '';
  const title = d.focus && d.title === FOCUS[d.focus].title ? capitalize(FOCUS[d.focus].short) : d.title;
  if (d.mat) return `${title}, y jiu jitsu`;
  return d.light ? `${title}, suave` : title;
}
