// Lo que te duele y lo que traes cargado ahora, para la guía: lo último que leyó Hoy con el buzón encima, así que funciona sin señal.
// Se toma al abrir la pantalla: si cambiara a medio paso a paso, los pasos se moverían de lugar.
import { bodyParts, loadedParts, type Pain, type Part } from '@rolar/core';
import { useState } from 'react';

import { readCache } from './cache';
import { dayKey } from './draft';
import { activitiesOf, painsOf, withPending, type DayData } from './history';
import { useOutbox } from './outbox';
import { useSession } from './session';

export interface BodyNow {
  pains: Pain[];
  /** Lo que ya no está fresco, de más a menos (decisión 0052). */
  loaded: Part[];
}

export function useBodyNow(): BodyNow {
  const userId = useSession().session?.user.id;
  const { entries } = useOutbox();
  const [body] = useState<BodyNow>(() => {
    const day = userId ? readCache<DayData>(dayKey(userId))?.value : null;
    if (!day) return { pains: [], loaded: [] };
    const data = withPending(day, entries);
    return { pains: painsOf(data), loaded: loadedParts(bodyParts(activitiesOf(data), Date.now())) };
  });
  return body;
}
