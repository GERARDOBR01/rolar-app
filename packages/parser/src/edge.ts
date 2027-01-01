// Lógica HTTP de la Edge Function `parse-recording`, sin Deno ni Supabase: recibe todo como dependencias para poder
// probarla en Node. `supabase/functions/parse-recording/index.ts` la conecta con la base de datos y el Storage.
// Este archivo es la entrada del bundle (`npm run fn:build`): lo que exporta es lo que la función puede usar.
import { audioSeconds } from './audio';
import { logInternal, readJson } from './http';
import { processRecording, toParseRow, type ParseRow } from './pipeline';
import { PARSER_VERSION } from './prompt';
import type { GymParser, SpeechToText, UserAlias } from './types';

export { cloudflareBrain, cloudflareParser } from './providers/cloudflare';
export { geminiBrain, geminiParser } from './providers/gemini';
export { handleCoach } from './coach';
export { handleDeleteAccount } from './account';
export type { DeleteAccountDeps } from './account';
export type { CoachDeps, CoachTurn } from './coach';
export { cloudflareWhisper } from './stt/cloudflare-whisper';
export { geminiTranscriber } from './stt/gemini-audio';
export { PARSER_VERSION } from './prompt';
export type { ParseRow } from './pipeline';
export type { GymParser, JsonBrain, SpeechToText, UserAlias } from './types';

export interface RecordingRef {
  id: string;
  storage_path: string;
  mime: string;
}

export interface EdgeDeps {
  /** Quién llama, a partir de su token. Null si el token no sirve. */
  userFromToken(token: string): Promise<{ id: string } | null>;
  /** La grabación, solo si es de ese usuario. */
  getRecording(id: string, userId: string): Promise<RecordingRef | null>;
  /**
   * El procesamiento más reciente de esa grabación con esa versión del parser que sí dio un registro, si existe.
   * Uno que no dio registro (sin cuota, el oído caído) no cuenta: vale la pena intentar otra vez.
   */
  existingParse(recordingId: string, userId: string, parserVersion: string): Promise<Record<string, unknown> | null>;
  download(storagePath: string): Promise<Uint8Array>;
  /** Los alias personales del usuario, del más reciente al más antiguo: para el oído, el cerebro y el anclaje. */
  aliases(userId: string): Promise<UserAlias[]>;
  /** Guarda la fila y la devuelve como quedó. */
  insertParse(row: ParseRow): Promise<Record<string, unknown>>;
  /** En orden: principal y respaldo. */
  ears: SpeechToText[];
  brains: GymParser[];
  /**
   * Aparta uno de los `max` audios de hoy (UTC) de este usuario, con lo que va a costar; false si a esta persona o a todos ya no les
   * queda. La cuota gratis de la IA es de todos (decisiones 0019, 0069 y 0099). Sin esto, no hay tope.
   */
  takeTurn?(userId: string, max: number, cost: number): Promise<boolean>;
  /** Corrige lo apartado: negativo devuelve el turno (la IA no llegó a contestar); positivo cobra lo que costó de más. */
  settleTurn?(userId: string, extra: number): Promise<void>;
}

/** Cuántos audios se procesan al día por usuario. Lo ya procesado (lo que devuelve `existingParse`) no cuenta. */
export const MAX_PARSES_PER_DAY = 12;

/** Lo que deja grabar la app son cinco minutos (apps/mobile/src/app/grabar.tsx), y uno de margen. */
export const MAX_AUDIO_SECONDS = 6 * 60;

/** Cinco minutos a 64 kbps pesan 2.4 MB; a 128, 4.8. Más que eso no salió de la app. */
export const MAX_AUDIO_BYTES = 6 * 1024 * 1024;

/** Lo que cuesta, en las unidades de Cloudflare (10 000 gratis al día, docs/research/voz.md): un minuto de oído y una lectura del cerebro. */
const COST_PER_MINUTE = 47;
const COST_BRAIN = 150;
export const voiceCost = (seconds: number) => COST_BRAIN + Math.ceil((seconds / 60) * COST_PER_MINUTE);

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json; charset=utf-8' } });
}

const fail = (status: number, error: string) => json({ error }, status);

