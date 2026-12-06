// Fechas como las dice la app: «hoy», «ayer», «el lunes», «martes 11 de noviembre», y la semana de lunes a domingo.
// Trabajan con fechas locales en texto (YYYY-MM-DD) para no depender de la zona horaria ni de Intl, que cambia
// entre el teléfono (Hermes) y Node.

const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** Iniciales de la semana, de lunes a domingo. */
const WEEK_LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

const DAY_MS = 86_400_000;

/** La fecha local (YYYY-MM-DD) de un instante, en la zona horaria del teléfono. */
export function localDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parts(date: string): { y: number; m: number; d: number; ms: number } {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return { y, m, d, ms: Date.UTC(y, m - 1, d) };
}

const fromMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Días entre dos fechas: positivo si `date` es anterior a `today`. */
export function daysBetween(date: string, today: string): number {
  return Math.round((parts(today).ms - parts(date).ms) / DAY_MS);
}

/** 0 = domingo … 6 = sábado, como Date.getDay. */
export const weekday = (date: string): number => new Date(parts(date).ms).getUTCDay();
/** El nombre del día de la semana (0 = domingo): «lunes». */
export const dayName = (day: number): string => DAYS[((day % 7) + 7) % 7]!;
/** De lunes (0) a domingo (6), a partir del número de Date.getDay (0 = domingo). */
export const mondayIndex = (day: number): number => (day + 6) % 7;

/** 0 = lunes … 6 = domingo. */
function weekdayMondayFirst(date: string): number {
  return (new Date(parts(date).ms).getUTCDay() + 6) % 7;
}

/** El lunes de la semana de esa fecha. */
export function weekStart(date: string): string {
  return fromMs(parts(date).ms - weekdayMondayFirst(date) * DAY_MS);
}

export const sameWeek = (a: string, b: string) => weekStart(a) === weekStart(b);

/** «martes 11 de noviembre»; con el año solo si no es el de `today`. */
/** «5/12»: día y mes, corto, para un renglón. */
export const dayMonth = (date: string): string => `${Number(date.slice(8))}/${Number(date.slice(5, 7))}`;

export function longDate(date: string, today?: string): string {
  const { y, m, d, ms } = parts(date);
  const year = today && parts(today).y !== y ? ` de ${y}` : '';
  return `${DAYS[new Date(ms).getUTCDay()]} ${d} de ${MONTHS[m - 1]}${year}`;
}

/** «hoy», «ayer», «el lunes» (en la última semana) o «el 3 de noviembre». */
export function relativeDay(date: string, today: string): string {
  const n = daysBetween(date, today);
  if (n === 0) return 'hoy';
  if (n === 1) return 'ayer';
  if (n > 1 && n < 7) return `el ${DAYS[new Date(parts(date).ms).getUTCDay()]}`;
  const { y, m, d } = parts(date);
  return `el ${d} de ${MONTHS[m - 1]}${parts(today).y !== y ? ` de ${y}` : ''}`;
}

/** El mes (`YYYY-MM`) como título: «Noviembre»; con el año solo si no es el de `today`. */
export function monthTitle(month: string, today: string): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return `${capitalize(MONTHS[m - 1]!)}${parts(today).y !== y ? ` de ${y}` : ''}`;
}

/** Lo que viene: «hoy», «mañana», «el jueves» (dentro de la semana que sigue) o «el 20 de noviembre». */
export function futureDay(date: string, today: string): string {
  const n = daysBetween(today, date);
  if (n === 0) return 'hoy';
  if (n === 1) return 'mañana';
  if (n > 1 && n < 7) return `el ${DAYS[new Date(parts(date).ms).getUTCDay()]}`;
  return relativeDay(date, today);
}

const SHORT_DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

/** Para una etiqueta corta: «Hoy», «Ayer», «Lun» (en la última semana) o «3 nov». */
export function shortDay(date: string, today: string): string {
  const n = daysBetween(date, today);
  if (n === 0) return 'Hoy';
  if (n === 1) return 'Ayer';
  if (n > 1 && n < 7) return SHORT_DAYS[new Date(parts(date).ms).getUTCDay()]!;
  const { m, d } = parts(date);
  return `${d} ${MONTHS[m - 1]!.slice(0, 3)}`;
}

/** La fecha `n` días después (o antes, si es negativo). */
export const addDays = (date: string, n: number) => fromMs(parts(date).ms + n * DAY_MS);

export interface DayMark {
  date: string;
  /** Inicial del día: L, M, M, J, V, S, D. */
  letter: string;
  trained: boolean;
  today: boolean;
  /** Días que aún no llegan: se pintan sin peso. */
  future: boolean;
}

/** La semana de lunes a domingo que contiene `today`, con los días que hubo entrenamiento. */
export function weekMarks(trainedDates: string[], today: string): DayMark[] {
  const trained = new Set(trainedDates);
  const monday = parts(weekStart(today)).ms;
  return WEEK_LETTERS.map((letter, i) => {
    const date = fromMs(monday + i * DAY_MS);
    return { date, letter, trained: trained.has(date), today: date === today, future: date > today };
  });
}

/** Primera letra en mayúscula, para empezar una frase con una fecha. */
export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** «noviembre de 2026». */
export function monthYear(date: string): string {
  const [y, m] = date.split('-').map(Number) as [number, number];
  return `${MONTHS[m - 1]} de ${y}`;
}
