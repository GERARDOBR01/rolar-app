// Lo que toca hoy, igual en Hoy, en Comida y en el entrenador (decisión 0085): junta lo de la nube con tus preferencias y le pregunta a las
// reglas una sola vez, de una sola forma (core/today.ts). Sin React, para usarlo también al tocar un botón.
import { dayOptions, excludedIds, localDate, markCared, type DayContext, type DayOption, type Energy, type GymActivity, type Miss, type Template } from '@rolar/core';

import { readCache } from './cache';
import { dayKey } from './draft';
import { readExercisePrefs } from './exercise-prefs';
import { activitiesOf, dayContext, withPending, type DayData, type OutboxEntry } from './history';
import { routineProfile, type Prefs } from './prefs';

/** Tu día con tus preferencias encima. `since` es cuándo se creó la cuenta (`user.created_at`): lo de antes no queda pendiente. */
export function contextOf(data: DayData, now: Date, prefs: Prefs, since: string | undefined, energy: Energy | null = null): DayContext {
  const base = dayContext(data, now, { schedule: prefs.bjj, answered: prefs.bjjAnswered }, prefs.painChecks);
  // Lo que tú digas manda; si no dijiste nada, lo que dice tu cuerpo (Health Connect).
  return { ...base, energy: base.energy ?? energy, gymDays: prefs.gymDays, sick: prefs.sick, alarm: prefs.alarm, startedOn: since ? localDate(new Date(since)) : null };
}

const gymOf = (ctx: DayContext) => ctx.activities.filter((a): a is GymActivity => a.type === 'gym');

/** Con qué se armaría tu hoja. */
export const sheetOf = (userId: string, prefs: Prefs, ctx: DayContext) => ({ ...routineProfile(prefs, gymOf(ctx)), exclude: excludedIds(readExercisePrefs(userId)) });

/** Las opciones de hoy; la primera es la que toca. */
export const optionsOf = (userId: string, prefs: Prefs, ctx: DayContext, mine: { templates: Template[]; misses: Miss[]; minutes?: number | null }): DayOption[] =>
  dayOptions({ ctx, ...mine, sheet: sheetOf(userId, prefs, ctx) });

/** Tus sesiones de gym que están en el teléfono, con lo que aún no sube y lo que venía cargado en cada una. */
export function gymOnPhone(userId: string, entries: OutboxEntry[]): GymActivity[] {
  const day = readCache<DayData>(dayKey(userId))?.value;
  return day ? markCared(activitiesOf(withPending(day, entries))) : [];
}
