// Lo que ya se guardó en la nube: sesiones de gym y jiu jitsu, lo que falta revisar y tu contexto de hoy.
// Lo comparten Hoy y Diario. Cómo se vuelve cada fila lo que usan las pantallas está en rows.ts.
import { addDays, localDate, type Energy } from '@rolar/core';

import { supabase, timeoutSignal } from './supabase';
import type { BjjRow, DayData, HistoryData, PainRow, PendingParse, SessionRow } from './rows';

export * from './rows';

const SESSION_COLUMNS =
  'id, parse_id, performed_at, duration_min, session_rpe, source, intensity, gym_exercises(position, exercise_id, superset_group, gym_sets(position, reps, weight, unit, per_side, duration_s, to_failure, rpe, rir, set_type))';

/** Las sesiones de gym confirmadas, de la más reciente a la más antigua. */
export async function fetchSessions(limit: number): Promise<SessionRow[]> {
  const { data, error } = await supabase
    .from('gym_sessions')
    .select(SESSION_COLUMNS)
    .order('performed_at', { ascending: false })
    .limit(limit)
    .abortSignal(timeoutSignal());
  if (error) throw error;
  return data as unknown as SessionRow[];
}

export async function fetchBjj(limit: number): Promise<BjjRow[]> {
  const { data, error } = await supabase
    .from('bjj_sessions')
    .select('id, performed_at, kind, duration_min, rpe, note')
    .order('performed_at', { ascending: false })
    .limit(limit)
    .abortSignal(timeoutSignal());
  if (error) throw error;
  return data as BjjRow[];
}

/** Los registros que falta revisar. Si una grabación se procesó más de una vez, solo cuenta lo más reciente. */
export async function fetchPending(): Promise<PendingParse[]> {
  const { data, error } = await supabase
    .from('parses')
    .select('id, recording_id, created_at, log_json')
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(50)
    .abortSignal(timeoutSignal());
  if (error) throw error;
  const seen = new Set<string>();
  return (data as PendingParse[]).filter((r) => !seen.has(r.recording_id) && seen.add(r.recording_id));
}

/** Las sesiones que lee Hoy, a lo más. */
export const DAY_LIMITS = { gym: 40, bjj: 30 };

/** Lo que necesita Hoy: lo entrenado (para la fatiga y la rotación), tu próximo jiu jitsu, cómo llegas y qué te duele. */
export async function fetchDay(): Promise<DayData> {
  const since = addDays(localDate(new Date()), -7);
  const [gym, bjj, toReview, profile, checkins, pains] = await Promise.all([
    fetchSessions(DAY_LIMITS.gym),
    fetchBjj(DAY_LIMITS.bjj),
    fetchPending(),
    supabase.from('profiles').select('next_bjj_on, next_bjj_kind, tournament_on').abortSignal(timeoutSignal()).maybeSingle(),
    supabase.from('checkins').select('day, energy').gte('day', since).abortSignal(timeoutSignal()),
    supabase.from('pains').select('id, joint, level, started_on, ended_on').is('ended_on', null).abortSignal(timeoutSignal()),
  ]);
  for (const r of [profile, checkins, pains]) if (r.error) throw r.error;
  const p = profile.data as { next_bjj_on: string | null; next_bjj_kind: BjjRow['kind'] | null; tournament_on: string | null } | null;
  const energy: Record<string, Energy> = {};
  for (const c of (checkins.data ?? []) as { day: string; energy: Energy | null }[]) if (c.energy) energy[c.day] = c.energy;
  return {
    gym,
    bjj,
    toReview,
    nextBjj: p?.next_bjj_on && p.next_bjj_kind ? { date: p.next_bjj_on, kind: p.next_bjj_kind } : null,
    tournamentOn: p?.tournament_on ?? null,
    energy,
    pains: (pains.data ?? []) as PainRow[],
  };
}

/** Lo que muestra Diario: hasta 250 sesiones de gym y 200 de jiu jitsu (un año, la estela). Comparten la memoria. */
export async function fetchHistory(): Promise<HistoryData> {
  const [gym, bjj, pains] = await Promise.all([
    fetchSessions(250),
    fetchBjj(200),
    // Todos, abiertos y cerrados: el historial de Tu cuerpo (los más nuevos primero).
    supabase.from('pains').select('id, joint, level, started_on, ended_on').order('started_on', { ascending: false }).limit(200).abortSignal(timeoutSignal()),
  ]);
  if (pains.error) throw pains.error;
  return { gym, bjj, pains: (pains.data ?? []) as PainRow[] };
}
