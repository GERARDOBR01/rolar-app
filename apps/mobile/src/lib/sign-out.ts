import { leave } from './stored-session';
import { forgetStoredSession, supabase } from './supabase';

/** Salir de la cuenta, con o sin señal (lib/stored-session.ts). */
export const signOut = () => leave(supabase.auth, forgetStoredSession);
