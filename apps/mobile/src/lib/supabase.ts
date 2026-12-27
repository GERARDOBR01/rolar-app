// Cliente de Supabase de la app, como recomienda la guía de Expo: la sesión se guarda en el teléfono con
// expo-sqlite/localStorage y el refresco del token solo corre con la app abierta.
// Solo lleva la publishable key (pública por diseño): lo que protege los datos es RLS. Ver .env.example.
import 'expo-sqlite/localStorage/install';
import './webcrypto';

import { authErrorText } from '@rolar/core';
import { createClient, isAuthError } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { CLOUD_TEXT, plainError } from './plain-error';

import { cleanKey, cleanUrl } from './env';
import { readStored, sessionKey, signedOnly } from './stored-session';

// Se limpian: una variable mal pegada (con saltos de línea, o la llave en el lugar de la URL) hacía que
// createClient lanzara al cargar y la app se cerrara al abrir. Si no sirven, la app abre y lo dice en «entrar».
const url = cleanUrl(process.env.EXPO_PUBLIC_SUPABASE_URL);
const key = cleanKey(process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

/** Falso si faltan las variables de apps/mobile/.env.local: la pantalla de entrar lo dice. */
export const supabaseConfigured = Boolean(url && key);

const cloud = url ?? 'https://falta-configurar.supabase.co';
const publicKey = key ?? 'falta-configurar';
const storageKey = sessionKey(cloud);

/** La sesión guardada en el teléfono, aunque no se haya podido renovar (lib/stored-session.ts). */
export const storedSession = () => readStored(localStorage.getItem(storageKey));
export const forgetStoredSession = () => localStorage.removeItem(storageKey);

export const supabase = createClient(cloud, publicKey, {
  auth: {
    storage: localStorage,
    storageKey,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    // Los enlaces de los correos traen un código que solo sirve en el teléfono que lo pidió (recovery-link.ts).
    flowType: 'pkce',
  },
  global: { fetch: signedOnly((input, init) => fetch(input, init), publicKey, () => !!storedSession()) },
});

AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

/** Corta una lectura a los `ms`: con mala señal es mejor mostrar lo guardado que esperar para siempre. */
export function timeoutSignal(ms = 12_000): AbortSignal {
  const c = new AbortController();
  setTimeout(() => c.abort(), ms);
  return c.signal;
}

/** El mensaje de un error de Supabase o de una Edge Function, en una línea. Los de entrar y crear cuenta, en español. */
export async function errorMessage(e: unknown): Promise<string> {
  if (isAuthError(e)) return authErrorText({ code: e.code, name: e.name, status: e.status, message: e.message });
  const ctx = (e as { context?: unknown })?.context;
  if (ctx instanceof Response) {
    const body = (await ctx.json().catch(() => null)) as { error?: string } | null;
    if (body?.error) return body.error;
    return CLOUD_TEXT;
  }
  return plainError(e);
}
