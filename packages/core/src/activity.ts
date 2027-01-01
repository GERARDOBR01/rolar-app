// Lo que entrenaste, gym y jiu jitsu juntos, como lo usan la recomendación, la fatiga y la barra de tus últimos días.
import type { GymSet } from '@rolar/catalog';

import { sessionTitle } from './body';
import { addDays, daysBetween, localDate, shortDay } from './dates';
import type { Part } from './panel';

export type BjjKind = 'technique' | 'sparring' | 'mixed' | 'competition';

export const BJJ_KIND_NAME: Record<BjjKind, string> = {
  technique: 'técnica',
  sparring: 'rolas',
  mixed: 'técnica y rolas',
  competition: 'competencia',
};

/** Cómo se planeó una sesión de gym: fuerte, o suave (menos series y sin fallo). */
export type Intensity = 'train' | 'light';

export interface GymActivity {
  type: 'gym';
  /** ISO 8601. */
  at: string;
  exercises: { exercise_id: string; sets: GymSet[] }[];
  /** Esfuerzo de la sesión, 1 a 10, si se dijo. */
  rpe?: number;
  minutes?: number;
  /**
   * Con qué intensidad la planeó Rolar. Sin esto (a mano, con la voz o de antes de guardarse) cuenta como fuerte.
   * Un día suave no es tu medida: ni las series de la próxima vez ni las semanas fuertes salen de él (decisión 0034).
   */
  intensity?: Intensity;
  /** Qué venía cargado ese día. No se guarda: lo calcula `markCared` (panel.ts) y lo lee el planeador. */
  cared?: readonly Part[];
}

export interface BjjActivity {
  type: 'bjj';
  at: string;
  kind: BjjKind;
  rpe?: number;
  minutes?: number;
  /** La bitácora de la clase (bjjlog.ts): qué se trabajó, con quién, una nota y lo de la próxima. */
  note?: string;
}

export type Activity = GymActivity | BjjActivity;

export const dateOf = (a: Activity) => localDate(new Date(a.at));

/** De la más reciente a la más antigua. */
export const newestFirst = (activities: Activity[]) => [...activities].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

/** «Espalda y bíceps» o «Jiu jitsu · rolas». */
export function activityTitle(a: Activity): string {
  if (a.type === 'bjj') return `Jiu jitsu · ${BJJ_KIND_NAME[a.kind]}`;
  return sessionTitle(a.exercises) ?? 'Gym';
}

export interface RecentItem {
  date: string;
  /** «Hoy», «Ayer», «Lun», «3 nov». */
  when: string;
  title: string;
  /** «esfuerzo 8», «90 min · esfuerzo 7», o null si no se dijo nada. */
  detail: string | null;
  type: Activity['type'];
}

/** La barra de arriba de Hoy: lo de los últimos `days` días, del más reciente al más antiguo. */
export function recentActivity(activities: Activity[], today: string, days = 10): RecentItem[] {
  return newestFirst(activities)
    .filter((a) => {
      const n = daysBetween(dateOf(a), today);
      return n >= 0 && n < days;
    })
    .map((a) => {
      const date = dateOf(a);
      const detail = [a.minutes && `${a.minutes} min`, a.rpe && `esfuerzo ${a.rpe}`].filter(Boolean).join(' · ');
      return { date, when: shortDay(date, today), title: activityTitle(a), detail: detail || null, type: a.type };
    });
}

/** Días seguidos con algo entrenado, contando hacia atrás desde hoy (o desde ayer, si hoy aún no). */
export function streakDays(activities: Activity[], today: string): number {
  const days = new Set(activities.map(dateOf));
  const start = days.has(today) ? 0 : 1;
  let n = 0;
  while (days.has(addDays(today, -(start + n)))) n++;
  return n;
}
