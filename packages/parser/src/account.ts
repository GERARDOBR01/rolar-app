// Borrar tu cuenta (Google Play lo pide: desde la app y desde la web). Se borran tus audios del almacenamiento y luego tu
// usuario; todas tus tablas cuelgan de él con `on delete cascade`, así que con él se va todo lo tuyo: sesiones, series,
// jiu jitsu, dolores, cómo llegas, lo que oyó la voz, tus alias y lo que le dijiste al entrenador.
// La Edge Function `delete-account` solo conecta esto con Supabase; aquí está la lógica, probada con Vitest.

import { logInternal, readJson } from './http';

export interface DeleteAccountDeps {
  /** El usuario del token, o null si no es válido. */
  userFromToken(token: string): Promise<{ id: string } | null>;
  /** Las rutas de tus audios en el almacenamiento (`<tu id>/<archivo>`), en tandas, también las de subcarpetas. */
  listRecordings(userId: string, offset: number, limit: number): Promise<string[]>;
  removeRecordings(paths: string[]): Promise<void>;
  /** Borra el usuario: con él, en cascada, todas sus filas. */
  deleteUser(userId: string): Promise<void>;
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json; charset=utf-8' } });
const fail = (status: number, error: string) => json({ error }, status);

/** Cuántos audios se listan y se borran por tanda. */
export const RECORDING_BATCH = 100;
/** Tope de tandas: nadie graba diez mil audios; si pasa, algo anda mal y mejor no seguir en bucle. */
const MAX_BATCHES = 100;

/**
 * POST con `Authorization: Bearer <token del usuario>` y el cuerpo `{ "confirm": "borrar" }` (que no se dispare por error).
 * Solo borra la cuenta del token: nunca una que venga en la petición. Responde 200 { deleted: true, recordings }.
 * Si algo falla a medias, se puede repetir: borrar lo que ya no está no es error.
 */
export async function handleDeleteAccount(req: Request, deps: DeleteAccountDeps | (() => DeleteAccountDeps)): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return fail(405, 'Solo POST.');
  try {
    const d = typeof deps === 'function' ? deps() : deps;
    const token = req.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return fail(401, 'Falta el token del usuario.');
    const user = await d.userFromToken(token);
    if (!user) return fail(401, 'El token no es válido o ya venció.');
    const body = await readJson<{ confirm?: unknown }>(req);
    if (body?.confirm !== 'borrar') return fail(400, 'Falta confirmar: { "confirm": "borrar" }.');

    // Primero los audios: si se borrara antes el usuario, nada los volvería a encontrar.
    let removed = await sweep(d, user.id);
    await d.deleteUser(user.id);
    // Otro teléfono pudo subir uno entre medio. Ya sin cuenta no puede entrar ninguno más (interno.cabe_audio), así que
    // esta pasada es la última. Si falla, la cuenta ya se borró: se anota y la vigilancia lo encuentra como huérfano.
    removed += await sweep(d, user.id).catch((e: unknown) => (logInternal('delete-account, segunda pasada', e), 0));
    return json({ deleted: true, recordings: removed });
  } catch (e) {
    return fail(500, logInternal('delete-account', e));
  }
}

async function sweep(d: DeleteAccountDeps, userId: string): Promise<number> {
  let removed = 0;
  for (let k = 0; k < MAX_BATCHES; k++) {
    const paths = (await d.listRecordings(userId, 0, RECORDING_BATCH)).filter((p) => p.startsWith(`${userId}/`));
    if (!paths.length) return removed;
    await d.removeRecordings(paths);
    removed += paths.length;
    if (paths.length < RECORDING_BATCH) return removed;
  }
  // Antes se seguía y se borraba la cuenta con audios todavía ahí, que ya nadie podía encontrar.
  throw new Error('demasiados audios');
}
