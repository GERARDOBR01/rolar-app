// Lo que te duele ahora, para la guía: lo último que leyó Hoy con el buzón encima, así que funciona sin señal.
// Se toma al abrir la pantalla: si cambiara a medio paso a paso, los pasos se moverían de lugar.
import type { Pain } from '@rolar/core';
import { useState } from 'react';

import { readCache } from './cache';
import { dayKey } from './draft';
import { painsOf, withPending, type DayData } from './history';
import { useOutbox } from './outbox';
import { useSession } from './session';

export function usePainsNow(): Pain[] {
  const userId = useSession().session?.user.id;
  const { entries } = useOutbox();
  const [pains] = useState<Pain[]>(() => {
    const day = userId ? readCache<DayData>(dayKey(userId))?.value : null;
    return day ? painsOf(withPending(day, entries)) : [];
  });
  return pains;
}
