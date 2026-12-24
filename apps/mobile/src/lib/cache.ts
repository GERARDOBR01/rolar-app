// Lo último que se leyó de la nube, guardado en el teléfono: Hoy y Diario lo pintan al instante y sin señal,
// y refrescan por detrás. Las llaves llevan el id del usuario, así otra cuenta nunca ve lo de otra.
import { useCallback, useEffect, useState } from 'react';

import { db } from './db';
import { ReadOrder } from './read-order';
import { errorMessage } from './supabase';

// Quién pinta cada llave: al escribirla, se enteran. Sin esto, una pantalla abierta seguía con la copia de antes aunque
// el buzón ya hubiera aplicado lo que subió (pasó con «cómo llegas»: se marcaba y al subir se borraba).
const listeners = new Map<string, Set<() => void>>();

const order = new ReadOrder();

export function subscribe(key: string, f: () => void): () => void {
  const set = listeners.get(key) ?? new Set();
  set.add(f);
  listeners.set(key, set);
  return () => {
    set.delete(f);
  };
}

export function readCache<T>(key: string): { value: T; savedAt: number } | null {
  try {
    const row = db.getFirstSync<{ json: string; saved_at: number }>('select json, saved_at from cache where key = ?', [key]);
    return row ? { value: JSON.parse(row.json) as T, savedAt: row.saved_at } : null;
  } catch {
    return null;
  }
}

export function writeCache(key: string, value: unknown) {
  order.changed(key);
  db.runSync('insert or replace into cache (key, json, saved_at) values (?, ?, ?)', [key, JSON.stringify(value), Date.now()]);
  for (const f of listeners.get(key) ?? []) f();
}

export interface Cached<T> {
  /** Lo de la nube, o lo último guardado mientras llega. Null si nunca se ha leído. */
  data: T | null;
  /** La última lectura falló y lo que se ve es lo guardado: «Sin conexión». */
  offline: boolean;
  /** Solo si falló y no hay nada guardado que mostrar. */
  error: string | null;
  reload(): Promise<void>;
}

/**
 * Lee de la nube con memoria: primero lo guardado, luego lo nuevo. Si la red falla y hay algo guardado, no es un error.
 * `fetcher` debe ser estable (useCallback); `key` null mientras no hay usuario.
 */
export function useCached<T>(key: string | null, fetcher: () => Promise<T>): Cached<T> {
  const saved = (k: string | null): T | null => (k ? (readCache<T>(k)?.value ?? null) : null);
  const [state, setState] = useState<{ key: string | null; data: T | null }>(() => ({ key, data: saved(key) }));
  /** Por qué falló la última lectura; null si salió bien. */
  const [failure, setFailure] = useState<string | null>(null);

  // Otra llave (otra cuenta): se empieza de lo guardado para ella.
  if (state.key !== key) {
    setState({ key, data: saved(key) });
    setFailure(null);
  }

  // Si otra pantalla o el buzón escriben esta llave, se pinta lo nuevo.
  useEffect(() => {
    if (!key) return;
    return subscribe(key, () => setState({ key, data: readCache<T>(key)?.value ?? null }));
  }, [key]);

  const reload = useCallback(async () => {
    if (!key) return;
    const read = order.start();
    try {
      const value = await fetcher();
      // Si algo más nuevo ya se guardó, esta lectura no lo pisa.
      if (order.accept(key, read)) {
        writeCache(key, value);
        setState({ key, data: value });
      }
      setFailure(null);
    } catch (e) {
      setFailure(await errorMessage(e));
    }
  }, [key, fetcher]);

  const data = state.data;
  return { data, offline: failure !== null && data !== null, error: data === null ? failure : null, reload };
}

export function clearCache(key: string) {
  db.runSync('delete from cache where key = ?', [key]);
}
