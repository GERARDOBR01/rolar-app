// Las notificaciones locales de Rolar: todas se programan en el teléfono, sin servidor y sin costo.
// - «descanso»: el aviso de que terminó el descanso (con la pantalla apagada).
// - «entreno»: la notificación fija con la serie que sigue, para verla con el teléfono bloqueado.
// - «carta»: el aviso del domingo de que hay carta nueva (se apaga en Tú).
// - «gym»: el aviso opcional de los días de gym, a la hora que elijas (bienvenida o Tú). Apagado si no lo pides; tres y calla (gym-reminder.ts).
import { MAX_REMINDERS, reminderText, type GymReminder } from '@rolar/core';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

export const CHANNEL = { rest: 'descanso', workout: 'entreno', letter: 'carta', gym: 'gym' } as const;
/** La notificación fija del entreno usa siempre este id: así se reemplaza en vez de apilarse. */
export const WORKOUT_ID = 'entreno-en-curso';
export const LETTER_ID = 'carta-del-domingo';

// Con la app abierta no hace falta el aviso del descanso: ya vibra el reloj. La del entreno sí queda en la lista,
// para que esté ahí al bloquear el teléfono, pero sin asomarse arriba.
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async (n) => {
      const id = n.request.identifier;
      return { shouldShowBanner: false, shouldShowList: id === WORKOUT_ID || id === LETTER_ID, shouldPlaySound: false, shouldSetBadge: false };
    },
  });
}

/** Sin su canal, Android no enseña el aviso. Crearlo no pide permiso. */
async function gymChannel(): Promise<void> {
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(CHANNEL.gym, { name: 'Aviso de los días de gym', importance: AndroidImportance.DEFAULT });
}

let ready: Promise<boolean> | null = null;

/** Los canales de Android y el permiso, una vez. Si dices que no, todo lo demás sigue funcionando con la app abierta. */
export function prepareNotifications(): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(false);
  ready ??= (async () => {
    try {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(CHANNEL.rest, {
          name: 'Descanso entre series',
          importance: AndroidImportance.HIGH,
          vibrationPattern: [0, 400, 200, 400],
        });
        // Baja: se actualiza con cada serie y no debe sonar ni vibrar cada vez.
        await Notifications.setNotificationChannelAsync(CHANNEL.workout, { name: 'Entreno en curso', importance: AndroidImportance.LOW });
        await Notifications.setNotificationChannelAsync(CHANNEL.letter, { name: 'Carta de la semana', importance: AndroidImportance.DEFAULT });
        await gymChannel();
      }
      const now = await Notifications.getPermissionsAsync();
      if (now.granted) return true;
      if (!now.canAskAgain) return false;
      return (await Notifications.requestPermissionsAsync()).granted;
    } catch {
      return false;
    }
  })();
  return ready;
}

/** Pone (o actualiza) la notificación fija del entreno; con null la quita. */
export async function showWorkout(content: { title: string; body: string } | null): Promise<void> {
  if (Platform.OS === 'web') return;
  if (!content) return hideWorkout();
  if (!(await prepareNotifications())) return;
  try {
    await Notifications.scheduleNotificationAsync({
      identifier: WORKOUT_ID,
      content: { ...content, sticky: true, autoDismiss: false, sound: false, data: { url: '/entreno' } },
      trigger: { channelId: CHANNEL.workout },
    });
  } catch {
    // Sin la notificación el entreno sigue igual.
  }
}

export function hideWorkout(): Promise<void> {
  if (Platform.OS === 'web') return Promise.resolve();
  return Notifications.dismissNotificationAsync(WORKOUT_ID).catch(() => {});
}

/**
 * El aviso del domingo a las 7 de la tarde, cada semana. Con `on` en falso se quita. Programarlo otra vez con el mismo id
 * lo reemplaza: se puede llamar cada vez que abre la app.
 */
