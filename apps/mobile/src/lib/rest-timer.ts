// El descanso entre series. Arranca al marcar una serie; con la pantalla encendida se ve el reloj y vibra al terminar.
// Con la pantalla apagada avisa una notificación local programada en el teléfono: sin servidor y sin costo.
// Vive fuera de la pantalla (decisión 0075): si sales a ver otra cosa, o si Android cierra la app, sigue contando y avisa.
// Cuánto dura sale de packages/core (restSeconds) o de lo que elegiste en Tú.
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useState } from 'react';
import { Platform, Vibration } from 'react-native';

import { restLeft } from '@rolar/core';

import { clearCache, readCache, useSaved, writeCache } from './cache';
import { scheduleRest } from './notify';

interface Rest {
  endsAt: number;
  total: number;
}
const key = (userId: string) => `descanso:${userId}`;

let alarm: ReturnType<typeof setTimeout> | null = null;

function buzz() {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  if (Platform.OS === 'android') Vibration.vibrate([0, 300, 150, 300]);
}

/** Vibra al terminar con la app abierta, en la pantalla que sea. */
function arm(endsAt: number | null) {
  if (alarm) clearTimeout(alarm);
  alarm = null;
  if (endsAt === null) return;
  alarm = setTimeout(() => {
    alarm = null;
    // Si la app estuvo en segundo plano, ya avisó la notificación: no se vibra tarde.
    if (Date.now() - endsAt < 3000) buzz();
  }, Math.max(0, endsAt - Date.now()));
}

/** Al salir de la cuenta: que no vibre después. */
export const stopAlarm = () => arm(null);

function setRest(userId: string, rest: Rest) {
  writeCache(key(userId), rest);
  arm(rest.endsAt);
  scheduleRest(rest.endsAt);
}

/** Se acaba el descanso: al saltarlo, al guardar o descartar el entreno y al salir de la cuenta. */
export function endRest(userId: string) {
  if (readCache(key(userId))) clearCache(key(userId));
  arm(null);
  scheduleRest(null);
}

export interface RestTimer {
  running: boolean;
  /** Segundos que faltan. */
  left: number;
  /** Segundos con que empezó, para la barra. */
  total: number;
  /** Cuándo termina (ms), o null si no hay descanso. */
  endsAt: number | null;
  start(seconds: number): void;
  /** Suma o resta segundos (−15, +15). */
  add(seconds: number): void;
  skip(): void;
}

export function useRestTimer(userId: string): RestTimer {
  const saved = useSaved<Rest>(key(userId));
  const [now, setNow] = useState(() => Date.now());
  const rest = saved && saved.endsAt > now ? saved : null;
  const endsAt = rest?.endsAt ?? null;

  useEffect(() => {
    if (endsAt === null) return;
    // Al volver con la app recién abierta, el que vibra ya no estaba.
    if (!alarm) arm(endsAt);
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [endsAt]);

  const start = useCallback(
    (seconds: number) => {
      const n = Date.now();
      setNow(n);
      setRest(userId, { endsAt: n + seconds * 1000, total: seconds });
    },
    [userId],
  );

  const add = useCallback(
    (seconds: number) => {
      if (!rest) return;
      const next = Math.max(Date.now() + 1000, rest.endsAt + seconds * 1000);
      setRest(userId, { endsAt: next, total: Math.max(rest.total, Math.ceil((next - Date.now()) / 1000)) });
    },
    [rest, userId],
  );

  const skip = useCallback(() => endRest(userId), [userId]);

  return { running: !!rest, left: rest ? restLeft(rest.endsAt, now) : 0, total: rest?.total ?? 0, endsAt, start, add, skip };
}
