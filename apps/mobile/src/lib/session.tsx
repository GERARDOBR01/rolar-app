import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { clearExports } from './export';
import { forgetNotifications, restoreGymReminders } from './notify';
import { forgetPlace } from './place';
import { readPrefs, syncPrefs } from './prefs';
import { reminderOf } from './prefs-cloud';
import { stopAlarm } from './rest-timer';
import { openSession } from './stored-session';
import { storedSession, supabase } from './supabase';

interface SessionState {
  session: Session | null;
  /** Mientras se lee la sesión guardada en el teléfono. */
  loading: boolean;
}

const SessionContext = createContext<SessionState>({ session: null, loading: true });

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ session: null, loading: true });

  useEffect(() => {
    // Antes de pintar con la sesión: cómo entrenas, desde tu cuenta si reinstalaste (así no sale la bienvenida otra vez).
    const set = (session: Session | null) => {
      try {
        syncPrefs(session?.user);
      } catch {
        // Si algo falla aquí, se entra igual: lo peor es contestar la bienvenida otra vez.
      }
      setState({ session, loading: false });
    };
    let restored: string | undefined;
    openSession(supabase.auth, storedSession, set).catch(() => set(storedSession()));
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // Al abrir sin señal contesta que no hay sesión aunque sí la hay: de abrir se encarga openSession.
      if (event === 'INITIAL_SESSION' && !session) return;
      // Al salir, al vencer la sesión o al borrar la cuenta: sus avisos y el color de su lugar se van con ella.
      if (event === 'SIGNED_OUT') {
        restored = undefined;
        clearExports();
        stopAlarm();
        forgetNotifications();
        forgetPlace();
      }
      set(session);
      // Una vez por cuenta, entres como entres (con tu contraseña, con Google o por «Olvidé mi contraseña»).
      if (session && session.user.id !== restored) {
        // Otra cuenta sin haber salido de la anterior (el enlace de «Olvidé mi contraseña»): su lugar no es el de esta.
        if (restored) forgetPlace();
        restored = session.user.id;
        restoreGymReminders(reminderOf(readPrefs(restored)));
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return <SessionContext.Provider value={state}>{children}</SessionContext.Provider>;
}

export const useSession = () => useContext(SessionContext);