/**
 * POST { recording_id, force? } con `Authorization: Bearer <token del usuario>`.
 * Procesa la grabación y guarda una fila nueva en `parses`. Responde 201 con la fila, aunque no haya salido un registro
 * (en ese caso `log_json` es null y `errors` dice por qué).
 * Si la grabación ya dio un registro con esta versión del parser, responde 200 con esa fila sin gastar cuota: así el
 * teléfono puede repetir la llamada cuando se le pierde la respuesta. Para reprocesar a propósito, `force: true`
 * (la fila vieja se queda).
 */
export async function handleParseRecording(req: Request, deps: EdgeDeps | (() => EdgeDeps)): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return fail(405, 'Solo POST.');
  try {
    return await handle(req, typeof deps === 'function' ? deps() : deps);
  } catch (e) {
    return fail(500, logInternal('parse-recording', e));
  }
}

async function handle(req: Request, deps: EdgeDeps): Promise<Response> {

  const token = req.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return fail(401, 'Falta el token del usuario.');
  const user = await deps.userFromToken(token);
  if (!user) return fail(401, 'El token no es válido o ya venció.');

  const body = await readJson<{ recording_id?: unknown; force?: unknown }>(req);
  const recordingId = body?.recording_id;
  if (typeof recordingId !== 'string' || !UUID.test(recordingId)) return fail(400, 'Falta recording_id (uuid).');

  const rec = await deps.getRecording(recordingId, user.id);
  // La función baja con permisos de dueño: solo de la carpeta de quien llama, diga lo que diga la fila.
  if (!rec || !rec.storage_path.startsWith(`${user.id}/`) || rec.storage_path.includes('..')) return fail(404, 'No existe esa grabación o no es tuya.');

  if (body?.force !== true) {
    const done = await deps.existingParse(rec.id, user.id, PARSER_VERSION);
    if (done) return json(done, 200);
  }

  let audio: Uint8Array;
  try {
    audio = await deps.download(rec.storage_path);
  } catch (e) {
    logInternal('parse-recording, bajar el audio', e);
    return fail(502, 'No se pudo abrir el audio. Se vuelve a intentar solo.');
  }
  if (audio.byteLength === 0) return fail(422, 'El audio está vacío.');
  if (audio.byteLength > MAX_AUDIO_BYTES) return fail(413, 'El audio pesa demasiado.');
  // La cuota de la IA se gasta por minuto y es de todos: un archivo chico de mala calidad puede traer horas.
  const seconds = audioSeconds(audio);
  if (!seconds) return fail(422, 'No se pudo leer ese audio. Cuéntalo otra vez o anótalo a mano.');
  if (seconds > MAX_AUDIO_SECONDS) return fail(413, `El audio pasa de ${MAX_AUDIO_SECONDS / 60} minutos. Cuéntalo en partes.`);

  // Al final, ya con un audio que sirve: lo que no llega a la IA no gasta turno.
  const cost = voiceCost(seconds);
  if (deps.takeTurn && !(await deps.takeTurn(user.id, MAX_PARSES_PER_DAY, cost))) {
    return fail(429, 'Por hoy ya no alcanza la voz. Tu audio sigue en el teléfono: reinténtalo mañana, o anótala a mano.');
  }

  // Sin alias se procesa igual: son una ayuda, no un requisito.
  const aliases = await deps.aliases(user.id).catch(() => []);
  const result = await processRecording({ audio, mime: rec.mime, ears: deps.ears, brains: deps.brains, aliases });
  const settle = (extra: number) => deps.settleTurn?.(user.id, extra).catch((e: unknown) => void logInternal('parse-recording, corregir el turno', e));
  // Un archivo hecho a mano puede traer más sonido del que declara (decisión 0099): lo que el oído contó de más se cobra, y a quien lo mandó
  // ya no le alcanza para otro hoy.
  if (result.heardSeconds !== null && result.heardSeconds > seconds + 60) await settle(voiceCost(result.heardSeconds) - cost);
  // La IA no contestó: no se da por procesado, para que el teléfono no borre su copia y lo intente después.
  if (result.down) {
    logInternal('parse-recording, la IA no contestó', result.errors.join(' | '));
    // Solo regresa lo que es seguro que no se gastó: si no, un archivo que tumba al oído se repetiría sin límite.
    if (result.unspent) await settle(result.down === 'ear' ? -cost : -COST_BRAIN);
    return fail(503, 'La voz no está disponible en este momento. Tu audio sigue guardado y se vuelve a intentar.');
  }
  const row = await deps.insertParse(toParseRow(result, { recordingId: rec.id, userId: user.id }));
  return json(row, 201);
}
