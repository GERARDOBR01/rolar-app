// Qué avisos de gym quedan puestos en el teléfono (decisión 0089), con un expo-notifications de mentira.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { beforeEach, describe, expect, it, vi } from 'vitest';

interface Put {
  identifier: string;
  content: { title: string; body: string };
  trigger: { type: string; date?: number; channelId?: string };
}
const phone = { put: new Map<string, Put>(), granted: true, asked: 0 };
const saved = new Map<string, unknown>();
// Cada llamada tarda un poco: así se ve si dos recálculos se cruzan.
const slow = <T,>(f: () => T) => new Promise<T>((ok) => setTimeout(() => ok(f()), 1));
vi.mock('expo-notifications', () => ({
  AndroidImportance: {},
  SchedulableTriggerInputTypes: { WEEKLY: 'weekly', DATE: 'date', TIME_INTERVAL: 'timeInterval' },
  setNotificationHandler: () => undefined,
  setNotificationChannelAsync: () => slow(() => null),
  getPermissionsAsync: () => slow(() => ({ granted: phone.granted, canAskAgain: true })),
  requestPermissionsAsync: () => slow(() => ((phone.asked++, (phone.granted = true)), { granted: true })),
  cancelScheduledNotificationAsync: (id: string) => slow(() => void phone.put.delete(id)),
  cancelAllScheduledNotificationsAsync: () => slow(() => phone.put.clear()),
  dismissAllNotificationsAsync: () => slow(() => undefined),
  scheduleNotificationAsync: (n: Put) => slow(() => void phone.put.set(n.identifier, n)),
}));
vi.mock('react-native', () => ({ Platform: { OS: 'android' }, AppState: {} }));
vi.mock('./cache', () => ({
  readCache: (k: string) => (saved.has(k) ? { value: saved.get(k) } : null),
  writeCache: (k: string, v: unknown) => saved.set(k, v),
  useSaved: () => null,
}));
vi.mock('./draft', () => ({}));
vi.mock('./outbox', () => ({}));
vi.mock('./uploads', () => ({}));
vi.mock('./session', () => ({}));
vi.mock('./prefs', () => ({}));
const { refreshGymReminders } = await import('./gym-reminder');
const { askGymPermission, forgetNotifications } = await import('./notify');
type Sources = Parameters<typeof refreshGymReminders>[1];

const DAY = 86_400_000;
/** Mañana a mediodía, para que nada haya sonado de verdad; todos los días son de gym, a las 7 de la noche. */
const noon = new Date(Date.now() + DAY).setHours(12, 0, 0, 0);
const at = (k: number) => new Date(noon + k * DAY).setHours(19, 0, 0, 0);
const EVERY = [0, 1, 2, 3, 4, 5, 6];
const on: Sources = { prefs: { reminder: 19, gymDays: EVERY, sick: null, alarm: null }, day: null, entries: [], draft: null, audios: [] };
const prefs = (p: Partial<Sources['prefs']>): Sources => ({ ...on, prefs: { ...on.prefs, ...p } });
const today = (() => {
  const d = new Date(noon);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
})();
const sessionToday: Sources['entries'] = [
  { kind: 'gym_session', payload: { p_id: 's', p_log: { exercises: [], unknown: [] }, p_performed_at: new Date(noon - 3_600_000).toISOString(), p_source: 'manual' } },
];

const settle = () => new Promise((ok) => setTimeout(ok, 120));
const weekly = () => [...phone.put.values()].filter((n) => n.trigger.type === 'weekly');
const dates = () => [...phone.put.values()].map((n) => n.trigger.date);

beforeEach(async () => {
  await settle();
  phone.put.clear();
  saved.clear();
  Object.assign(phone, { granted: true, asked: 0 });
  // Lo que dejó puesto la versión anterior.
  for (const d of EVERY) phone.put.set(`aviso-gym-${d}`, { identifier: `aviso-gym-${d}`, content: { title: 'Hoy toca gym', body: '' }, trigger: { type: 'weekly' } });
});

