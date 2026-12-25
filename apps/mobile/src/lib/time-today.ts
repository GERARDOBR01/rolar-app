// Cuánto tiempo tienes hoy («Hoy es distinto», decisión 0049). Vale solo ese día y vive en este teléfono, por cuenta.
import { useCallback, useEffect, useState } from 'react';

import { readCache, subscribe, writeCache } from './cache';
import { useSession } from './session';

interface TimeToday {
  /** El día en que lo dijiste, YYYY-MM-DD. */
  day: string;
  minutes: number | null;
}
const key = (userId: string) => `time-today:${userId}`;
const read = (userId: string | undefined): TimeToday | null => (userId ? (readCache<TimeToday>(key(userId))?.value ?? null) : null);

export function useTimeToday(today: string) {
  const userId = useSession().session?.user.id;
  const [state, setState] = useState(() => ({ userId, time: read(userId) }));
  // Otra cuenta: se empieza de lo suyo.
  if (state.userId !== userId) setState({ userId, time: read(userId) });
  useEffect(() => (userId ? subscribe(key(userId), () => setState({ userId, time: read(userId) })) : undefined), [userId]);
  return {
    minutes: state.time?.day === today ? state.time.minutes : null,
    setMinutes: useCallback((minutes: number | null) => userId && writeCache(key(userId), { day: today, minutes }), [userId, today]),
  };
}
