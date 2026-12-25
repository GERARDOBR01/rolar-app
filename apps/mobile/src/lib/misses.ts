// Lo que dijiste con «No me tocaba» (packages/core/src/misses.ts). Vive solo en este teléfono, por cuenta: no sube a la nube.
import { addMiss, type Miss } from '@rolar/core';
import { useCallback, useEffect, useState } from 'react';

import { readCache, subscribe, writeCache } from './cache';
import { useSession } from './session';

const key = (userId: string) => `misses:${userId}`;

export const readMisses = (userId: string | undefined): Miss[] => (userId ? (readCache<Miss[]>(key(userId))?.value ?? []) : []);

export function useMisses() {
  const userId = useSession().session?.user.id;
  const [state, setState] = useState(() => ({ userId, misses: readMisses(userId) }));
  // Otra cuenta: se empieza de lo suyo.
  if (state.userId !== userId) setState({ userId, misses: readMisses(userId) });
  useEffect(() => (userId ? subscribe(key(userId), () => setState({ userId, misses: readMisses(userId) })) : undefined), [userId]);
  const write = useCallback((f: (list: Miss[]) => Miss[]) => userId && writeCache(key(userId), f(readMisses(userId))), [userId]);
  return {
    misses: state.misses,
    add: useCallback((m: Miss) => write((list) => addMiss(list, m)), [write]),
    undo: useCallback((day: string) => write((list) => list.filter((m) => m.day !== day)), [write]),
    clear: useCallback(() => write(() => []), [write]),
  };
}
