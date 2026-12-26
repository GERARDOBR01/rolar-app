import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { forgetNotifications, restoreGymReminders } from './notify';
import { readPrefs, syncPrefs } from './prefs';
import { reminderOf } from './prefs-cloud';
import { stopAlarm } from './rest-timer';
import { supabase } from './supabase';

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
    supabase.auth.getSession().then(({ data }) => set(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // Al salir, al vencer la sesión o al borrar la cuenta: sus avisos se van con ella.
      if (event === 'SIGNED_OUT') {
        stopAlarm();
        forgetNotifications();
      }
      set(session);
      if (event === 'SIGNED_IN') restoreGymReminders(reminderOf(readPrefs(session?.user.id)));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return <SessionContext.Provider value={state}>{children}</SessionContext.Provider>;
}

export const useSession = () => useContext(SessionContext);
