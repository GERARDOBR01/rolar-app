// El tapete y tu gym: qué tan cerca está el jiu jitsu de cada día y cómo se marca la semana y el mes.
// La cercanía es la misma con la que las reglas cuidan pierna y agarre (recommend.ts). Dio el color de la app hasta la decisión
// 0079; ahora el color es del lugar, y la cercanía la dicen las palabras y los aros de la semana.
import { dateOf, type Activity } from './activity';
import { sessionFocus, type Focus } from './body';
import { addDays, daysBetween, weekday, weekStart } from './dates';
import type { BjjSchedule } from './profile';
import type { NextBjj } from './recommend';

/** Cuánto pesa la cercanía: el mismo día, a un día y a dos. Más lejos, nada. */
export const NEARNESS = [1, 0.62, 0.3] as const;

/** Tu jiu jitsu que viene: el que marcaste y tus días fijos. */
export interface MatPlan {
  nextBjj: NextBjj | null;
  schedule: BjjSchedule | null;
}

/** Qué tan cerca del tapete queda un día, de 0 (lejos) a 1 (ese día hay o hubo jiu jitsu). Cuenta igual antes que después. */
export function nearness(date: string, matDays: Iterable<string>): number {
  let best: number = Infinity;
  for (const m of matDays) best = Math.min(best, Math.abs(daysBetween(m, date)));
  return NEARNESS[best] ?? 0;
}

/** Si ese día (hoy o después) toca jiu jitsu, por lo que marcaste o por tus días fijos. */
export function isPlannedMat(date: string, today: string, plan: MatPlan): boolean {
  if (date < today) return false;
  return plan.nextBjj?.date === date || !!plan.schedule?.days.includes(weekday(date));
}

/** Los días de jiu jitsu entre `from` y `to`: los que anotaste y, de hoy en adelante, los que vienen. */
export function matDays(activities: Activity[], plan: MatPlan, today: string, from: string, to: string): string[] {
  const days = new Set(activities.filter((a) => a.type === 'bjj').map(dateOf).filter((d) => d >= from && d <= to));
  for (let d = from < today ? today : from; d <= to; d = addDays(d, 1)) if (isPlannedMat(d, today, plan)) days.add(d);
  return [...days].sort();
}

/** Un día como sello: lo que hiciste, lo que viene y qué tan cerca queda del tapete. */
export interface DayStamp {
  date: string;
  /** Inicial del día: L, M, M, J, V, S, D. */
  letter: string;
  /** Día del mes. */
  day: number;
  today: boolean;
  future: boolean;
  /** Si hubo las dos cosas, manda el tapete: es lo que más pesa en lo demás. */
  done: 'gym' | 'bjj' | null;
  /** Qué día de gym fue. Null si fue jiu jitsu o no se sabe. */
  focus: Focus | null;
  /** Toca jiu jitsu y todavía no se anota. */
  planned: boolean;
  near: number;
}

const LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

function stamps(activities: Activity[], plan: MatPlan, today: string, from: string, count: number): DayStamp[] {
  const to = addDays(from, count - 1);
  const mats = matDays(activities, plan, today, addDays(from, -2), addDays(to, 2));
  const byDay = new Map<string, Activity[]>();
  for (const a of activities) {
    const d = dateOf(a);
    if (d >= from && d <= to) byDay.set(d, [...(byDay.get(d) ?? []), a]);
  }
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(from, i);
    const list = byDay.get(date) ?? [];
    const gym = list.find((a) => a.type === 'gym');
    const done = list.some((a) => a.type === 'bjj') ? 'bjj' : gym ? 'gym' : null;
    return {
      date,
      letter: LETTERS[(weekday(date) + 6) % 7]!,
      day: Number(date.slice(8)),
      today: date === today,
      future: date > today,
      done,
      focus: done === 'gym' && gym?.type === 'gym' ? sessionFocus(gym.exercises) : null,
      planned: done !== 'bjj' && isPlannedMat(date, today, plan),
      near: nearness(date, mats),
    };
  });
}

/** La semana de lunes a domingo que contiene `today`. */
export function weekStamps(activities: Activity[], plan: MatPlan, today: string): DayStamp[] {
  return stamps(activities, plan, today, weekStart(today), 7);
}

/** El mes (`YYYY-MM`) en renglones de lunes a domingo. Los huecos antes del día 1 van como null. */
export function monthStamps(activities: Activity[], plan: MatPlan, today: string, month: string): (DayStamp | null)[] {
  const first = `${month}-01`;
  const lead = (weekday(first) + 6) % 7;
  const next = addDays(first, 31).slice(0, 7);
  const count = daysBetween(first, `${next}-01`);
  return [...Array.from({ length: lead }, () => null), ...stamps(activities, plan, today, first, count)];
}

/** El mes anterior o siguiente a `YYYY-MM`. */
export function shiftMonth(month: string, by: -1 | 1): string {
  return by < 0 ? addDays(`${month}-01`, -1).slice(0, 7) : addDays(`${month}-01`, 31).slice(0, 7);
}

/** Si hoy es día de jiu jitsu y todavía no lo anotas: Hoy lo dice por su nombre en vez de «Descanso». */
export function isMatDay(nextBjj: NextBjj | null, activities: Activity[], today: string): boolean {
  return nextBjj?.date === today && !activities.some((a) => a.type === 'bjj' && dateOf(a) === today);
}
