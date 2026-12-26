// El buzón de salida: lo que se anota sin audio (una sesión guiada o escrita, el jiu jitsu, cómo llegas) se guarda
// primero en el teléfono y se manda cuando hay señal. Sin React Native: se prueba con Vitest (outbox-steps.test.ts).
// Cada envío se puede repetir sin daño: el id lo pone el teléfono y la nube reemplaza en vez de duplicar.
import { isOffline, OFFLINE_RETRY_MS, PermanentError, wasOffline, withTimeout } from './retry';
import { backoffMs, isTime, MAX_ATTEMPTS } from './upload-steps';

export type OutboxKind = 'gym_session' | 'bjj_session' | 'checkin' | 'pain' | 'next_bjj' | 'delete' | 'user_exercise' | 'routines' | 'tournament' | 'athlete_day';

/** Cómo se llama cada cosa al hablarte de ella. Lo que no está aquí, esta versión no lo sabe mandar. */
export const OUTBOX_NAME: Record<OutboxKind, string> = {
  gym_session: 'tu sesión de gym',
  bjj_session: 'tu clase de jiu jitsu',
  checkin: 'cómo llegaste ese día',
  pain: 'lo que te duele',
  next_bjj: 'tu próximo jiu jitsu',
  delete: 'la sesión que borraste',
  user_exercise: 'tu ejercicio',
  routines: 'tus rutinas',
  tournament: 'tu torneo',
  athlete_day: 'tu peso y tu comida de ese día',
};

/**
 * Si esta versión sabe mandarlo. Lo que dejó una versión más nueva (se publicó algo y se volvió atrás) no se toca: espera a
 * que la app se actualice. Antes se daba por enviado y se borraba sin haber subido.
 */
export const isKnown = (kind: string): kind is OutboxKind => Object.hasOwn(OUTBOX_NAME, kind);
export const outboxName = (kind: string) => (isKnown(kind) ? OUTBOX_NAME[kind] : 'algo que anotaste');

export interface OutboxItem {
  /**
   * También es la llave para no duplicar: guardar otra vez con la misma llave reemplaza lo pendiente
   * (`checkin:2026-11-12` se manda una vez con lo último que dijiste ese día).
   */
  id: string;
  user_id: string;
  kind: OutboxKind;
  /** Lo que se manda, en JSON. */
  payload: string;
  /** Sube cada vez que se reemplaza: así la respuesta de un envío viejo no borra un cambio nuevo. */
  version: number;
  attempts: number;
  last_error: string | null;
  next_try_at: number;
  /** Cuándo se dejó de intentar (error sin arreglo o demasiados intentos). Null mientras se sigue intentando. */
  failed_at: number | null;
  created_at: number;
}

export interface OutboxDeps {
  /** `signal` se corta al vencer el tiempo: un envío viejo no debe llegar después de uno nuevo y pisarlo. */
  send(kind: OutboxKind, payload: unknown, signal: AbortSignal): Promise<void>;
}

export const SEND_TIMEOUT_MS = 30_000;

/**
 * Si ya toca mandarlo. Al abrir la app o volver a ella (`awake`) lo que falló por falta de señal no espera su turno: quien sale
 * del sótano del gym la abre unos segundos, y en ese momento tiene que subir.
 */
export const isDueItem = (i: OutboxItem, now: number, awake = false) => isKnown(i.kind) && i.failed_at === null && (isTime(i.next_try_at, now) || (awake && wasOffline(i.last_error)));

/** Lo nuevo que se guarda con una llave: si ya había algo pendiente con ella, lo reemplaza y empieza de cero. */
export function replaceItem(
  prev: OutboxItem | null,
  next: { id: string; user_id: string; kind: OutboxKind; payload: unknown },
  now: number,
): OutboxItem {
  return {
    id: next.id,
    user_id: next.user_id,
    kind: next.kind,
    payload: JSON.stringify(next.payload),
    version: (prev?.version ?? 0) + 1,
    attempts: 0,
    last_error: null,
    next_try_at: 0,
    failed_at: null,
    created_at: prev?.created_at ?? now,
  };
}

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * Manda una cosa del buzón. `sent: true` si la nube ya la tiene; si no, cómo quedó para el siguiente intento.
 * `transient` dice si vale la pena seguir con lo demás ahora: si falló por la red, lo demás también fallaría.
 */
export async function deliver(
  item: OutboxItem,
  deps: OutboxDeps,
  now: () => number = Date.now,
): Promise<{ sent: true } | { sent: false; item: OutboxItem; transient: boolean }> {
  const cut = new AbortController();
  try {
    await withTimeout(deps.send(item.kind, JSON.parse(item.payload), cut.signal), SEND_TIMEOUT_MS, 'Mandar a la nube');
    return { sent: true };
  } catch (e) {
    cut.abort();
    const attempts = item.attempts + 1;
    const permanent = e instanceof PermanentError;
    // Sin señal no se rinde nunca y reintenta a lo más cada minuto; otros errores, hasta MAX_ATTEMPTS.
    const offline = !permanent && isOffline(e);
    const giveUp = permanent || (!offline && attempts >= MAX_ATTEMPTS);
    const wait = offline ? Math.min(backoffMs(attempts), OFFLINE_RETRY_MS) : backoffMs(attempts);
    return {
      sent: false,
      transient: !permanent,
      item: { ...item, attempts, last_error: errText(e), next_try_at: now() + wait, failed_at: giveUp ? now() : null },
    };
  }
}
