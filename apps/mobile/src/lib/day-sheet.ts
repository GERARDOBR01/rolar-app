// La hoja de una opción con lo que hay en el teléfono: la usan Hoy, para decir cuántos ejercicios y cuánto tarda, y Entreno, para abrirla.
// Solo lee: no guarda nada.
import { excludedIds, localDate, scheduledBjj, sheetFor, sizeNudge, tiredParts, type GymActivity, type Routine, type Template } from '@rolar/core';

import { readExercisePrefs } from './exercise-prefs';
import { activitiesOf, painsOf, type DayData } from './history';
import { readMisses } from './misses';
import { readPrefs, routineProfile } from './prefs';
import type { SheetOption } from './sheet-params';

/** `data` trae el buzón encima; sin él (nunca hubo señal), sale una hoja de partida. */
export function sheetOnPhone(userId: string, data: DayData | null, option: SheetOption, template: Template | undefined, now: number): Routine | null {
  const prefs = readPrefs(userId);
  const today = localDate(new Date(now));
  const activities = data ? activitiesOf(data) : [];
  return sheetFor({
    option: option.care ? option : { ...option, care: tiredParts(activities, now) },
    template,
    activities,
    pains: data ? painsOf(data) : [],
    today,
    now,
    nextBjj: scheduledBjj(data?.nextBjj ?? null, prefs.bjj, activities, today),
    minutes: prefs.minutes,
    nudge: sizeNudge(readMisses(userId), today, option.focus),
    // Tu meta, tu experiencia y dónde entrenas (bienvenida o Tú), y lo que no te gusta.
    ...routineProfile(prefs, activities.filter((a): a is GymActivity => a.type === 'gym')),
    exclude: excludedIds(readExercisePrefs(userId)),
  });
}
