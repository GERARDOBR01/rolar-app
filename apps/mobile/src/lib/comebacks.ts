// Los regresos de un dolor (packages/core/src/comeback.ts). Viven solo en este teléfono, por cuenta: no suben a la nube.
import type { Joint } from '@rolar/catalog';
import { COMEBACK_OFFERED, comebackAnswered, painLowered, type Comeback, type PainLevel } from '@rolar/core';
import { useCallback } from 'react';

import { readCache, useSaved, writeCache } from './cache';
import type { PainRow } from './rows';
import { useSession } from './session';

const key = (userId: string) => `comebacks:${userId}`;
const NONE: Comeback[] = [];
const read = (userId: string | undefined): Comeback[] => (userId ? (readCache<Comeback[]>(key(userId))?.value ?? []) : []);

export function useComebacks() {
  const userId = useSession().session?.user.id;
  const comebacks = useSaved<Comeback[]>(userId ? key(userId) : null) ?? NONE;
  const write = useCallback((f: (list: Comeback[]) => Comeback[]) => userId && writeCache(key(userId), f(read(userId))), [userId]);
  return {
    comebacks,
    /** Va junto con `putPain`, con la fila como estaba antes: si dolía y ya bajó, empieza el regreso. */
    lowered: useCallback((was: PainRow | undefined, to: PainLevel | 0, today: string) => COMEBACK_OFFERED && was && write((list) => painLowered(list, was, to, today)), [write]),
    answer: useCallback((joint: Joint, today: string, done: boolean) => write((list) => comebackAnswered(list, joint, today, done)), [write]),
  };
}
