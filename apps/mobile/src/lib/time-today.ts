// Cuánto tiempo tienes hoy («Cambiar el día», decisión 0049). Vale solo ese día y vive en este teléfono, por cuenta.
import { useCallback } from 'react';

import { useSaved, writeCache } from './cache';
import { useSession } from './session';

interface TimeToday {
  /** El día en que lo dijiste, YYYY-MM-DD. */
  day: string;
  minutes: number | null;
}
const key = (userId: string) => `time-today:${userId}`;

export function useTimeToday(today: string) {
  const userId = useSession().session?.user.id;
  const time = useSaved<TimeToday>(userId ? key(userId) : null);
  return {
    minutes: time?.day === today ? time.minutes : null,
    setMinutes: useCallback((minutes: number | null) => userId && writeCache(key(userId), { day: today, minutes }), [userId, today]),
  };
}
