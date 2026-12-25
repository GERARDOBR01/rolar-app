// Los regresos de un dolor (packages/core/src/comeback.ts). Viven solo en este teléfono, por cuenta: no suben a la nube.
import type { Joint } from '@rolar/catalog';
import { comebackAnswered, painLowered, type Comeback, type PainLevel } from '@rolar/core';
import { useCallback, useEffect, useState } from 'react';

import { readCache, subscribe, writeCache } from './cache';
import type { PainRow } from './rows';
import { useSession } from './session';

const key = (userId: string) => `comebacks:${userId}`;
const read = (userId: string | undefined): Comeback[] => (userId ? (readCache<Comeback[]>(key(userId))?.value ?? []) : []);

export function useComebacks() {
  const userId = useSession().session?.user.id;
  const [state, setState] = useState(() => ({ userId, comebacks: read(userId) }));
  // Otra cuenta: se empieza de lo suyo.
  if (state.userId !== userId) setState({ userId, comebacks: read(userId) });
  useEffect(() => (userId ? subscribe(key(userId), () => setState({ userId, comebacks: read(userId) })) : undefined), [userId]);
  const write = useCallback((f: (list: Comeback[]) => Comeback[]) => userId && writeCache(key(userId), f(read(userId))), [userId]);
  return {
    comebacks: state.comebacks,
    /** Va junto con `putPain`, con la fila como estaba antes: si dolía y ya bajó, empieza el regreso. */
    lowered: useCallback((was: PainRow | undefined, to: PainLevel | 0, today: string) => was && write((list) => painLowered(list, was, to, today)), [write]),
    answer: useCallback((joint: Joint, today: string, done: boolean) => write((list) => comebackAnswered(list, joint, today, done)), [write]),
  };
}
