// El aviso de los días de gym (decisión 0089): tus próximos tres días de gym, a tu hora, y luego silencio hasta que anotes gym. Se cuentan
// desde un ancla (tu último gym o el último cambio del aviso), no desde hoy: abrir la app no los rearma. Aquí se decide cuáles tocan; el
// teléfono solo los programa (apps/mobile/src/lib/gym-reminder.ts). Puro: fechas locales y la hora que le pasen.
import { dateOf, type Activity } from './activity';
import type { DayAlarm } from './alarm';
import { campFor } from './camp';
import { addDays, localDate, weekday } from './dates';
import type { Pain } from './health';
import { gymWeekDone, painStops } from './recommend';
import type { Sick } from './sick';

/** Después de tantos sin que anotes gym, silencio. */
export const MAX_REMINDERS = 3;

export interface GymReminder {
  /** Cuándo suena, en milisegundos. */
  at: number;
  /** El tercero: dice que es el último. */
  last: boolean;
}

/** Lo que el teléfono recuerda de una vez a otra. No sube a la nube. */
export interface ReminderState {
  /** Tus días y tu hora; null, apagado. Si cambia, se empieza a contar otra vez. */
  plan: string | null;
  /** El ancla que pusiste tú: cuándo lo encendiste, lo cambiaste o sanaste (ms). La otra es tu último gym. */
  since: number;
  /** Enfermo o con un dolor fuerte: al sanar se empieza a contar otra vez. */
  ill: boolean;
  /** Los que ya sonaron desde el ancla y los que siguen. Nunca más de tres. */
  notices: GymReminder[];
}

export interface ReminderInput {
  now: number;
  /** Null: sin aviso. */
  hour: number | null;
  /** 0 = domingo. */
  gymDays: number[] | null;
  /** Lo anotado, también lo que espera en el buzón. */
  activities: Activity[];
  pains: Pain[];
  sick?: Sick | null;
  alarm?: DayAlarm | null;
  tournamentOn?: string | null;
  /** Hoy ya empezaste un entreno (mirar la hoja temprano no cuenta) o contaste una sesión que aún no se revisa: el de hoy sobra. */
  startedToday?: boolean;
}

/** Hasta dónde se buscan los tres: con un día por semana y semanas saltadas, sobra. */
const LOOK_AHEAD = 60;

const atHour = (day: string, hour: number): number => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d, hour).getTime();
};

/** Los avisos que tocan, a partir de lo que el teléfono recordaba. Llamarla de más no cambia nada. */
export function gymReminders(before: ReminderState | null, i: ReminderInput): ReminderState {
  const { now, hour, activities } = i;
  const days = [...new Set(i.gymDays ?? [])].sort();
  const ill = !!(i.sick && i.sick.until === null) || i.pains.some((p) => p.level >= 3) || painStops(i.pains);
  if (hour === null || !days.length) return { plan: null, since: now, ill, notices: [] };

  const plan = `${hour}|${days.join()}`;
  const again = !before || before.plan !== plan || (before.ill && !ill);
  // Con el reloj del teléfono adelantado y luego corregido, el ancla no se queda en el futuro.
  const since = again ? now : Math.min(before.since, now);
  const today = localDate(new Date(now));
  const dates = (type: Activity['type']) => activities.filter((a) => a.type === type).map(dateOf).filter((d) => d <= today);
  const lastGym = dates('gym').sort().at(-1) ?? '';
  const mat = new Set(dates('bjj'));
  const dayOf = (n: GymReminder) => localDate(new Date(n.at));

  const notices = again ? [] : before.notices.filter((n) => n.at <= now && n.at >= since && dayOf(n) > lastGym);
  const state = { plan, since, ill, notices };
  if (ill || i.alarm?.day === today) return state;

  const sent = new Set(notices.map(dayOf));
  for (let k = 0; k < LOOK_AHEAD && notices.length < MAX_REMINDERS; k++) {
    const day = addDays(today, k);
    const at = atHour(day, hour);
    if (!days.includes(weekday(day)) || at <= now || day <= lastGym || sent.has(day)) continue;
    if (k === 0 && i.startedToday) continue;
    // Si Hoy va a decir que ya cumpliste la semana, no se contradice.
    if (gymWeekDone(activities, day, days, i.tournamentOn)) continue;
    // El día del torneo y los de antes, Hoy manda a descansar del gym.
    if (campFor(day, i.tournamentOn)?.phase === 'fight') continue;
    const last = notices.length === MAX_REMINDERS - 1;
    // Quien rodó ayer no se ha ido: «vuelve» espera al siguiente día de gym.
    if (last && mat.has(addDays(day, -1))) continue;
    notices.push({ at, last });
  }
  return state;
}

/** Lo que dice. Se lee con el teléfono bloqueado: ni días que llevas sin ir ni nada de salud. */
export const reminderText = (r: Pick<GymReminder, 'last'>): { title: string; body: string } => ({
  title: 'Hoy toca gym',
  body: r.last ? 'Vuelve cuando puedas. Es el último aviso hasta tu próximo gym.' : 'Tu hoja se acomoda a cómo llegues.',
});
