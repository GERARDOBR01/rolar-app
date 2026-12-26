// Avisos de error (decisión 0039): si algo falla, Rolar guarda qué, en qué pantalla y en qué versión, y lo manda sin decir de
// quién es. Se apaga en Tú > Cuenta. Primero se escribe en el teléfono: si la app se cierra por el error, sale al volver a
// abrirla. Nada de aquí puede fallar hacia afuera: un aviso perdido no importa, uno que truene la app sí.
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { useSegments } from 'expo-router';
import { useEffect } from 'react';

import { clearCache, readCache, writeCache } from './cache';
import { addNote, cleanMessage, screenOf, versionTag, type ErrorNote } from './error-text';
import { readPrefs } from './prefs';
import { useSession } from './session';
import { supabase, timeoutSignal } from './supabase';

const key = (userId: string) => `errores:${userId}`;

let userId: string | undefined;
let screen = 'inicio';
let sending = false;

const allowed = () => !!userId && !__DEV__ && readPrefs(userId).errorReports;

/** Anota un error y trata de mandarlo. */
export function reportError(e: unknown) {
  try {
    if (!allowed()) return;
    const note = { message: cleanMessage(e), screen, version: versionTag(Constants.expoConfig?.version, Updates.updateId) };
    writeCache(key(userId!), addNote(readCache<ErrorNote[]>(key(userId!))?.value ?? [], note));
    void flush();
  } catch {
    // A propósito: ver arriba.
  }
}

async function flush() {
  const uid = userId;
  if (!uid || sending) return;
  sending = true;
  try {
    if (!allowed()) return clearCache(key(uid));
    const waiting = readCache<ErrorNote[]>(key(uid))?.value ?? [];
    if (!waiting.length) return;
    // Se quitan antes de mandarlos: mejor perder uno que contarlo dos veces.
    clearCache(key(uid));
    for (const n of waiting) await supabase.rpc('report_error', { p_message: n.message, p_screen: n.screen, p_version: n.version }).abortSignal(timeoutSignal());
  } catch {
    // Sin señal: no importa.
  } finally {
    sending = false;
  }
}

/** Va una vez, en _layout: sabe en qué pantalla estás, escucha lo que truena fuera de React y manda lo que quedó. */
export function useErrorReports() {
  const id = useSession().session?.user.id;
  const at = screenOf(useSegments());
  useEffect(() => {
    screen = at;
  }, [at]);
  useEffect(() => {
    userId = id;
    if (!id) return;
    // La actualización no abrió y el teléfono regresó a la que trae el APK: antes nadie se enteraba.
    if (Updates.isEmergencyLaunch) reportError(new Error(`La actualización no abrió: ${Updates.emergencyLaunchReason ?? 'sin decir por qué'}`));
    void flush();
    const utils = (globalThis as { ErrorUtils?: { getGlobalHandler(): (e: unknown, fatal?: boolean) => void; setGlobalHandler(f: (e: unknown, fatal?: boolean) => void): void } }).ErrorUtils;
    if (!utils) return;
    const before = utils.getGlobalHandler();
    utils.setGlobalHandler((e, fatal) => {
      reportError(e);
      before(e, fatal);
    });
    return () => utils.setGlobalHandler(before);
  }, [id]);
}
