// Lo último que se leyó de la nube, guardado en el teléfono: Hoy y Diario lo pintan al instante y sin señal,
// y refrescan por detrás. Las llaves llevan el id del usuario, así otra cuenta nunca ve lo de otra.
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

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
      if (memo.absent(key)) return null;
      const row = db.getFirstSync<{ json: string; saved_at: number }>('select json, saved_at from cache where key = ?', [key]);
      if (!row) {
        memo.notFound(key);
        return null;
      }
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

/**
 * Lo guardado en una llave, siempre al día: la única forma de leerlo en una pantalla. Antes cada una lo leía al pintarse y
 * se suscribía después; lo que llegaba de la nube justo en medio se perdía, y Atleta se quedaba sin tu peso (decisión 0074).
 */
export function useSaved<T>(key: string | null): T | null {
  const listen = useCallback((notify: () => void) => (key ? subscribe(key, notify) : () => {}), [key]);
  return useSyncExternalStore(listen, () => (key ? (readCache<T>(key)?.value ?? null) : null));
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
  const data = useSaved<T>(key);
  /** Por qué falló la última lectura, y de qué llave: con otra cuenta se empieza de cero. */
  const [failed, setFailed] = useState<{ key: string; why: string } | null>(null);
  const failure = failed && failed.key === key ? failed.why : null;

  const reload = useCallback(async () => {
    if (!key) return;
    const read = order.start();
    try {
      const value = await fetcher();
      // Si algo más nuevo ya se guardó, esta lectura no lo pisa.
      if (order.accept(key, read)) writeCache(key, value);
      setFailed(null);
    } catch (e) {
      setFailed({ key, why: await errorMessage(e) });
    }
  }, [key, fetcher]);

  // Si falló, se intenta sola mientras la pantalla siga abierta: es lo que dice el texto de «Sin conexión».
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!failure) return;
    const t = setTimeout(() => void reload().then(() => setTries((n) => n + 1)), RETRY_MS);
    return () => clearTimeout(t);
  }, [failure, tries, reload]);

  return { data, offline: failure !== null && data !== null, error: data === null ? failure : null, reload };
}

export function clearCache(key: string) {
  memo.forget(key);
  db.runSync('delete from cache where key = ?', [key]);
  for (const f of listeners.get(key) ?? []) f();
}

/** Todo lo de una cuenta (`…:<id>`), del disco y de la memoria abierta: al borrarla no debe quedar nada que enseñar. */
export function forgetCache(userId: string) {
  memo.forget();
  db.runSync('delete from cache where key like ?', [`%:${userId}`]);
}
