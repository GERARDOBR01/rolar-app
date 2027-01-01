// Borrar tu cuenta (Tú > Cuenta): en la nube, la función delete-account borra tus audios y tu usuario, y con él, en
// cascada, todo lo tuyo. Luego se olvida lo tuyo en el teléfono (audios por subir, buzón, memoria, rutinas,
// preferencias) y se cierra la sesión. Sin señal no se puede: la nube tiene que confirmarlo.
import { File } from 'expo-file-system';

import { forgetCache } from './cache';
import { db } from './db';
import { signOut } from './sign-out';
import { errorMessage, supabase, timeoutSignal } from './supabase';

/** Borra la cuenta. Devuelve null si salió bien, o por qué no. */
export async function deleteAccount(userId: string): Promise<string | null> {
  try {
    const { error } = await supabase.functions.invoke('delete-account', { body: { confirm: 'borrar' }, signal: timeoutSignal(30_000) });
    if (error && !(await gone())) return await errorMessage(error);
  } catch (e) {
    if (!(await gone())) return await errorMessage(e);
  }
  forgetLocal(userId);
  await signOut().catch(() => undefined);
  // Otra vez: una lectura que venía en camino pudo guardar algo entre una cosa y la otra.
  forgetLocal(userId);
  return null;
}

/** La cuenta ya no existe: un intento de antes sí la borró y se perdió la respuesta. Lo del teléfono también se tiene que ir. */
const gone = () =>
  supabase.auth.getUser().then(
    ({ error }) => error?.code === 'user_not_found',
    () => false,
  );

/** Lo tuyo en el teléfono: los audios que esperaban subir, el buzón y todo lo guardado con tu id (`…:<id>`). */
export function forgetLocal(userId: string) {
  for (const { file_uri } of db.getAllSync<{ file_uri: string }>('select file_uri from uploads where user_id = ?', [userId])) {
    try {
      new File(file_uri).delete();
    } catch {
      // Ya no estaba: no importa.
    }
  }
  db.runSync('delete from uploads where user_id = ?', [userId]);
  db.runSync('delete from outbox where user_id = ?', [userId]);
  forgetCache(userId);
}
