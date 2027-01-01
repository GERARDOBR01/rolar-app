// El aviso de gym, en un solo lugar (decisión 0089). Sale de tus preferencias, de lo anotado (con lo que espera en el buzón, también sin
// señal) y de la hoja abierta: si algo de eso cambia, aquí se recalcula. Ninguna pantalla programa avisos de gym. La cuenta está en
// core/reminders.ts, y el teléfono recuerda el ancla y los que ya sonaron, sin subirlos.
import { gymReminders, localDate, type Draft, type ReminderState } from '@rolar/core';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { readCache, useSaved, writeCache } from './cache';
import { dayKey, draftKey } from './draft';
import { syncGymReminders } from './notify';
import { useOutbox } from './outbox';
import { usePrefs, type Prefs } from './prefs';
import { activitiesOf, painsOf, withPending, type DayData, type OutboxEntry } from './rows';
import { useSession } from './session';
import { useUploads } from './uploads';

/** Termina en el id de la cuenta: se borra con ella. */
const key = (userId: string) => `aviso-gym:${userId}`;
/** Sin nada leído de la nube todavía, cuenta lo que espera en el buzón. */
const NOTHING: DayData = { gym: [], bjj: [], nextBjj: null, energy: {}, pains: [], toReview: [] };

export interface ReminderSources {
  prefs: Pick<Prefs, 'reminder' | 'gymDays' | 'sick' | 'alarm'>;
  day: DayData | null;
  entries: OutboxEntry[];
  draft: Pick<Draft, 'started_at'> | null;
  /** Los audios que aún no suben. */
  audios: { recorded_at: string }[];
}

/** Recalcula los avisos de esta cuenta y los deja puestos. Repetirlo no cambia nada. */
export function refreshGymReminders(userId: string, { prefs, day, entries, draft, audios }: ReminderSources, now = Date.now()): void {
  const data = withPending(day ?? NOTHING, entries);
  const today = localDate(new Date(now));
  // Una sesión contada con la voz todavía no está anotada, pero ya fuiste.
  const started = [draft?.started_at, ...audios.map((a) => a.recorded_at), ...data.toReview.map((r) => r.created_at)];
  const state = gymReminders(readCache<ReminderState>(key(userId))?.value ?? null, {
    now,
    hour: prefs.reminder,
    gymDays: prefs.gymDays,
    activities: activitiesOf(data),
    pains: painsOf(data),
    sick: prefs.sick,
    alarm: prefs.alarm,
    tournamentOn: data.tournamentOn ?? null,
    startedToday: started.some((at) => !!at && localDate(new Date(at)) === today),
  });
  writeCache(key(userId), state);
  syncGymReminders(state.notices.filter((n) => n.at > now));
}

/** Va una vez, en _layout, dentro del buzón. Corre al abrir, al volver a la app y cuando cambia algo de lo que depende. */
export function useGymReminders(): void {
  const userId = useSession().session?.user.id;
  const [prefs] = usePrefs();
  const day = useSaved<DayData>(userId ? dayKey(userId) : null);
  // Solo cuándo se abrió: escribir en la hoja no vuelve a poner los avisos.
  const startedAt = useSaved<Draft>(userId ? draftKey(userId) : null)?.started_at;
  const { entries } = useOutbox();
  const { pending: audios } = useUploads();
  useEffect(() => {
    // Sin cuenta, ninguno: ni los semanales de una versión anterior.
    const run = () => {
      try {
        if (userId) refreshGymReminders(userId, { prefs, day, entries, draft: startedAt ? { started_at: startedAt } : null, audios });
        else syncGymReminders([]);
      } catch {
        // Sin espacio para recordar la cuenta, mejor callar que repetir.
        syncGymReminders([]);
      }
    };
    run();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && run());
    return () => sub.remove();
  }, [userId, prefs, day, startedAt, entries, audios]);
}