export async function scheduleSundayLetter(on: boolean): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(LETTER_ID);
    if (!on || !(await prepareNotifications())) return;
    await Notifications.scheduleNotificationAsync({
      identifier: LETTER_ID,
      content: { title: 'La carta de la semana', body: 'Tu semana, en pocas líneas. Está en Diario.', data: { url: '/progreso' } },
      // En expo-notifications el domingo es el día 1.
      trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: 1, hour: 19, minute: 0, channelId: CHANNEL.letter },
    });
  } catch {
    // Si no se pudo, no hay aviso: la carta sigue en Diario.
  }
}

const REST_ID = 'descanso-terminado';
let restEndsAt: number | null = null;
let working: Promise<void> = Promise.resolve();

/**
 * El aviso de que terminó el descanso, o null para quitarlo. En fila y mirando siempre lo último que se pidió: si saltas el
 * descanso mientras aún se programaba, no queda un aviso suelto.
 */
export function scheduleRest(endsAt: number | null): void {
  if (Platform.OS === 'web') return;
  restEndsAt = endsAt;
  working = working.then(async () => {
    try {
      await Notifications.cancelScheduledNotificationAsync(REST_ID);
      if (restEndsAt === null || !(await prepareNotifications()) || restEndsAt === null) return;
      await Notifications.scheduleNotificationAsync({
        identifier: REST_ID,
        content: { title: 'Descanso terminado', body: 'A la siguiente serie.' },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.max(1, Math.round((restEndsAt - Date.now()) / 1000)), channelId: CHANNEL.rest },
      });
    } catch {
      // Si no se pudo, el reloj de la pantalla sigue igual.
    }
  });
}

/** Al salir de la cuenta no queda ningún aviso suyo: ni el de los días de gym, ni la carta, ni el descanso, ni el entreno. */
export function forgetNotifications(): void {
  if (Platform.OS === 'web') return;
  scheduleRest(null);
  gymNext = [];
  working = working.then(async () => {
    await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
    await Notifications.dismissAllNotificationsAsync().catch(() => {});
  });
}

/** El aviso semanal de antes, uno por día: se repetía para siempre. Se quitan al abrir, también con el aviso apagado (decisión 0089). */
const OLD_GYM_IDS = [0, 1, 2, 3, 4, 5, 6].map((d) => `aviso-gym-${d}`);
/** Ids fijos: al recalcular se reemplazan en vez de apilarse. */
const GYM_IDS = Array.from({ length: MAX_REMINDERS }, (_, k) => `toca-gym-${k + 1}`);
let gymNext: GymReminder[] = [];

/**
 * Deja puestos justo estos avisos de gym; con ninguno, calla. En la misma fila que el borrado al salir, y gana lo último que se pidió.
 * Nunca pide permiso: eso solo lo hacen Tú y la bienvenida (`askGymPermission`). Lo llama un solo lugar: gym-reminder.ts.
 */
export function syncGymReminders(next: GymReminder[]): void {
  if (Platform.OS === 'web') return;
  gymNext = next;
  working = working.then(placeGymReminders);
}

async function placeGymReminders(): Promise<void> {
  const mine = gymNext;
  await Promise.all([...OLD_GYM_IDS, ...GYM_IDS].map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
  if (!mine.length) return;
  try {
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    await gymChannel();
    for (const [k, r] of mine.entries()) {
      // Se pidió otra cosa mientras tanto: lo que sigue en la fila quita estos.
      if (gymNext !== mine) return;
      if (r.at <= Date.now()) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: GYM_IDS[k]!,
        content: reminderText(r),
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL.gym },
      });
    }
  } catch {
    // Si no se pudo programar, no hay aviso: la app sigue igual.
  }
}

/** Al escoger una hora en Tú o en la bienvenida: pide el permiso y, si lo das, pone lo que ya tocaba. */
export async function askGymPermission(): Promise<void> {
  if (Platform.OS === 'web') return;
  // Un «no» de antes no se queda: pudiste darlo después en los ajustes del teléfono.
  if (ready && !(await ready)) ready = null;
  if (await prepareNotifications()) syncGymReminders(gymNext);
}
