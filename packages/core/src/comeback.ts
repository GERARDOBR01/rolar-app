// Volver de un dolor, sin tener que acordarte (decisión 0048): cuando dices que bajó o que ya no, Rolar te ofrece por dos
// semanas los ejercicios suaves de esa zona (COMEBACK en guide.ts), dos o tres días por semana. Si vuelve a doler, se calla.
// Los plazos son criterio nuestro, a falta de que los revise un fisioterapeuta.
import type { Joint } from '@rolar/catalog';

import { addDays, daysBetween } from './dates';
import { avoidedJoints, type Pain, type PainLevel } from './health';

export interface Comeback {
  joint: Joint;
  /** El día en que bajó, YYYY-MM-DD. */
  since: string;
  /** Desde qué día se vuelve a ofrecer. */
  next: string;
  /** Cuántas veces los has hecho. */
  done: number;
}

/**
 * Apagado (decisión 0094): ofrecer ejercicios para volver de un dolor cuenta ante Google Play como rehabilitación, que es una categoría
 * médica y pide cuenta de organización. Vuelve cuando lo revise un fisioterapeuta y la cuenta sea de organización.
 */
export const COMEBACK_OFFERED: boolean = false;

export const BACK_DAYS = 14;
/** Hechos hoy, descansan dos días en medio; si hoy no quieres, uno. */
const AFTER_DONE = 3;
const AFTER_SKIP = 2;

/**
 * Un dolor cambió de nivel. Si dolía («Duele» o «Fuerte») y ya no llega a eso, empieza el regreso. Uno anotado hoy mismo
 * no cuenta: quitarlo es corregir un toque, no haberse recuperado.
 */
export function painLowered(list: Comeback[], was: { joint: Joint; level: PainLevel; started_on: string }, to: PainLevel | 0, today: string): Comeback[] {
  if (was.level < 2 || to >= 2 || was.started_on >= today) return list;
  return [{ joint: was.joint, since: today, next: today, done: 0 }, ...list.filter((c) => c.joint !== was.joint)];
}

/** Los que siguen corriendo hoy: ni terminaron, ni volvió a doler. */
export function activeComebacks(list: Comeback[], pains: Pain[], today: string): Comeback[] {
  const avoid = avoidedJoints(pains);
  return list.filter((c) => c.since <= today && daysBetween(c.since, today) < BACK_DAYS && !avoid.has(c.joint));
}

/** El que toca ofrecer hoy, uno solo: el que lleva más esperando. */
export function comebackDue(list: Comeback[], pains: Pain[], today: string): Comeback | null {
  return activeComebacks(list, pains, today).filter((c) => c.next <= today).sort((a, b) => a.next.localeCompare(b.next))[0] ?? null;
}

/** «Hecho por hoy» o «Hoy no»: se vuelve a ofrecer en unos días. De paso se olvidan los que ya terminaron. */
export function comebackAnswered(list: Comeback[], joint: Joint, today: string, done: boolean): Comeback[] {
  return list
    .filter((c) => daysBetween(c.since, today) < BACK_DAYS)
    .map((c) => (c.joint === joint ? { ...c, next: addDays(today, done ? AFTER_DONE : AFTER_SKIP), done: c.done + (done ? 1 : 0) } : c));
}
