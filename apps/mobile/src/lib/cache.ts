// Lo último que se leyó de la nube, guardado en el teléfono: Hoy y Diario lo pintan al instante y sin señal,
// y refrescan por detrás. Las llaves llevan el id del usuario, así otra cuenta nunca ve lo de otra.
import { useCallback, useEffect, useState } from 'react';

import { db } from './db';
import { Memo } from './memo';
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

const memo = new Memo();

/** Lo guardado. No lo modifiques: es el mismo objeto para todos. */
export function readCache<T>(key: string): { value: T; savedAt: number } | null {
  try {
    let k = memo.get(key);
    if (!k) {
      const row = db.getFirstSync<{ json: string; saved_at: number }>('select json, saved_at from cache where key = ?', [key]);
      if (!row) return null;
      k = memo.opened(key, row.json, row.saved_at);
    }
    return { value: k.value as T, savedAt: k.savedAt };
  } catch {
    return null;
  }
}

/** Guarda y devuelve lo que quedó: si es igual a lo que había, el mismo objeto de antes, y nadie vuelve a pintar. */
export function writeCache<T>(key: string, value: T): T {
  order.changed(key);
  const now = Date.now();
  const kept = memo.put(key, value, now);
  try {
    if (kept.changed) db.runSync('insert or replace into cache (key, json, saved_at) values (?, ?, ?)', [key, kept.json, now]);
    else db.runSync('update cache set saved_at = ? where key = ?', [now, key]);
  } catch (e) {
    // Sin espacio en el teléfono: que la memoria no diga que se guardó algo que no quedó.
    memo.forget(key);
    throw e;
  }
  if (kept.changed) for (const f of listeners.get(key) ?? []) f();
  return kept.value as T;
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

const RETRY_MS = 15_000;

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
        const kept = writeCache(key, value);
        setState((s) => (s.key === key && s.data === kept ? s : { key, data: kept }));
      }
      setFailure(null);
    } catch (e) {
      setFailure(await errorMessage(e));
    }
  }, [key, fetcher]);

  // Si falló, se intenta sola mientras la pantalla siga abierta: es lo que dice el texto de «Sin conexión».
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!failure) return;
    const t = setTimeout(() => void reload().then(() => setTries((n) => n + 1)), RETRY_MS);
    return () => clearTimeout(t);
  }, [failure, tries, reload]);

  const data = state.data;
  return { data, offline: failure !== null && data !== null, error: data === null ? failure : null, reload };
}

export function clearCache(key: string) {
  memo.forget(key);
  db.runSync('delete from cache where key = ?', [key]);
}

/** Todo lo de una cuenta (`…:<id>`), del disco y de la memoria abierta: al borrarla no debe quedar nada que enseñar. */
export function forgetCache(userId: string) {
  memo.forget();
  db.runSync('delete from cache where key like ?', [`%:${userId}`]);
}
