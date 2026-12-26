// Tu historia (hasta un año) para Tu año y Tus rolas: lo que ya está en el teléfono al instante, con el buzón encima, y lo
// nuevo por detrás. Null mientras no se sabe: decir «no hay nada anotado» sin haber leído asusta a quien sí anotó.
import type { Activity } from '@rolar/core';
import { useCallback, useMemo } from 'react';

import { useOnAwake } from './awake';
import { useCached } from './cache';
import { historyKey } from './draft';
import { activitiesOf, fetchHistory, historyWithPending } from './history';
import { useOutbox } from './outbox';
import { useSession } from './session';

export function useYear(): { activities: Activity[] | null; error: string | null } {
  const userId = useSession().session?.user.id;
  const { entries } = useOutbox();
  const { data, error, reload } = useCached(userId ? historyKey(userId) : null, fetchHistory);
  useOnAwake(useCallback(() => void reload(), [reload]));
  const activities = useMemo(() => (data ? activitiesOf(historyWithPending(data, entries)) : null), [data, entries]);
  return { activities, error };
}
