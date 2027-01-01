// Avisos mínimos de salud: uno a la vez, sin alarma ni culpa (docs/ESENCIA.md). Rolar no diagnostica: cuando algo
// dura o duele fuerte, sugiere que lo vea un profesional.
import type { Joint } from '@rolar/catalog';

import { dateOf, newestFirst, streakDays, type Activity } from './activity';
import { JOINT } from './body';
import { daysBetween } from './dates';
import { assumedGymRpe, bjjDefaults, loadMinutes } from './fatigue';
import { acuteChronicRatio, sessionLoad } from './load';

/** 1: molestia. 2: duele (no se carga hoy). 3: dolor fuerte. */
export type PainLevel = 1 | 2 | 3;

export interface Pain {
  joint: Joint;
  level: PainLevel;
  /** Desde cuándo, YYYY-MM-DD. */
  since: string;
  /** El último día en que dijiste que sigue (YYYY-MM-DD). Sin esto, solo se sabe del día en que lo anotaste. */
  checked?: string | null;
}

/**
 * Cada cuántos días se pregunta si un dolor sigue. Un dolor se anota una vez y se queda hasta que lo quitas; sin esto,
 * a la semana Rolar decía «Llevas 8 días con la espalda así» aunque solo lo hubieras dicho un día.
 */
export const PAIN_RECHECK_DAYS = 3;

/** El último día en que se supo que dolía: cuando lo anotaste o cuando dijiste que sigue. */
export const painLastKnown = (p: { since: string; checked?: string | null }): string =>
  p.checked && p.checked > p.since ? p.checked : p.since;

/** Si hace rato que no se sabe de ese dolor y toca preguntar «¿Sigue?». Mientras no contestes, se sigue cuidando. */
export const painUnsure = (p: { since: string; checked?: string | null }, today: string): boolean =>
  daysBetween(painLastKnown(p), today) >= PAIN_RECHECK_DAYS;

export const PAIN_LEVEL_NAME: Record<PainLevel, string> = { 1: 'Molestia', 2: 'Duele', 3: 'Fuerte' };

/** Las articulaciones que hoy no se cargan: las que duelen o duelen fuerte. Con una molestia se entrena igual. */
export const avoidedJoints = (pains: Pain[]) => new Set(pains.filter((p) => p.level >= 2).map((p) => p.joint));

/** El esfuerzo de una sesión: el que se dijo o, en jiu jitsu, el típico de su tipo. En gym, si no se dijo, no se supone. */
function effort(a: Activity): number | undefined {
  return a.rpe ?? (a.type === 'bjj' ? bjjDefaults(a.kind).rpe : undefined);
}

/**
 * Días de historia que hacen falta para comparar una semana con las anteriores. Los mismos 28 en que se reparte la cuenta: con
 * menos, los días en que aún no usabas la app contaban como descanso y la semana salía inflada.
 */
const MIN_HISTORY_DAYS = 28;
const GYM_MINUTES = 60;

/** Desde cuántos días sin nada es una pausa (lo mismo que COMEBACK_DAYS en recommend.ts, que importa de aquí), y hasta cuántos lo de antes sigue siendo tu costumbre. */
const PAUSE_DAYS = 14;
const LONG_PAUSE_DAYS = 62;

/** Lo mismo, con las pausas quitadas: lo de antes se recorre para quedar a un día de lo que siguió. */
function withoutPauses(activities: Activity[], today: string): Activity[] {
  let shift = 0;
  let later = today;
  return newestFirst(activities).map((a, k) => {
    const date = dateOf(a);
    const gap = daysBetween(date, later);
    // Lo que va de la última vez a hoy no se toca: esa pausa todavía no termina.
    if (k && gap >= PAUSE_DAYS && gap <= LONG_PAUSE_DAYS) shift += gap - 1;
    later = date;
    return shift ? { ...a, at: new Date(Date.parse(a.at) + shift * 86_400_000).toISOString() } : a;
  });
}

/** La última semana cargó mucho más que tu costumbre (1.5 veces el promedio de 28 días). Es una señal para aflojar, no un riesgo de lesión: eso no lo predice. */
export function loadSpike(activities: Activity[], today: string): boolean {
  // Una pausa de dos semanas o más no es tu costumbre: se salta, y la semana de regreso se compara con las de antes. Si no, volver a lo de
  // siempre contaba como un salto y salían dos semanas suaves, con «La próxima, normal» por delante (decisión 0092).
  const moved = withoutPauses(activities, today);
  if (!moved.some((a) => daysBetween(dateOf(a), today) >= MIN_HISTORY_DAYS)) return false;
  const days = moved.map((a) => {
    const d = a.type === 'bjj' ? bjjDefaults(a.kind) : { rpe: assumedGymRpe(a), minutes: GYM_MINUTES };
    return { date: dateOf(a), load: sessionLoad(a.type === 'bjj' ? loadMinutes(a.kind, a.minutes ?? d.minutes) : (a.minutes ?? d.minutes), a.rpe ?? d.rpe) };
  });
  const ratio = acuteChronicRatio(days, today);
  return ratio !== null && ratio >= 1.5;
}

/** Las dos últimas sesiones, en los últimos días, fueron al 9 o más. */
export function hardInARow(activities: Activity[], today: string): boolean {
  const [a, b] = newestFirst(activities);
  if (!a || !b || daysBetween(dateOf(b), today) > 3) return false;
  return (effort(a) ?? 0) >= 9 && (effort(b) ?? 0) >= 9;
}

/** Desde cuándo duele: el número de días, contando hoy. */
const painDays = (p: Pain, today: string) => daysBetween(p.since, today) + 1;

export interface HealthContext {
  activities: Activity[];
  pains: Pain[];
  today: string;
}

/** El aviso más importante de hoy, o null. Uno solo: el resto se dice otro día si sigue igual. */
export function healthNotice({ activities, pains, today }: HealthContext): string | null {
  const strong = pains.find((p) => p.level === 3);
  if (strong) {
    const j = JOINT[strong.joint];
    return `Dolor fuerte en ${j.the}: hoy nada que ${j.it} cargue. Si no mejora en unos días, que lo vea un profesional.`;
  }
  // Solo lo que sabes que sigue: un dolor que no confirmas no suma días (lo pregunta Hoy).
  const lasting = pains.filter((p) => !painUnsure(p, today) && painDays(p, today) >= 7).sort((a, b) => a.since.localeCompare(b.since))[0];
  if (lasting) return `Llevas ${painDays(lasting, today)} días con ${JOINT[lasting.joint].the} así. Vale la pena que lo vea un profesional.`;
  if (loadSpike(activities, today)) return 'Esta semana cargaste bastante más que en las anteriores. Conviene una sesión suave.';
  if (hardInARow(activities, today)) return 'Tus dos últimas sesiones fueron al 9 o más. Hoy conviene bajar.';
  const streak = streakDays(activities, today);
  if (streak >= 6) return `${streak} días seguidos entrenando. El descanso también es parte del oficio.`;
  return null;
}
