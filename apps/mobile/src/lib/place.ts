// El lugar de hoy y su hora (decisión 0079): de ahí salen los colores de toda la app. Hoy lo pone al saber qué toca; el
// teléfono lo recuerda, para que al abrir no se vea primero el de otro lugar.
import { partOfDay, untilNextPart, type DayPart } from '@rolar/core';
import { useCallback, useEffect, useState } from 'react';

import { useOnAwake } from './awake';
import { DEFAULT_PLACE, PLACE_IDS, setPlace } from '../theme';
import type { Place } from '../figures/scenes';

import { clearCache, readCache, writeCache } from './cache';

const KEY = 'lugar';

/** El último lugar que salió, al arrancar. */
export function restorePlace() {
  const last = readCache<Place>(KEY)?.value;
  if (last && PLACE_IDS.includes(last)) setPlace(last);
}

/** Al salir, al vencer la sesión o al borrar la cuenta (session.tsx): el último lugar dice qué te tocaba, y no debe quedarse para quien entre después. */
export function forgetPlace() {
  setPlace(DEFAULT_PLACE);
  try {
    clearCache(KEY);
  } catch {
    // Salir no puede fallar por esto.
  }
}

/** Pinta la app con los colores de este lugar. Null: todavía no se sabe, y se queda el que estaba. */
export function usePlaceOfToday(place: Place | null) {
  useEffect(() => {
    if (!place) return;
    setPlace(place);
    if (readCache<Place>(KEY)?.value !== place) writeCache(KEY, place);
  }, [place]);
}

/** La luz que toca a esta hora. Cambia sola con la pantalla abierta y se pone al día al volver a la app. */
export function useDayPart(): DayPart {
  const [part, setPart] = useState(() => partOfDay(new Date()));
  useOnAwake(useCallback(() => setPart(partOfDay(new Date())), []));
  useEffect(() => {
    // Un segundo de más: que al revisar ya sea la hora nueva.
    const t = setTimeout(() => setPart(partOfDay(new Date())), untilNextPart(new Date()) + 1000);
    return () => clearTimeout(t);
  }, [part]);
  return part;
}
