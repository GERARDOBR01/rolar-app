// El buzón de salida en el teléfono: lo que anotas sin audio se guarda primero aquí (SQLite) y se manda cuando hay
// señal. Las pantallas lo ven al instante (`entries`, ver withPending en rows.ts). Los pasos están en outbox-steps.ts.
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';

import { readCache, writeCache } from './cache';
import { db } from './db';
import { dayKey } from './draft';
import { reportError } from './errors';
import { deliver, isDueItem, replaceItem, type OutboxDeps, type OutboxItem, type OutboxKind } from './outbox-steps';
import { useQueueRunner } from './queue-runner';
import { isPermanentPgCode, PermanentError } from './retry';
import { pendingKeysOf, settleDelivered, type DayData, type OutboxEntry, type OutboxPayloads } from './rows';
import { supabase } from './supabase';

const itemsFor = (userId: string) => db.getAllSync<OutboxItem>('select * from outbox where user_id = ? order by created_at', [userId]);

function save(i: OutboxItem) {
  db.runSync(
    `insert or replace into outbox (id, user_id, kind, payload, version, attempts, last_error, next_try_at, failed_at, created_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [i.id, i.user_id, i.kind, i.payload, i.version, i.attempts, i.last_error, i.next_try_at, i.failed_at, i.created_at],
  );
}

/** Un error de la nube como algo que la cola entiende: datos inválidos no se arreglan reintentando. */
function check(error: { message: string; code?: string } | null) {
  if (!error) return;
  if (isPermanentPgCode(error.code)) throw new PermanentError(error.message);
  throw new Error(error.message);
}

function depsFor(userId: string): OutboxDeps {
  const now = () => new Date().toISOString();
  return {
    async send(kind, payload) {
      const p = payload as OutboxPayloads[typeof kind];
      switch (kind) {
        case 'gym_session':
          return check((await supabase.rpc('save_gym_session', p as OutboxPayloads['gym_session'])).error);
        case 'bjj_session':
          return check((await supabase.from('bjj_sessions').upsert({ ...(p as OutboxPayloads['bjj_session']), user_id: userId })).error);
        case 'checkin':
          return check(
            (await supabase.from('checkins').upsert({ ...(p as OutboxPayloads['checkin']), user_id: userId, updated_at: now() }, { onConflict: 'user_id,day' }))
              .error,
          );
        case 'pain':
          return check((await supabase.from('pains').upsert({ ...(p as OutboxPayloads['pain']), user_id: userId, updated_at: now() })).error);
        case 'next_bjj':
          return check(
            (await supabase.from('profiles').upsert({ ...(p as OutboxPayloads['next_bjj']), user_id: userId, updated_at: now() }, { onConflict: 'user_id' }))
              .error,
          );
        case 'tournament':
          return check(
            (await supabase.from('profiles').upsert({ ...(p as OutboxPayloads['tournament']), user_id: userId, updated_at: now() }, { onConflict: 'user_id' })).error,
          );
        case 'user_exercise':
          return check((await supabase.from('user_exercises').upsert({ ...(p as OutboxPayloads['user_exercise']), user_id: userId }, { onConflict: 'user_id,id' })).error);
        case 'routines':
          return check((await supabase.from('user_routines').upsert({ ...(p as OutboxPayloads['routines']), user_id: userId }, { onConflict: 'user_id' })).error);
        case 'athlete_day':
          return check((await supabase.from('athlete_days').upsert({ ...(p as OutboxPayloads['athlete_day']), user_id: userId }, { onConflict: 'user_id,day' })).error);
        case 'delete': {
          // Borrar lo que ya no está no es un error: repetirlo no hace daño.
          const d = p as OutboxPayloads['delete'];
          if (d.type === 'bjj') return check((await supabase.from('bjj_sessions').delete().eq('id', d.id)).error);
          if (d.id) check((await supabase.from('gym_sessions').delete().eq('id', d.id)).error);
          if (d.parse_id) {
            check((await supabase.from('gym_sessions').delete().eq('parse_id', d.parse_id)).error);
            check((await supabase.from('parses').update({ status: 'rejected' }).eq('id', d.parse_id)).error);
          }
          return;
        }
      }
    },
  };
}

export interface OutboxState {
  /** Lo que espera, en el orden en que se guardó: para pintarlo encima de lo de la nube. */
  entries: OutboxEntry[];
  /** Lo que se dejó de intentar (error sin arreglo o demasiados intentos). */
  failed: OutboxItem[];
  /** Sube cada vez que algo llega a la nube: las pantallas lo usan para recargar. */
  delivered: number;
  /** Guarda algo para mandar. Con la misma llave, reemplaza lo pendiente (el último cambio gana). */
  put<K extends OutboxKind>(kind: K, key: string, payload: OutboxPayloads[K]): void;
  retry(key: string): void;
  discard(key: string): void;
}

const OutboxContext = createContext<OutboxState>({
  entries: [],
  failed: [],
  delivered: 0,
  put: () => {},
  retry: () => {},
  discard: () => {},
});

export function OutboxProvider({ userId, children }: { userId: string | null; children: ReactNode }) {
  // Se monta de nuevo al cambiar de usuario (key en _layout).
  const [items, setItems] = useState<OutboxItem[]>(() => (userId ? itemsFor(userId) : []));
  const [delivered, setDelivered] = useState(0);
  const running = useRef(false);

  const refresh = useCallback(() => setItems(userId ? itemsFor(userId) : []), [userId]);

  const run = useCallback(async () => {
    if (!userId || running.current) return;
    running.current = true;
    const deps = depsFor(userId);
    try {
      for (const item of itemsFor(userId)) {
        if (!isDueItem(item, Date.now())) continue;
        const r = await deliver(item, deps);
        // Solo se toca si nadie lo reemplazó mientras se mandaba: si no, lo nuevo se manda en la siguiente vuelta.
        if (r.sent) {
          db.runSync('delete from outbox where user_id = ? and id = ? and version = ?', [userId, item.id, item.version]);
          // Lo que subió pasa a la copia del día: sin esto, salía del buzón y desaparecía de la pantalla hasta la
          // siguiente lectura de la nube («cómo llegas» se marcaba y se borraba solo).
          const day = readCache<DayData>(dayKey(userId));
          if (day) writeCache(dayKey(userId), settleDelivered(day.value, { kind: item.kind, payload: JSON.parse(item.payload) } as OutboxEntry));
          setDelivered((n) => n + 1);
        } else {
          db.runSync(
            'update outbox set attempts = ?, last_error = ?, next_try_at = ?, failed_at = ? where user_id = ? and id = ? and version = ?',
            [r.item.attempts, r.item.last_error, r.item.next_try_at, r.item.failed_at, userId, item.id, item.version],
          );
          // Lo que se dejó de intentar es algo que no se guardó en la nube: hay que saberlo.
          if (r.item.failed_at !== null) reportError(`buzón ${item.kind}: ${r.item.last_error}`);
          // Sin red, lo demás también fallaría: se sigue en la próxima vuelta.
          if (r.transient) break;
        }
      }
    } finally {
      running.current = false;
      refresh();
    }
  }, [userId, refresh]);

  useQueueRunner(run);

  const put = useCallback<OutboxState['put']>(
    (kind, key, payload) => {
      if (!userId) return;
      const prev = db.getFirstSync<OutboxItem>('select * from outbox where user_id = ? and id = ?', [userId, key]);
      // Lo que aún no subía de una sesión que se borra ya no se manda.
      if (kind === 'delete') {
        for (const k of pendingKeysOf(payload as OutboxPayloads['delete'])) db.runSync('delete from outbox where user_id = ? and id = ?', [userId, k]);
      }
      save(replaceItem(prev, { id: key, user_id: userId, kind, payload }, Date.now()));
      refresh();
      run();
    },
    [userId, refresh, run],
  );

  const retry = useCallback(
    (key: string) => {
      if (!userId) return;
      db.runSync('update outbox set attempts = 0, last_error = null, next_try_at = 0, failed_at = null where user_id = ? and id = ?', [userId, key]);
      refresh();
      run();
    },
    [userId, refresh, run],
  );

  const discard = useCallback(
    (key: string) => {
      if (!userId) return;
      db.runSync('delete from outbox where user_id = ? and id = ?', [userId, key]);
      refresh();
    },
    [userId, refresh],
  );

  const value = useMemo<OutboxState>(() => {
    const entries = items.map((i) => ({ kind: i.kind, payload: JSON.parse(i.payload) }) as OutboxEntry);
    return { entries, failed: items.filter((i) => i.failed_at !== null), delivered, put, retry, discard };
  }, [items, delivered, put, retry, discard]);

  return <OutboxContext.Provider value={value}>{children}</OutboxContext.Provider>;
}

export const useOutbox = () => useContext(OutboxContext);
