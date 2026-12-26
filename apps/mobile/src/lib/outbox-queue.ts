// Cómo trabaja el buzón de salida: guardar, mandar en orden y volver a intentar. Sin React Native ni SQLite, para
// probarlo con mala señal, la app cerrada a medias y dos teléfonos (outbox-queue.test.ts). Lo conecta outbox.tsx.
import { deliver, isDueItem, replaceItem, type OutboxDeps, type OutboxItem, type OutboxKind } from './outbox-steps';
import { pendingKeysOf, type OutboxPayloads } from './rows';

/** Lo guardado en el teléfono de una cuenta. Cada llamada queda escrita al volver. */
export interface OutboxStore {
  /** Todo, en el orden en que se guardó. */
  all(): OutboxItem[];
  get(id: string): OutboxItem | null;
  save(item: OutboxItem): void;
  remove(id: string): void;
  /** Todo o nada: si la app se cierra a la mitad, queda como antes. */
  atomic(f: () => void): void;
}

export interface OutboxHooks {
  /** Cambió lo guardado: hay que volver a pintar. */
  changed(): void;
  /** La nube ya tiene esto y no hay nada más nuevo esperando con su llave. */
  delivered(item: OutboxItem): void;
  /** Se dejó de intentar: la nube no lo acepta. */
  failed?(item: OutboxItem): void;
}

export interface OutboxQueue {
  put<K extends OutboxKind>(kind: K, key: string, payload: OutboxPayloads[K]): void;
  /** Manda lo que toque. Si ya está mandando, al terminar da otra vuelta. `awake`: se acaba de abrir la app o de volver a ella. */
  run(awake?: boolean): Promise<void>;
  retry(key: string): void;
  discard(key: string): void;
}

export function createQueue(userId: string, store: OutboxStore, deps: OutboxDeps, hooks: OutboxHooks, now: () => number = Date.now): OutboxQueue {
  let running: Promise<void> | null = null;
  let again = false;
  let awake = false;

  /** Una vuelta. Falso si no hay red: seguir no serviría. */
  async function pass(): Promise<boolean> {
    const eager = awake;
    awake = false;
    for (const { id } of store.all()) {
      // Se lee otra vez: mientras se mandaba lo anterior, esto pudo cambiar o borrarse.
      const item = store.get(id);
      if (!item || !isDueItem(item, now(), eager)) continue;
      const r = await deliver(item, deps, now);
      // Solo se toca si nadie lo reemplazó mientras se mandaba: si no, lo nuevo se manda en la siguiente vuelta.
      const same = store.get(id)?.version === item.version;
      if (r.sent) {
        if (same) {
          store.remove(id);
          hooks.delivered(item);
        }
      } else {
        if (same) {
          store.save(r.item);
          if (r.item.failed_at !== null) hooks.failed?.(r.item);
        }
        if (r.transient) return false;
      }
    }
    return true;
  }

  async function loop() {
    try {
      do again = false;
      while ((await pass()) && again);
    } finally {
      running = null;
      hooks.changed();
    }
  }

  function run(opened = false): Promise<void> {
    if (opened) awake = true;
    if (running) again = true;
    // En el siguiente turno: si no hay nada que mandar, `loop` termina antes de que `running` se asigne y quedaría trabada.
    else running = Promise.resolve().then(loop);
    return running;
  }

  return {
    run,
    put(kind, key, payload) {
      store.atomic(() => {
        // Lo que aún no subía de una sesión que se borra ya no se manda.
        if (kind === 'delete') for (const k of pendingKeysOf(payload as OutboxPayloads['delete'])) store.remove(k);
        store.save(replaceItem(store.get(key), { id: key, user_id: userId, kind, payload }, now()));
      });
      hooks.changed();
      void run();
    },
    retry(key) {
      const item = store.get(key);
      if (item) store.save({ ...item, attempts: 0, last_error: null, next_try_at: 0, failed_at: null });
      hooks.changed();
      void run();
    },
    discard(key) {
      store.remove(key);
      hooks.changed();
    },
  };
}
