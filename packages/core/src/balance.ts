// Qué tan parejo va tu gym (decisión 0057): series por semana de cada grupo grande, en promedio de las últimas cuatro, y
// una sola frase con lo que va corto. La cuenta de cada semana es la del libro (`weeklyVolume`). Puro.
import type { Muscle } from '@rolar/catalog';

import { dateOf, type Activity } from './activity';
import { MUSCLE_NAME } from './body';
import { weeklyVolume, WEEKLY_SETS } from './book';
import { addDays, capitalize, daysBetween } from './dates';

/** Los que se comparan: los demás (antebrazo, cuello, pantorrilla…) reciben trabajo de paso y saldrían siempre cortos. */
const GROUPS: readonly Muscle[] = ['chest', 'back', 'shoulders', 'quads', 'hamstrings'];
const WEEKS = 4;
/** Con menos sesiones que esto no se dice nada: una semana suelta no es una costumbre. */
export const BALANCE_SESSIONS = 4;
/** Va corto si recibe menos de esta parte de lo que recibe el que más. */
const SHORT = 0.5;

export interface GymBalance {
  groups: { muscle: Muscle; name: string; sets: number; short: boolean }[];
  /** «Femoral va corto: 3 series por semana, contra 12 de pecho.» o que vas parejo. */
  line: string;
}

export function gymBalance(activities: Activity[], today: string): GymBalance | null {
  const from = addDays(today, -7 * WEEKS + 1);
  const days = activities.filter((a) => a.type === 'gym' && dateOf(a) >= from && dateOf(a) <= today).map(dateOf).sort();
  if (days.length < BALANCE_SESSIONS) return null;
  // Quien lleva dos semanas no se divide entre cuatro.
  const weeks = Math.min(WEEKS, Math.max(1, (daysBetween(days[0]!, today) + 1) / 7));
  const total = new Map<Muscle, number>();
  for (let w = 0; w < WEEKS; w++) for (const v of weeklyVolume(activities, addDays(today, -7 * w))) total.set(v.muscle, (total.get(v.muscle) ?? 0) + v.sets);
  const raw = GROUPS.map((muscle) => ({ muscle, name: capitalize(MUSCLE_NAME[muscle]), sets: (total.get(muscle) ?? 0) / weeks }));
  const top = raw.reduce((a, b) => (b.sets > a.sets ? b : a));
  const groups = raw.map((g) => ({ ...g, sets: Math.round(g.sets), short: g.sets < top.sets * SHORT && g.sets < WEEKLY_SETS.min }));
  const low = groups.filter((g) => g.short).sort((a, b) => a.sets - b.sets)[0];
  const n = (k: number) => (k === 1 ? '1 serie' : `${k} series`);
  const line = !low
    ? 'Vas parejo.'
    : low.sets === 0
      ? `${low.name} casi no lo trabajas. ${top.name}, ${n(Math.round(top.sets))} por semana.`
      : `Lo que va corto: ${low.name.toLowerCase()}, ${n(low.sets)} por semana. ${top.name}, ${Math.round(top.sets)}.`;
  return { groups, line };
}
