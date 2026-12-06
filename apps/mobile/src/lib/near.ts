// Qué tan cerca está hoy el tapete, con lo último guardado en el teléfono: de ahí sale el color del día
// (packages/core/src/mat.ts y toneOf en theme.ts). Para lo que no carga el día por su cuenta: la barra y el entreno.
import { addDays, localDate, matDays, nearness, scheduledBjj } from '@rolar/core';

import { readCache } from './cache';
import { dayKey } from './draft';
import { activitiesOf, withPending, type DayData, type OutboxEntry } from './history';
import { readPrefs } from './prefs';

export function nearToday(userId: string, entries: OutboxEntry[]): number {
  const day = readCache<DayData>(dayKey(userId))?.value;
  const data = day ? withPending(day, entries) : null;
  const prefs = readPrefs(userId);
  const today = localDate(new Date());
  const activities = data ? activitiesOf(data) : [];
  const nextBjj = scheduledBjj(data?.nextBjj ?? null, prefs.bjj, activities, today);
  return nearness(today, matDays(activities, { nextBjj, schedule: prefs.bjj }, today, addDays(today, -2), addDays(today, 2)));
}
