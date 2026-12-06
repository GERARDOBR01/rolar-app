// Los programas del libro con los cambios de la nube (decisión 0031): la app trae los suyos y la tabla remote_programs
// los cambia, agrega o esconde sin sacar otra versión. Se pintan al instante con lo último guardado (o los de la app)
// y lo nuevo llega por detrás. Lo mal escrito se ignora (mergePrograms en el catálogo).
//
// Publicar solo lo puede quien está en app_admins: la base lo impide a los demás (RLS), y la app ni enseña el botón.
import { mergePrograms, PROGRAMS, validProgram, type Program, type RemoteProgram } from '@rolar/catalog';
import { useCallback, useEffect, useMemo } from 'react';

import { useCached } from './cache';
import { useSession } from './session';
import { supabase, timeoutSignal } from './supabase';

const KEY = 'remote-programs';

async function fetchRemote(): Promise<RemoteProgram[]> {
  const { data, error } = await supabase.from('remote_programs').select('id, data, hidden').abortSignal(timeoutSignal());
  if (error) throw error;
  return (data ?? []) as RemoteProgram[];
}

/** Los programas que se ven: los de la app con lo de la nube encima. Sin señal, lo último que llegó. */
export function usePrograms(): { programs: Program[]; remote: RemoteProgram[]; reload: () => Promise<void> } {
  const cached = useCached(KEY, fetchRemote);
  const { reload } = cached;
  useEffect(() => {
    void reload();
  }, [reload]);
  const remote = useMemo(() => cached.data ?? [], [cached.data]);
  const programs = useMemo(() => mergePrograms(PROGRAMS, remote), [remote]);
  return { programs, remote, reload };
}

async function fetchAdmin(userId: string): Promise<boolean> {
  const { data, error } = await supabase.from('app_admins').select('user_id').eq('user_id', userId).abortSignal(timeoutSignal()).maybeSingle();
  if (error) throw error;
  return !!data;
}

/** Si tu cuenta puede publicar programas para todos. Sin señal, lo último que se supo. */
export function useIsAdmin(): boolean {
  const userId = useSession().session?.user.id ?? null;
  const fetcher = useCallback(() => (userId ? fetchAdmin(userId) : Promise.resolve(false)), [userId]);
  const cached = useCached(userId ? `is-admin:${userId}` : null, fetcher);
  const { reload } = cached;
  useEffect(() => {
    void reload();
  }, [reload]);
  return cached.data === true;
}

/** Sube un programa para todos. Lo valida antes: lo que no pasaría en los teléfonos, no sube. */
export async function publishProgram(p: Program): Promise<void> {
  if (!validProgram(p.id, p)) throw new Error('El programa no es válido: revisa que cada día tenga ejercicios.');
  const { error } = await supabase.from('remote_programs').upsert({ id: p.id, data: p, hidden: false }).abortSignal(timeoutSignal());
  if (error) throw error;
}

/** Lo esconde para todos (sigue en la tabla; se vuelve a enseñar publicándolo). */
export async function hideProgram(id: string): Promise<void> {
  const { error } = await supabase.from('remote_programs').upsert({ id, data: { id }, hidden: true }).abortSignal(timeoutSignal());
  if (error) throw error;
}

/** Quita lo de la nube: vuelve el programa como viene en la app. */
export async function restoreProgram(id: string): Promise<void> {
  const { error } = await supabase.from('remote_programs').delete().eq('id', id).abortSignal(timeoutSignal());
  if (error) throw error;
}
