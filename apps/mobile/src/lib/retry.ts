// Lo que comparten las colas del teléfono (audios y buzón de salida): tiempo límite y errores sin arreglo.
// Sin React Native, para probarlo con Vitest.

/** Un error que no se arregla reintentando (el archivo ya no está, el servidor dice que el dato es inválido…). */
export class PermanentError extends Error {}

export class TimeoutError extends Error {}

/**
 * La promesa, o un error si tarda más de `ms`. La llamada de fondo no se cancela (no todas lo permiten), pero la cola
 * ya no la espera: nunca se queda trabada por una conexión colgada.
 */
export function withTimeout<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new TimeoutError(`${what}: no respondió en ${Math.round(ms / 1000)} s`)), ms);
  });
  return Promise.race([p, late]).finally(() => clearTimeout(timer));
}

/**
 * Sin señal: la llamada no llegó o no respondió. Eso se arregla solo cuando vuelve la red, así que la cola nunca se
 * rinde por esto (antes, tras ~1 hora sin señal, lo guardado quedaba en «No se pudo guardar» y pedía reintentar a mano).
 */
export function isOffline(e: unknown): boolean {
  if (e instanceof TimeoutError) return true;
  const m = e instanceof Error ? e.message : String(e);
  return /network request failed|failed to send a request to the edge function|failed to fetch|fetch failed|network ?error|load failed|ENOTFOUND|ECONN|ETIMEDOUT|EAI_AGAIN/i.test(m);
}

/** Sin señal se vuelve a probar a lo más cada minuto: en cuanto regresa la red, sube. */
export const OFFLINE_RETRY_MS = 60_000;

/** Lo mismo, con el error ya guardado como texto (así queda en la cola). */
export const wasOffline = (lastError: string | null) => !!lastError && (isOffline(lastError) || /no respondió en \d+ s/.test(lastError));

/** Respuestas HTTP que no cambian por más que se repita la llamada. 401, 408, 429 y 5xx sí pueden cambiar. */
export function isPermanentStatus(status: number | undefined): boolean {
  return status === 400 || status === 404 || status === 413 || status === 415 || status === 422;
}

/** Errores de Postgres que no cambian al repetir: datos inválidos (clase 22) o que violan una regla (clase 23). */
export function isPermanentPgCode(code: string | undefined): boolean {
  return !!code && (code.startsWith('22') || code.startsWith('23'));
}

/** Una lectura que no va a salir por más que se repita: dato inválido, o sin permiso (42501). */
export const isReadRefused = (code: string | undefined): boolean => code === '42501' || isPermanentPgCode(code);

/** Cuánto se espera antes de volver a leer: pronto las primeras veces, luego cada minuto y, si sigue sin salir, cada diez. */
const READ_AGAIN_MS = [5_000, 15_000, ...Array<number>(15).fill(OFFLINE_RETRY_MS), 10 * OFFLINE_RETRY_MS];

/** Las lecturas que esperan su turno para volver a intentar. */
const asleep = new Set<() => void>();

/**
 * Lee ya lo que esperaba su turno. Se llama al volver a la app (_layout.tsx): con ella en segundo plano los relojes se
 * paran, y al regresar faltaban hasta diez minutos para la siguiente lectura aunque ya hubiera señal.
 */
export function wakeReads() {
  for (const wake of [...asleep]) wake();
}

/**
 * Repite una lectura hasta que salga. `read` dice si ya no hace falta repetirla. Devuelve cómo parar. Para lo que se lee una
 * sola vez al abrir: si justo entonces no había señal, llega cuando vuelve.
 */
export function untilRead(read: () => Promise<boolean>): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  // Volver a la app a media lectura: la siguiente va de inmediato, porque esta pudo empezar sin señal.
  let reading = false;
  let woken = false;
  const go = async (n: number) => {
    reading = true;
    const done = await read().catch(() => false);
    reading = false;
    if (stopped) return;
    if (done) return stop();
    if (woken) {
      woken = false;
      return void go(0);
    }
    timer = setTimeout(() => void go(n + 1), READ_AGAIN_MS[Math.min(n, READ_AGAIN_MS.length - 1)]);
  };
  const wake = () => {
    if (stopped) return;
    if (reading) {
      woken = true;
      return;
    }
    clearTimeout(timer);
    void go(0);
  };
  const stop = () => {
    stopped = true;
    asleep.delete(wake);
    clearTimeout(timer);
  };
  asleep.add(wake);
  void go(0);
  return stop;
}
