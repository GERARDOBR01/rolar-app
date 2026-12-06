// Tus días de atleta (decisión 0030): lo que mediste y lo que comiste, por día. Como tus rutinas, el teléfono manda: cada
// cambio se guarda aquí al momento y el buzón sube ese día. Al abrir la app se leen los de la nube y se juntan día por
// día (mergeAthleteDays en core): gana lo más nuevo, salvo lo que aún espera en el buzón.
import { addDays, localDate, mergeAthleteDays, type AthleteDay, type BodyEntry, type FoodEntry } from '@rolar/core';
import { useCallback, useEffect, useRef, useState } from 'react';

import { readCache, subscribe, writeCache } from './cache';
import { useOutbox } from './outbox';
import { useSession } from './session';
import { supabase, timeoutSignal } from './supabase';

const key = (userId: string) => `athlete-days:${userId}`;
/** Cuántos días se traen de la nube: un año y algo, lo que enseñan las gráficas. */
const CLOUD_DAYS = 400;
const outboxKey = (day: string) => `atleta:${day}`;

export const readAthleteDays = (userId: string | undefined): AthleteDay[] => (userId ? (readCache<AthleteDay[]>(key(userId))?.value ?? []) : []);

let upload: ((userId: string, d: AthleteDay) => void) | null = null;

function write(userId: string, days: AthleteDay[]) {
  writeCache(key(userId), [...days].sort((a, b) => (a.day < b.day ? -1 : 1)));
}

/** Cambia un día aquí mismo y lo manda al buzón. Un día que queda vacío se guarda vacío (así se borra en la nube). */
function change(userId: string, day: string, f: (d: AthleteDay) => AthleteDay): AthleteDay {
  const list = readAthleteDays(userId);
  const before = list.find((d) => d.day === day) ?? { day, body: {}, food: {}, updated_at: '' };
  const next = { ...f(before), day, updated_at: new Date().toISOString() };
  write(userId, [...list.filter((d) => d.day !== day), next]);
  upload?.(userId, next);
  return next;
}

/** Lee tus días de la nube una vez por sesión y deja que cada cambio suba por el buzón. Va una vez, en _layout. */
export function useAthleteSync() {
  const userId = useSession().session?.user.id;
  const outbox = useOutbox();
  const outboxRef = useRef(outbox);
  useEffect(() => {
    outboxRef.current = outbox;
  });

  useEffect(() => {
    if (!userId) return;
    upload = (uid, d) => {
      if (uid === userId) outboxRef.current.put('athlete_day', outboxKey(d.day), d);
    };
    let cancelled = false;
    (async () => {
      const since = addDays(localDate(new Date()), -CLOUD_DAYS);
      const { data, error } = await supabase
        .from('athlete_days')
        .select('day, body, food, updated_at')
        .gte('day', since)
        .order('day', { ascending: true })
        .abortSignal(timeoutSignal());
      if (cancelled || error) return;
      const waiting = new Set(outboxRef.current.entries.filter((e) => e.kind === 'athlete_day').map((e) => (e.payload as AthleteDay).day));
      const { days, push } = mergeAthleteDays(readAthleteDays(userId), (data ?? []) as AthleteDay[], waiting, since);
      write(userId, days);
      for (const d of push) outboxRef.current.put('athlete_day', outboxKey(d.day), d);
    })();
    return () => {
      cancelled = true;
      upload = null;
    };
  }, [userId]);
}

export interface AthleteDaysState {
  days: AthleteDay[];
  /** Junta lo medido con lo de ese día; `undefined` en un campo lo quita. */
  putBody: (day: string, patch: Partial<Record<keyof BodyEntry, number | undefined>>) => void;
  putFood: (day: string, food: FoodEntry) => void;
}

export function useAthleteDays(): AthleteDaysState {
  const userId = useSession().session?.user.id;
  const [read, setRead] = useState(() => ({ userId, days: readAthleteDays(userId) }));
  // Otra cuenta: se lee al pintar (no en un efecto, para no pintar dos veces).
  if (read.userId !== userId) setRead({ userId, days: readAthleteDays(userId) });
  const days = read.days;
  useEffect(() => {
    if (!userId) return;
    return subscribe(key(userId), () => setRead({ userId, days: readAthleteDays(userId) }));
  }, [userId]);
  const putBody = useCallback(
    (day: string, patch: Partial<Record<keyof BodyEntry, number | undefined>>) => {
      if (!userId) return;
      change(userId, day, (d) => {
        const body: Record<string, number> = { ...d.body } as Record<string, number>;
        for (const [k, v] of Object.entries(patch)) {
          if (v === undefined || !Number.isFinite(v)) delete body[k];
          else body[k] = v;
        }
        return { ...d, body };
      });
    },
    [userId],
  );
  const putFood = useCallback(
    (day: string, food: FoodEntry) => {
      if (!userId) return;
      change(userId, day, (d) => ({ ...d, food }));
    },
    [userId],
  );
  return { days, putBody, putFood };
}
