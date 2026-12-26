// Los pasos de la cola de subida, sin React Native: se prueban con Vitest (upload-steps.test.ts).
// Un audio grabado nunca se pierde: queda en el teléfono hasta que la nube lo tiene y lo procesó.
// Cada paso se puede repetir sin daño (el id lo pone el teléfono), así que reintentar siempre es seguro.
import { isOffline, OFFLINE_RETRY_MS, PermanentError, withTimeout } from './retry';

export type Step = 'upload' | 'record' | 'parse' | 'done';

export interface Upload {
  /** Es también el id de la fila en `recordings`. */
  id: string;
  user_id: string;
  file_uri: string;
  mime: string;
  duration_s: number | null;
  /** ISO 8601: cuándo se grabó (la sesión queda con esta fecha). */
  recorded_at: string;
  step: Step;
  parse_id: string | null;
  attempts: number;
  last_error: string | null;
  /** Milisegundos epoch: antes de esto no se reintenta. */
  next_try_at: number;
  /**
   * Milisegundos epoch: cuándo se dejó de intentar, porque el error no tiene arreglo o falló demasiadas veces.
   * El audio sigue en el teléfono: Hoy ofrece reintentar o descartar. Null mientras se sigue intentando.
   */
  failed_at: number | null;
  created_at: number;
}

export interface StepDeps {
  readAudio(uri: string): Promise<ArrayBuffer>;
  /** 'exists' si ya estaba subido (un intento anterior llegó, pero no la respuesta). */
  uploadAudio(path: string, data: ArrayBuffer, mime: string): Promise<'ok' | 'exists'>;
  insertRecording(row: { id: string; storage_path: string; mime: string; duration_s: number | null; recorded_at: string }): Promise<'ok' | 'exists'>;
  /** Llama a la Edge Function parse-recording y devuelve el id de la fila de `parses`. */
  parse(recordingId: string): Promise<{ id: string }>;
}

/**
 * Tiempo máximo de cada paso. Una llamada colgada no puede trabar la cola: al vencer cuenta como un intento fallido.
 * Interpretar tarda más porque pasa por el oído y el cerebro, con sus respaldos.
 */
export const STEP_TIMEOUT_MS = { upload: 60_000, record: 30_000, parse: 120_000 } as const;

/** Con la espera de `backoffMs`, unos 70 minutos de intentos con la app abierta. */
export const MAX_ATTEMPTS = 12;

const EXT: Record<string, string> = { 'audio/mp4': 'm4a', 'audio/m4a': 'm4a', 'audio/aac': 'aac', 'audio/webm': 'webm', 'audio/ogg': 'ogg' };

export const storagePath = (u: Pick<Upload, 'user_id' | 'id' | 'mime'>) => `${u.user_id}/${u.id}.${EXT[u.mime] ?? 'm4a'}`;

const MAX_WAIT_MS = 10 * 60_000;

/** Espera antes del siguiente intento: 5 s, 10 s, 20 s… hasta 10 minutos. */
export function backoffMs(attempts: number): number {
  return Math.min(5_000 * 2 ** Math.max(0, attempts - 1), MAX_WAIT_MS);
}

/**
 * Si ya toca intentar. Una espera más larga que la máxima solo pasa si el reloj del teléfono estaba adelantado y se
 * corrigió: se intenta ya, en vez de esperar a esa hora (lo encontró outbox-random.test.ts).
 */
export const isTime = (nextTryAt: number, now: number) => nextTryAt <= now || nextTryAt - now > MAX_WAIT_MS;

/**
 * Si ya toca seguir con un audio. Al abrir la app (`awake`) no espera turno lo que falló sin señal; lo que solo tardó sí, para
 * no pedirle a la IA lo mismo cada vez que abres.
 */
export const isDue = (u: Upload, now: number, awake = false) =>
  u.step !== 'done' && u.failed_at === null && (isTime(u.next_try_at, now) || (awake && !!u.last_error && isOffline(u.last_error)));

/** Volver a intentar un audio que se había dejado: empieza de cero la cuenta, desde el paso donde se quedó. */
export const retry = (u: Upload): Upload => ({ ...u, attempts: 0, last_error: null, next_try_at: 0, failed_at: null });

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * Avanza un audio por los pasos que le faltan. Devuelve cómo quedó: `done` si terminó; si un paso falla, se queda en
 * ese paso con el error y la hora del siguiente intento. Lo ya hecho no se repite. Si el error no tiene arreglo
 * (`PermanentError`) o ya falló `MAX_ATTEMPTS` veces, se deja de intentar (`failed_at`).
 */
export async function advance(u: Upload, deps: StepDeps, now: () => number = Date.now): Promise<Upload> {
  let cur = { ...u };
  try {
    if (cur.step === 'upload') {
      const data = await deps.readAudio(cur.file_uri);
      if (data.byteLength === 0) throw new PermanentError('El audio está vacío en el teléfono.');
      await withTimeout(deps.uploadAudio(storagePath(cur), data, cur.mime), STEP_TIMEOUT_MS.upload, 'Subir el audio');
      cur = { ...cur, step: 'record' };
    }
    if (cur.step === 'record') {
      const row = { id: cur.id, storage_path: storagePath(cur), mime: cur.mime, duration_s: cur.duration_s, recorded_at: cur.recorded_at };
      await withTimeout(deps.insertRecording(row), STEP_TIMEOUT_MS.record, 'Guardar la grabación');
      cur = { ...cur, step: 'parse' };
    }
    if (cur.step === 'parse') {
      const parse = await withTimeout(deps.parse(cur.id), STEP_TIMEOUT_MS.parse, 'Interpretar');
      cur = { ...cur, step: 'done', parse_id: parse.id };
    }
    return { ...cur, last_error: null };
  } catch (e) {
    const attempts = cur.attempts + 1;
    // Sin señal no se rinde nunca (el audio ya está en el teléfono) y reintenta a lo más cada minuto.
    const offline = !(e instanceof PermanentError) && isOffline(e);
    const giveUp = e instanceof PermanentError || (!offline && attempts >= MAX_ATTEMPTS);
    const wait = offline ? Math.min(backoffMs(attempts), OFFLINE_RETRY_MS) : backoffMs(attempts);
    return { ...cur, attempts, last_error: errText(e), next_try_at: now() + wait, failed_at: giveUp ? now() : null };
  }
}

const DOING = { upload: 'Subiendo el audio', record: 'Guardando la grabación', parse: 'Interpretando', done: 'Listo' };

/** En palabras, qué está haciendo un audio de la cola. */
export function describe(u: Upload, now: number): string {
  if (u.failed_at !== null) return `No se pudo terminar: ${u.last_error}`;
  const what = DOING[u.step];
  if (!u.last_error) return `${what}…`;
  const wait = Math.max(0, Math.ceil((u.next_try_at - now) / 1000));
  return `${what}: falló (${u.last_error}). ${wait > 0 ? `Reintento en ${wait < 60 ? `${wait} s` : `${Math.ceil(wait / 60)} min`}.` : 'Reintentando…'}`;
}
