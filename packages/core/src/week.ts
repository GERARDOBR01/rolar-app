// La semana vista desde lejos: cuándo toca una semana de descarga y la carta del domingo.
// Descarga: después de varias semanas fuertes seguidas, una suave deja que el cuerpo asimile. Rolar la propone;
// tú decides. La carta es un resumen corto y sobrio de la semana: lo que hiciste, lo que mejoró y lo que viene.
// Todo sale de tus sesiones con reglas: funciona sin señal y no inventa.
import { dateOf, type Activity, type GymActivity } from './activity';
import { FOCI, FOCUS, sessionFocus, ZONE_NAME } from './body';
import { exerciseName } from './confirm';
import { addDays, daysBetween, longDate, weekStart } from './dates';
import { campRules } from './camp';
import { activityLoad, ZONES, type Zone } from './fatigue';
import { TAPER_DAYS, type NextBjj } from './recommend';
import { exerciseHistory, isWeightRecord, markOf, recordsOf } from './records';

export interface WeekLoad {
  /** El lunes, YYYY-MM-DD. */
  week: string;
  /** Series duras sumando todas las zonas (ver fatigue.ts). */
  load: number;
  sessions: number;
}

const total = (a: Activity) => ZONES.reduce((n, z) => n + activityLoad(a)[z], 0);

/** Las últimas `weeks` semanas completas (sin la de `today`), de la más antigua a la más reciente. */
export function weeklyLoads(activities: Activity[], today: string, weeks = 8): WeekLoad[] {
  const current = weekStart(today);
  return Array.from({ length: weeks }, (_, k) => {
    const week = addDays(current, -7 * (weeks - k));
    const inWeek = activities.filter((a) => weekStart(dateOf(a)) === week);
    return { week, load: inWeek.reduce((n, a) => n + total(a), 0), sessions: inWeek.length };
  });
}

/** Semanas fuertes seguidas a partir de las cuales conviene una de descarga. */
export const DELOAD_AFTER = 5;
/** Una semana es fuerte si tuvo un día de gym que no fue suave, al menos dos sesiones y cargó esta parte de lo normal en ti, o más. */
const HARD_SHARE = 0.75;
/** Con cuántas semanas se saca lo normal en ti, y hasta cuántas seguidas se cuentan. */
const USUAL_WEEKS = 8;

/**
 * Cuántas semanas fuertes seguidas llevas, contando hacia atrás desde la última completa. Lo normal en ti es el
 * promedio de las semanas entrenadas de los últimos dos meses.
 * El jiu jitsu suma a la carga, pero no basta: en la descarga sigues rodando igual, y si solo se viera la carga, esa
 * semana contaría como fuerte y la descarga no terminaría nunca (decisión 0034).
 */
export function hardWeeksInARow(activities: Activity[], today: string): number {
  const weeks = weeklyLoads(activities, today, USUAL_WEEKS);
  const strong = new Set(activities.filter((a) => a.type === 'gym' && a.intensity !== 'light').map((a) => weekStart(dateOf(a))));
  const trained = weeks.filter((w) => w.sessions > 0);
  if (!trained.length) return 0;
  const usual = trained.reduce((n, w) => n + w.load, 0) / trained.length;
  let n = 0;
  for (const w of [...weeks].reverse()) {
    if (!strong.has(w.week) || w.sessions < 2 || w.load < usual * HARD_SHARE) break;
    n++;
  }
  return n;
}

/**
 * Si esta semana conviene de descarga: cuántas semanas fuertes seguidas llevas, o null.
 * Solo justo al cumplirlas: la descarga dura una semana. Si no la hiciste, o tus sesiones no dicen que fueron suaves
 * (contadas con la voz), Rolar no insiste semana tras semana.
 */
export function deloadDue(activities: Activity[], today: string): number | null {
  const n = hardWeeksInARow(activities, today);
  return n === DELOAD_AFTER ? n : null;
}

/** Cada cuántas semanas toca aflojar a quien lleva las anteriores entrenando seguido sin días fuertes de gym. */
const EASY_EVERY = 6;
const BUSY_WEEKS = 4;
/** Una semana cargada: dos días de gym o más, y cinco sesiones contando el tapete. */
const BUSY = { gym: 2, all: 5 };
const A_MONDAY = '2024-01-01';

/**
 * Si esta semana va ligera para quien rueda mucho (decisión 0072). `deloadDue` cuenta semanas con un día fuerte de gym, y quien
 * va junto al tapete casi no los tiene: nunca le tocaba descansar, y es quien más carga. La semana sale del calendario, una de
 * cada seis: con lo que trae el teléfono (30 clases) no se podría contar desde la última.
 */
export function easyWeekDue(activities: Activity[], today: string): boolean {
  const current = weekStart(today);
  if ((daysBetween(A_MONDAY, current) / 7) % EASY_EVERY !== 0) return false;
  // La descarga de siempre manda: si ya hubo una hace poco, o la próxima semana toca, esta no.
  if (hardWeeksInARow(activities, today) >= DELOAD_AFTER - 1) return false;
  for (let k = 1; k <= BUSY_WEEKS; k++) {
    const inWeek = activities.filter((a) => weekStart(dateOf(a)) === addDays(current, -7 * k));
    const gym = inWeek.filter((a): a is GymActivity => a.type === 'gym');
    if (gym.length < BUSY.gym || inWeek.length < BUSY.all) return false;
    const then = addDays(current, -7 * k);
    if (deloadDue(activities.filter((a) => dateOf(a) < then), then) !== null) return false;
  }
  return true;
}