describe('al actualizar', () => {
  it('encendido: 0 semanales, y tres con fecha', async () => {
    refreshGymReminders('u', on, noon);
    await settle();
    expect(weekly()).toEqual([]);
    expect([...phone.put.keys()]).toEqual(['toca-gym-1', 'toca-gym-2', 'toca-gym-3']);
    expect(dates()).toEqual([at(0), at(1), at(2)]);
    expect([...phone.put.values()].map((n) => n.trigger.type + n.trigger.channelId)).toEqual(['dategym', 'dategym', 'dategym']);
    expect([...phone.put.values()].map((n) => n.content.body.includes('último'))).toEqual([false, false, true]);
  });

  it.each([
    ['apagado', prefs({ reminder: null })],
    ['enfermo', prefs({ sick: { since: today, until: null } })],
    ['con una señal de alarma', prefs({ alarm: { day: today, kind: 'chest', level: 'now' } })],
    ['con un dolor fuerte sin señal', { ...on, entries: [{ kind: 'pain', payload: { id: 'p', joint: 'knee', level: 3, started_on: today, ended_on: null } }] } as Sources],
  ])('%s: 0 semanales y ninguno nuevo', async (_, s) => {
    refreshGymReminders('u', s, noon);
    await settle();
    expect(phone.put.size).toBe(0);
  });

  it('sin permiso tampoco queda ninguno semanal, y recalcular no lo pide', async () => {
    phone.granted = false;
    for (let k = 0; k < 3; k++) refreshGymReminders('u', on, noon);
    await settle();
    expect(phone.put.size).toBe(0);
    expect(phone.asked).toBe(0);
  });
});

it('al escoger la hora se pide el permiso, y al darlo quedan puestos', async () => {
  phone.granted = false;
  refreshGymReminders('u', on, noon);
  await askGymPermission();
  await settle();
  expect(phone.asked).toBe(1);
  expect(dates()).toEqual([at(0), at(1), at(2)]);
});

describe('el de hoy se quita', () => {
  it.each([
    ['con el gym guardado sin señal', { ...on, entries: sessionToday }],
    ['al abrir la hoja', { ...on, draft: { started_at: new Date(noon).toISOString() } }],
    ['con un audio que aún no sube', { ...on, audios: [{ recorded_at: new Date(noon).toISOString() }] }],
  ])('%s', async (_, s) => {
    refreshGymReminders('u', on, noon);
    await settle();
    expect(dates()).toContain(at(0));
    refreshGymReminders('u', s as Sources, noon);
    await settle();
    expect(phone.put.size).toBeGreaterThan(0);
    expect(dates()).not.toContain(at(0));
  });
});

describe('en fila, y gana lo último', () => {
  it('varios cambios seguidos dejan solo los del último', async () => {
    refreshGymReminders('u', on, noon);
    refreshGymReminders('u', prefs({ reminder: null }), noon);
    refreshGymReminders('u', prefs({ reminder: 20 }), noon);
    await settle();
    expect(dates()).toEqual([0, 1, 2].map((k) => at(k) + 3_600_000));
  });

  it('al salir de la cuenta no queda ninguno, aunque se estuvieran poniendo', async () => {
    refreshGymReminders('u', on, noon);
    await new Promise((ok) => setTimeout(ok, 4));
    forgetNotifications();
    await settle();
    expect(phone.put.size).toBe(0);
  });
});

it('solo hay un lugar que los pone, y solo Tú y la bienvenida piden el permiso', () => {
  const src = fileURLToPath(new URL('..', import.meta.url));
  const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f)).map((f) => ({ f: f.replaceAll('\\', '/'), s: readFileSync(`${src}/${f}`, 'utf8') }));
  const using = (re: RegExp) => files.filter(({ s }) => re.test(s)).map(({ f }) => f).sort();
  expect(using(/syncGymReminders\(/)).toEqual(['lib/gym-reminder.ts', 'lib/notify.ts']);
  expect(using(/useGymReminders\(\)/)).toEqual(['app/_layout.tsx', 'lib/gym-reminder.ts']);
  expect(using(/askGymPermission\(\)/)).toEqual(['app/(tabs)/tu.tsx', 'app/bienvenida.tsx', 'lib/notify.ts']);
  expect(files.some(({ s }) => s.includes('scheduleGymReminders'))).toBe(false);
});
