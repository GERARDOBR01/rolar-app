// El buzón de salida en el teléfono: lo que anotas sin audio se guarda primero aquí (SQLite) y se manda cuando hay
// señal. Las pantallas lo ven al instante (`entries`, ver withPending en rows.ts). Los pasos están en outbox-steps.ts y el orden en outbox-queue.ts.
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { readCache, writeCache } from './cache';
import { db } from './db';
import { dayKey, historyKey } from './draft';
import { reportError } from './errors';
import { createQueue, type OutboxStore } from './outbox-queue';
import type { OutboxDeps, OutboxItem, OutboxKind } from './outbox-steps';
import { useQueueRunner } from './queue-runner';
import { isPermanentPgCode, PermanentError, withTimeout } from './retry';
import { settleDelivered, settleHistory, type DayData, type HistoryData, type OutboxEntry, type OutboxPayloads } from './rows';
import { storedSession, supabase } from './supabase';
import { deleteVoiceSession } from './voice-delete';

const itemsFor = (userId: string) => db.getAllSync<OutboxItem>('select * from outbox where user_id = ? order by created_at', [userId]);

const storeFor = (userId: string): OutboxStore => ({
  all: () => itemsFor(userId),
  get: (id) => db.getFirstSync<OutboxItem>('select * from outbox where user_id = ? and id = ?', [userId, id]),
  save: (i) =>
    void db.runSync(
      `insert or replace into outbox (id, user_id, kind, payload, version, attempts, last_error, next_try_at, failed_at, created_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [i.id, i.user_id, i.kind, i.payload, i.version, i.attempts, i.last_error, i.next_try_at, i.failed_at, i.created_at],
    ),
  remove: (id) => void db.runSync('delete from outbox where user_id = ? and id = ?', [userId, id]),
  atomic: (f) => db.withTransactionSync(f),
});

/** Un error de la nube como algo que la cola entiende: datos inválidos no se arreglan reintentando. */
function check(error: { message: string; code?: string } | null) {
  if (!error) return;
  if (isPermanentPgCode(error.code)) throw new PermanentError(error.message);
  throw new Error(error.message);
}

/**
 * Sube una fila entera solo si no hay otra más nueva en la nube: un teléfono que estuvo días sin señal no pisa lo que
 * cambiaste después en otro. Si la de la nube es más nueva se queda, y este teléfono la toma al abrir la app.
 */
async function sendNewest(table: 'user_routines' | 'athlete_days', row: { updated_at: string } & Record<string, unknown>, keys: string[], signal: AbortSignal) {
  let q = supabase.from(table).update(row).lte('updated_at', row.updated_at);
  for (const k of keys) q = q.eq(k, row[k] as string);
  const { data, error } = await q.select('updated_at').abortSignal(signal);
  check(error);
  if (data?.length) return;
  check((await supabase.from(table).upsert(row, { onConflict: keys.join(','), ignoreDuplicates: true }).abortSignal(signal)).error);
}

function depsFor(userId: string): OutboxDeps {
  const now = () => new Date().toISOString();
  return {
    async send(kind, payload, signal) {
      // Si entró otra cuenta mientras esto esperaba su turno, se queda en el buzón de quien lo anotó: con la sesión de ahora se guardaría como
      // de la otra persona.
      if (storedSession()?.user.id !== userId) throw new Error('Ya no es tu sesión.');
      const p = payload as OutboxPayloads[typeof kind];
      switch (kind) {
        case 'gym_session':
          return check((await supabase.rpc('save_gym_session', p as OutboxPayloads['gym_session']).abortSignal(signal)).error);
        case 'bjj_session':
          return check((await supabase.from('bjj_sessions').upsert({ ...(p as OutboxPayloads['bjj_session']), user_id: userId }).abortSignal(signal)).error);
        case 'checkin':
          return check(
            (await supabase.from('checkins').upsert({ ...(p as OutboxPayloads['checkin']), user_id: userId, updated_at: now() }, { onConflict: 'user_id,day' }).abortSignal(signal))
              .error,
          );
        case 'pain':
          return check((await supabase.from('pains').upsert({ ...(p as OutboxPayloads['pain']), user_id: userId, updated_at: now() }).abortSignal(signal)).error);
        case 'next_bjj':
          return check(
            (await supabase.from('profiles').upsert({ ...(p as OutboxPayloads['next_bjj']), user_id: userId, updated_at: now() }, { onConflict: 'user_id' }).abortSignal(signal))
              .error,
          );
        case 'tournament':
          return check(
            (await supabase.from('profiles').upsert({ ...(p as OutboxPayloads['tournament']), user_id: userId, updated_at: now() }, { onConflict: 'user_id' }).abortSignal(signal)).error,
          );
        case 'user_exercise':
          return check((await supabase.from('user_exercises').upsert({ ...(p as OutboxPayloads['user_exercise']), user_id: userId }, { onConflict: 'user_id,id' }).abortSignal(signal)).error);
        case 'routines':
          return sendNewest('user_routines', { ...(p as OutboxPayloads['routines']), user_id: userId }, ['user_id'], signal);
        case 'athlete_day':
          return sendNewest('athlete_days', { ...(p as OutboxPayloads['athlete_day']), user_id: userId }, ['user_id', 'day'], signal);
        case 'delete': {
          // Borrar lo que ya no está no es un error: repetirlo no hace daño.
          const d = p as OutboxPayloads['delete'];
          if (d.type === 'bjj') return check((await supabase.from('bjj_sessions').delete().eq('id', d.id).abortSignal(signal)).error);
          if (d.id) check((await supabase.from('gym_sessions').delete().eq('id', d.id).abortSignal(signal)).error);
          if (d.parse_id)
            await deleteVoiceSession(d.parse_id, {
              async recordingOf(id) {
                const { data, error } = await supabase.from('parses').select('recording:recordings(id, storage_path)').eq('id', id).abortSignal(signal).maybeSingle();
                check(error);
                return (data?.recording ?? null) as unknown as { id: string; storage_path: string } | null;
              },
              deleteSession: async (id) => check((await supabase.from('gym_sessions').delete().eq('parse_id', id).abortSignal(signal)).error),
              removeAudio: async (path) => check((await withTimeout(supabase.storage.from('recordings').remove([path]), 12_000, 'borrar el audio')).error),
              deleteRecording: async (id) => check((await supabase.from('recordings').delete().eq('id', id).abortSignal(signal)).error),
            });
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

  const queue = useMemo(() => {
    if (!userId) return null;
    return createQueue(userId, storeFor(userId), depsFor(userId), {
      changed: () => setItems(itemsFor(userId)),
      delivered(item) {
        // Lo que subió pasa a las copias de Hoy y de Diario: sin esto, salía del buzón y desaparecía de la pantalla
        // hasta la siguiente lectura de la nube («cómo llegas» se marcaba y se borraba solo).
        const entry = { kind: item.kind, payload: JSON.parse(item.payload) } as OutboxEntry;
        const day = readCache<DayData>(dayKey(userId));
        if (day) writeCache(dayKey(userId), settleDelivered(day.value, entry));
        const history = readCache<HistoryData>(historyKey(userId));
        if (history) writeCache(historyKey(userId), settleHistory(history.value, entry));
        setDelivered((n) => n + 1);
      },
      // Es algo que no se guardó en la nube: hay que saberlo (decisión 0039).
      failed: (item) => reportError(`buzón ${item.kind}: ${item.last_error}`),
    });
  }, [userId]);

  const run = useCallback((awake: boolean) => queue?.run(awake), [queue]);
  useQueueRunner(run);

  const put = useCallback<OutboxState['put']>((kind, key, payload) => queue?.put(kind, key, payload), [queue]);
  const retry = useCallback((key: string) => queue?.retry(key), [queue]);
  const discard = useCallback((key: string) => queue?.discard(key), [queue]);

  const value = useMemo<OutboxState>(() => {
    const entries = items.map((i) => ({ kind: i.kind, payload: JSON.parse(i.payload) }) as OutboxEntry);
    return { entries, failed: items.filter((i) => i.failed_at !== null), delivered, put, retry, discard };
  }, [items, delivered, put, retry, discard]);

  return <OutboxContext.Provider value={value}>{children}</OutboxContext.Provider>;
}

export const useOutbox = () => useContext(OutboxContext);