const COUNT = ['cero', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'];
const count = (n: number) => COUNT[n] ?? String(n);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const list = (names: string[]) => (names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} y ${names.at(-1)}`);

export interface WeekLetter {
  /** El lunes de la semana de la que habla. */
  week: string;
  /** «Semana del 9 de noviembre». */
  title: string;
  /** De tres a cinco frases. */
  lines: string[];
}

/**
 * La carta de la semana. El domingo habla de la semana que termina; de lunes a sábado, de la anterior.
 * Null si todavía no hay nada que contar (sin historia).
 */
export function weekLetter(activities: Activity[], today: string, nextBjj: NextBjj | null = null, tournamentOn: string | null = null): WeekLetter | null {
  if (!activities.length) return null;
  const sunday = daysBetween(weekStart(today), today) === 6;
  const week = sunday ? weekStart(today) : addDays(weekStart(today), -7);
  const end = addDays(week, 6);
  const inWeek = activities.filter((a) => weekStart(dateOf(a)) === week);
  const before = activities.filter((a) => dateOf(a) < week);
  if (!inWeek.length && !before.length) return null;
  const title = `Semana del ${longDate(week, today).split(' ').slice(1).join(' ')}`;
  const lines: string[] = [];

  const gym = inWeek.filter((a): a is GymActivity => a.type === 'gym');
  const bjj = inWeek.length - gym.length;
  const compete = competitionLine(nextBjj, today);
  if (!inWeek.length) {
    lines.push('Semana sin entrenar. El descanso también es parte del oficio.');
    if (compete) lines.push(compete);
    return { week, title, lines };
  }
  const parts = [
    ...(gym.length ? [`${count(gym.length)} ${gym.length === 1 ? 'sesión' : 'sesiones'} de gym`] : []),
    ...(bjj ? [`${count(bjj)} de jiu jitsu`] : []),
  ];
  lines.push(`${cap(parts.join(' y '))}.`);

  // Frente a lo normal en ti: el promedio de las cuatro semanas anteriores con algo anotado.
  const prev = weeklyLoads(activities, addDays(week, 0), 4).filter((w) => w.sessions > 0);
  if (prev.length >= 2) {
    const usual = prev.reduce((n, w) => n + w.sessions, 0) / prev.length;
    if (inWeek.length >= usual + 1) lines.push('Más que tus semanas de antes.');
    else if (inWeek.length <= usual - 1) lines.push('Menos que tus semanas de antes: también cuenta.');
  }

  // Récords de la semana: el peso más alto de siempre en un ejercicio.
  const allGym = activities.filter((a): a is GymActivity => a.type === 'gym' && dateOf(a) <= end);
  const ids = [...new Set(gym.flatMap((s) => s.exercises.map((e) => e.exercise_id)))];
  const records = ids.flatMap((id) => {
    const h = exerciseHistory(allGym, id);
    const k = h.findIndex((s) => s.date < week);
    const these = k === -1 ? h : h.slice(0, k);
    // La mejor sesión de la semana contra todo lo anterior.
    const best = these.find((s) => isWeightRecord([s, ...(k === -1 ? [] : h.slice(k))]));
    return best ? [`${exerciseName(id).toLowerCase()}, ${markOf(recordsOf([best]))}`] : [];
  });
  if (records.length) lines.push(`${records.length === 1 ? 'Récord' : 'Récords'}: ${records.slice(0, 2).join('; ')}.`);

  // Qué zonas cargaron más y qué día de gym no tocó.
  const load = Object.fromEntries(ZONES.map((z) => [z, inWeek.reduce((n, a) => n + activityLoad(a)[z], 0)])) as Record<Zone, number>;
  const top = [...ZONES].sort((a, b) => load[b] - load[a]).filter((z) => load[z] > 0).slice(0, 2);
  const missing = FOCI.filter((f) => !gym.some((s) => sessionFocus(s.exercises) === f));
  const balance = [
    top.length ? `Lo que más cargó: ${list(top.map((z) => ZONE_NAME[z]))}.` : '',
    gym.length && missing.length && missing.length < FOCI.length ? `${cap(list(missing.map((f) => FOCUS[f].short)))} no tocó.` : '',
  ].filter(Boolean);
  if (balance.length) lines.push(balance.join(' '));

  // Lo que viene: la descarga se cuenta con la semana de la carta ya cerrada.
  const hard = deloadDue(activities, addDays(week, 7));
  // Una competencia cerca manda sobre la descarga: la puesta a punto ya baja el volumen.
  if (compete) lines.push(compete);
  else if (hard !== null) lines.push(`Llevas ${count(hard)} semanas fuertes seguidas: la que viene, de descarga.`);
  else if (!campRules(addDays(week, 7), tournamentOn) && easyWeekDue(activities, addDays(week, 7))) lines.push('Llevas semanas seguidas de gym y tapete: la que viene, más ligera.');

  return { week, title, lines };
}

/** Lo que dice la carta si compites pronto: dentro de la puesta a punto, o una semana antes de que empiece. */
function competitionLine(next: NextBjj | null, today: string): string | null {
  if (next?.kind !== 'competition') return null;
  const n = daysBetween(today, next.date);
  if (n < 0 || n > TAPER_DAYS + 7) return null;
  if (n === 0) return 'Hoy compites. Lo que hiciste ya está hecho.';
  const when = n === 1 ? 'mañana' : `en ${count(n)} días`;
  if (n <= TAPER_DAYS) return `Compites ${when}: puesta a punto, menos volumen y sin llegar al fallo.`;
  return `Compites ${when}: una semana fuerte más y luego, puesta a punto.`;
}
