// La intención que escogiste para tu clase (packages/core/src/intention.ts). Vive en este teléfono, por cuenta, hasta que
// anotas la clase: ahí pasa a su nota y sube con ella.
import type { ChosenIntention } from '@rolar/core';
import { useCallback, useEffect, useState } from 'react';

import { readCache, subscribe, writeCache } from './cache';
import { useSession } from './session';

const key = (userId: string) => `intention:${userId}`;
export const readIntention = (userId: string | undefined): ChosenIntention | null => (userId ? (readCache<ChosenIntention>(key(userId))?.value ?? null) : null);

export function useIntention() {
  const userId = useSession().session?.user.id;
  const [state, setState] = useState(() => ({ userId, chosen: readIntention(userId) }));
  // Otra cuenta: se empieza de lo suyo.
  if (state.userId !== userId) setState({ userId, chosen: readIntention(userId) });
  useEffect(() => (userId ? subscribe(key(userId), () => setState({ userId, chosen: readIntention(userId) })) : undefined), [userId]);
  return {
    chosen: state.chosen,
    choose: useCallback((text: string) => userId && writeCache(key(userId), { text: text.trim(), at: new Date().toISOString() }), [userId]),
  };
}
