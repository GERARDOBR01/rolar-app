// La hoja de una opción con lo que hay en el teléfono: la usan Hoy, para decir cuántos ejercicios y cuánto tarda, y Entreno, para abrirla.
// Solo lee: no guarda nada.
import { excludedIds, localDate, scheduledBjj, sheetFor, sizeNudge, tiredParts, type GymActivity, type Miss, type Routine, type Template } from '@rolar/core';

import { readExercisePrefs } from './exercise-prefs';
import { activitiesOf, painsOf, type DayData } from './history';
import { routineProfile, type Prefs } from './prefs';
import type { SheetOption } from './sheet-params';

export interface SheetOnPhone {
  userId: string;
  prefs: Prefs;
  misses: Miss[];
  data: DayData | null;
  option: SheetOption;
  template: Template | undefined;
  now: number;
}

/** `data` trae el buzón encima; sin él (nunca hubo señal), sale una hoja de partida. */
export function sheetOnPhone({ userId, prefs, misses, data, option, template, now }: SheetOnPhone): Routine | null {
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
    nudge: sizeNudge(misses, today, option.focus),
    // Tu meta, tu experiencia y dónde entrenas (bienvenida o Tú), y lo que no te gusta.
    ...routineProfile(prefs, activities.filter((a): a is GymActivity => a.type === 'gym')),
    exclude: excludedIds(readExercisePrefs(userId)),
  });
}
