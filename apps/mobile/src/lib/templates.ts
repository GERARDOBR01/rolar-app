// Tus rutinas: se guardan en el teléfono, por cuenta, y se respaldan en la nube (decisiones 0018 y 0020). El teléfono
// manda: cada cambio se guarda aquí al momento y el buzón sube la lista entera. Al abrir la app se lee la de la nube
// y gana la más reciente (syncRoutines en core): así un teléfono nuevo o reinstalado recupera tus rutinas.
import { addTemplates, adoptProgram, moveTemplate, putTemplate, removeTemplate, saveTemplate, syncRoutines, type Template } from '@rolar/core';
import { useCallback, useEffect, useRef } from 'react';

import { readCache, useSaved, writeCache } from './cache';
import { useOutbox } from './outbox';
import { isReadRefused, untilRead } from './retry';
import { useSession } from './session';
import { supabase, timeoutSignal } from './supabase';

const key = (userId: string) => `templates:${userId}`;
/** Cuándo cambiaron aquí por última vez (ISO 8601). No existe en las rutinas de antes de la nube. */
const stampKey = (userId: string) => `templates-at:${userId}`;
/** La llave del buzón: una sola, así solo sube la última lista. */
const OUTBOX_KEY = 'rutinas';

const NONE: Template[] = [];
export const readTemplates = (userId: string | undefined): Template[] => (userId ? (readCache<Template[]>(key(userId))?.value ?? []) : []);
const readStamp = (userId: string): string | null => readCache<string>(stampKey(userId))?.value ?? null;

/** Quién sube los cambios (useRoutinesSync); sin sesión no hay nadie y solo se guarda aquí. */
let upload: ((userId: string, templates: Template[], at: string) => void) | null = null;

/** Cambia la lista guardada aquí mismo: así una pantalla que se cierra justo después no pierde el cambio. */
function update(userId: string, f: (list: Template[]) => Template[]): Template[] {
  const next = f(readTemplates(userId));
  const at = new Date().toISOString();
  writeCache(stampKey(userId), at);
  writeCache(key(userId), next);
  upload?.(userId, next, at);
  return next;
}

/** Al empezar una rutina: queda como la última que hiciste, y tu plan sigue con la siguiente. */
export function markTemplateUsed(userId: string, id: string, at: string) {
  update(userId, (list) => list.map((t) => (t.id === id ? { ...t, used_at: at } : t)));
}

/**
 * Lee tus rutinas de la nube una vez por sesión (si falla, insiste hasta lograrlo) y deja que cada cambio de aquí suba por
 * el buzón. Va una sola vez, dentro del buzón (_layout.tsx).
 */
export function useRoutinesSync() {
  const userId = useSession().session?.user.id;
  const outbox = useOutbox();
  const outboxRef = useRef(outbox);
  useEffect(() => {
    outboxRef.current = outbox;
  });

  useEffect(() => {
    if (!userId) return;
    upload = (uid, templates, at) => {
      if (uid === userId) outboxRef.current.put('routines', OUTBOX_KEY, { templates, updated_at: at });
    };
    let cancelled = false;
    const stop = untilRead(async () => {
      const { data, error } = await supabase.from('user_routines').select('templates, updated_at').abortSignal(timeoutSignal()).maybeSingle();
      if (cancelled) return true;
      // Sin señal se vuelve a leer: antes, en un teléfono nuevo, tus rutinas no llegaban hasta cerrar y abrir la app.
      if (error) return isReadRefused(error.code);
      const waiting = outboxRef.current.entries.some((e) => e.kind === 'routines');
      const phone = { templates: readTemplates(userId), updated_at: readStamp(userId) };
      const cloud = data ? { templates: data.templates as Template[], updated_at: data.updated_at as string } : null;
      const step = syncRoutines(phone, cloud, waiting);
      if (step.kind === 'push') {
        const at = phone.updated_at ?? new Date().toISOString();
        if (!phone.updated_at) writeCache(stampKey(userId), at);
        outboxRef.current.put('routines', OUTBOX_KEY, { templates: phone.templates, updated_at: at });
      } else if (step.kind === 'adopt') {
        const at = step.push ? new Date().toISOString() : (cloud?.updated_at ?? new Date().toISOString());
        writeCache(stampKey(userId), at);
        writeCache(key(userId), step.templates);
        if (step.push) outboxRef.current.put('routines', OUTBOX_KEY, { templates: step.templates, updated_at: at });
      }
      return true;
    });
    return () => {
      cancelled = true;
      stop();
      upload = null;
    };
  }, [userId]);
}

export interface TemplatesState {
  templates: Template[];
  /** «Guardar como rutina» al terminar un entreno: va primero y reemplaza la idéntica. */
  save: (t: Template) => void;
  /** Desde el editor: se queda en su lugar, o va al final si es nueva. */
  put: (t: Template) => void;
  /** Varias nuevas (del libro o de tu entrenador). */
  add: (ts: Template[]) => void;
  /** Usar un programa del libro: sus días a tu plan, las de antes fuera de él (adoptProgram). */
  adopt: (ts: Template[]) => void;
  remove: (id: string) => void;
  move: (id: string, dir: -1 | 1) => void;
}

/** Tus rutinas y cómo cambiarlas. Cada cambio se escribe sobre lo guardado, no sobre lo que leyó esta pantalla. */
export function useTemplates(): TemplatesState {
  const userId = useSession().session?.user.id;
  const templates = useSaved<Template[]>(userId ? key(userId) : null) ?? NONE;
  const change = useCallback(
    (f: (list: Template[]) => Template[]) => {
      if (!userId) return;
      update(userId, f);
    },
    [userId],
  );
  return {
    templates,
    save: useCallback((t: Template) => change((list) => saveTemplate(list, t)), [change]),
    put: useCallback((t: Template) => change((list) => putTemplate(list, t)), [change]),
    add: useCallback((ts: Template[]) => change((list) => addTemplates(list, ts)), [change]),
    adopt: useCallback((ts: Template[]) => change((list) => adoptProgram(list, ts)), [change]),
    remove: useCallback((id: string) => change((list) => removeTemplate(list, id)), [change]),
    move: useCallback((id: string, dir: -1 | 1) => change((list) => moveTemplate(list, id, dir)), [change]),
  };
}
