// Una intención por clase (decisión 0054): qué vas a trabajar hoy en el tapete, decidido antes de rolar. Rolar propone una
// y la cambias con un toque; al anotar la clase dices si la trabajaste. Puro: la pantalla solo pinta esto.
import { dateOf, type Activity } from './activity';
import { matHomework, rollInsight, rollStats } from './bjjlog';
import { techniqueOfWeek } from './bjjtech';
import { addDays, daysBetween, localDate } from './dates';
import { isPlannedMat, type MatPlan } from './mat';
import type { Belt } from './profile';
import { polishing, type TechLevels } from './techlevel';

/** La que escogiste, con el momento en que lo hiciste (ISO). */
export interface ChosenIntention {
  text: string;
  at: string;
}

/** Una intención escogida y sin clase se olvida en una semana. */
export const INTENTION_DAYS = 7;

/** Para cuando no hay nada tuyo de dónde salir: primero no perder. Criterio nuestro, a falta de que lo vea un profe. */
const STARTERS = ['retener la guardia', 'salir de abajo'];

/** La que escogiste, si sigue viva: todavía no anotas una clase después de escogerla. */
export function liveIntention(chosen: ChosenIntention | null, activities: Activity[], today: string): string | null {
  if (!chosen?.text) return null;
  const at = Date.parse(chosen.at);
  if (daysBetween(localDate(new Date(at)), today) > INTENTION_DAYS) return null;
  return activities.some((a) => a.type === 'bjj' && Date.parse(a.at) > at) ? null : chosen.text;
}

/**
 * De qué escoger, en orden: lo que dejaste «Para la próxima», lo que más te hacen en tus rolas, la técnica que
 * pules, la de la semana (si no es ya tu juego) y dos de siempre. La primera es la que Rolar propone.
 */
export function intentionIdeas(activities: Activity[], belt: Belt, today: string, levels: TechLevels = {}): string[] {
  const week = techniqueOfWeek(belt, today).technique;
  const ideas = [
    matHomework(activities, today)?.text,
    rollInsight(rollStats(activities, today))?.work,
    polishing(levels)?.name.toLowerCase(),
    levels[week.id] === 'game' ? null : week.name.toLowerCase(),
    ...STARTERS,
  ];
  return [...new Set(ideas.filter((x): x is string => !!x))].slice(0, 4);
}

export interface Intention {
  when: 'today' | 'tomorrow';
  text: string;
}

/**
 * La intención que enseña Hoy: el día de tu clase, siempre, hasta que la anotas. El día antes, solo si ya hay algo tuyo
 * (la escogiste o lo dejaste para la próxima). Otros días no estorba.
 */
export function matIntention(
  activities: Activity[],
  plan: MatPlan,
  belt: Belt,
  today: string,
  chosen: ChosenIntention | null = null,
  levels: TechLevels = {},
): Intention | null {
  const live = liveIntention(chosen, activities, today);
  const loggedToday = activities.some((a) => a.type === 'bjj' && dateOf(a) === today);
  if (isPlannedMat(today, today, plan) && !loggedToday) return { when: 'today', text: live ?? intentionIdeas(activities, belt, today, levels)[0]! };
  const mine = live ?? matHomework(activities, today)?.text;
  return mine && isPlannedMat(addDays(today, 1), today, plan) ? { when: 'tomorrow', text: mine } : null;
}
