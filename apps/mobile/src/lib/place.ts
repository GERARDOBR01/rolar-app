// El lugar de hoy y su hora (decisión 0079): de ahí salen los colores de toda la app. Hoy lo pone al saber qué toca; el
// teléfono lo recuerda, para que al abrir no se vea primero el de otro lugar.
import { partOfDay, untilNextPart, type DayPart } from '@rolar/core';
import { useCallback, useEffect, useState } from 'react';

import { useOnAwake } from '@/lib/awake';
import { PLACE_IDS, setPlace } from '@/theme';
import type { Place } from '@/figures/scenes';

import { readCache, writeCache } from './cache';

const KEY = 'lugar';

/** El último lugar que salió, al arrancar. */
export function restorePlace() {
  const last = readCache<Place>(KEY)?.value;
  if (last && PLACE_IDS.includes(last)) setPlace(last);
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
