// El camino completo de una grabación: oído → cerebro (con respaldo) → validar → anclar al texto.
// Es el mismo que usa el Lab. Lo corre la Edge Function `parse-recording`; aquí no hay red ni base de datos,
// solo los adaptadores que le pasen, para poder probarlo con dobles.
import { CATALOG_VERSION, type GymLog } from '@rolar/catalog';

import { parseWithFallback, type ParseAttempt } from './fallback';
import { groundLog } from './ground';
import { PARSER_VERSION, speechPrompt } from './prompt';
import { ProviderError, unspent, type GymParser, type SpeechToText, type UserAlias } from './types';

export interface ProcessInput {
  audio: Uint8Array;
  mime: string;
  /** En orden: el primero es el principal; los demás, respaldo (si uno falla, se prueba el siguiente). */
  ears: SpeechToText[];
  /** En orden: el primero es el principal; los demás, respaldo. */
  brains: GymParser[];
  /** Idioma principal (ISO 639-1). */
  language?: string;
  /**
   * Cómo dice esta persona algunos ejercicios, del más reciente al más antiguo. Van a la pista del oído, al prompt
   * del cerebro y al anclaje: lo que ya corrigió una vez no se le vuelve a preguntar.
   */
  aliases?: UserAlias[];
  /** Tiempo máximo por intento de cerebro. */
  timeoutMs?: number;
}

export interface ProcessResult {
  /** Qué oído respondió; si ninguno, el principal. */
  sttProvider: string;
  /** Por qué no respondió el oído principal. Null si no hizo falta. */
  sttFallbackReason: string | null;
  /** Null si el oído falló. */
  transcript: string | null;
  /** Quién respondió; si nadie, el principal. */
  parserName: string;
  parserVersion: string;
  catalogVersion: number;
  /** Lo que devolvió el modelo, tal cual. */
  raw: unknown;
  /** El registro validado y anclado al texto. Null si no salió ninguno. */
  log: GymLog | null;
  /** Lo que el anclaje quitó o dejó como pregunta, para mostrarlo al confirmar. */
  notes: string[];
  warnings: string[];
  /** Por qué no salió un registro. Vacío si salió. */
  errors: string[];
  attempts: ParseAttempt[];
  fallbackReason: string | null;
  /** Quién no contestó por su lado (sin cuota, caído). Más tarde puede salir: el audio no se da por procesado. */
  down: 'ear' | 'brain' | null;
  /** Con `down`: dijo que no antes de trabajar, así que eso no gastó cuota. */
  unspent: boolean;
  /** Los segundos que contó el oído, si los dijo. */
  heardSeconds: number | null;
  ms: number;
}

/** Menos letras o números que esto en la transcripción cuenta como silencio: no se gasta cuota del cerebro. */
const MIN_SPOKEN_CHARS = 3;

export function isSilence(transcript: string): boolean {
  return transcript.replace(/[^\p{L}\p{N}]/gu, '').length < MIN_SPOKEN_CHARS;
}

/** El proveedor no quiso este audio o esta petición, y no la va a querer después. Sin cuota, sin permiso o caído sí puede cambiar. */
const refused = (e: unknown) => e instanceof ProviderError && [400, 413, 415, 422].includes(e.status);

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

export async function processRecording(input: ProcessInput): Promise<ProcessResult> {
  const started = Date.now();
  const base: Omit<ProcessResult, 'ms' | 'transcript' | 'errors'> = {
    sttProvider: input.ears[0]?.name ?? 'ninguno',
    sttFallbackReason: null,
    parserName: input.brains[0]?.name ?? 'ninguno',
    parserVersion: PARSER_VERSION,
    catalogVersion: CATALOG_VERSION,
    raw: null,
    log: null,
    notes: [],
    warnings: [],
    attempts: [],
    fallbackReason: null,
    down: null,
    unspent: false,
    heardSeconds: null,
  };
  const done = (r: Omit<ProcessResult, 'ms'>): ProcessResult => ({ ...r, ms: Date.now() - started });

  if (input.ears.length === 0 || input.brains.length === 0) {
    return done({ ...base, transcript: null, errors: ['Falta configurar el oído o el cerebro.'] });
  }

  // Oídos en orden: el primero que responda gana. Sin oído no hay registro, por eso también tiene respaldo.
  // En la pista del oído lo que más pesa va al final: los alias más recientes, últimos.
  const aliases = input.aliases ?? [];
  const opts = { language: input.language ?? 'es', prompt: speechPrompt([...aliases].reverse().map((a) => a.term)) };
  const earErrors: string[] = [];
  let transcript: string | null = null;
  let earDown = false;
  let earSpent = false;
  for (const ear of input.ears) {
    try {
      const heard = await ear.transcribe(input.audio, input.mime, opts);
      transcript = typeof heard === 'string' ? heard : heard.text;
      base.heardSeconds = typeof heard === 'string' ? null : (heard.seconds ?? null);
      base.sttProvider = ear.name;
      break;
    } catch (e) {
      earErrors.push(`${ear.name}: ${errText(e)}`);
      if (!refused(e)) earDown = true;
      if (!unspent(e)) earSpent = true;
    }
  }
  base.sttFallbackReason = earErrors[0] ?? null;
  if (transcript === null) {
    return done({ ...base, down: earDown ? 'ear' : null, unspent: !earSpent, transcript: null, errors: [`Ningún oído respondió. ${earErrors.join(' · ')}`] });
  }

  if (isSilence(transcript)) {
    return done({ ...base, transcript, errors: ['No se oyó nada en el audio.'] });
  }

  const r = await parseWithFallback(input.brains, transcript, { timeoutMs: input.timeoutMs ?? 20_000, context: { aliases } });
  if (!r.ok) {
    return done({ ...base, down: r.down ? 'brain' : null, unspent: r.unspent, transcript, attempts: r.attempts, errors: [`Ningún cerebro dio un registro válido: ${r.reason}`] });
  }
  const grounded = groundLog(r.log, transcript, aliases);
  return done({
    ...base,
    transcript,
    parserName: r.brain,
    raw: r.raw,
    log: grounded.log,
    notes: grounded.notes,
    warnings: r.warnings,
    errors: [],
    attempts: r.attempts,
    fallbackReason: r.fallbackReason,
  });
}

/** La fila de `parses` tal como la guarda la Edge Function. Ver la migración `*_parses_grounded_and_confirmed.sql`. */
export interface ParseRow {
  recording_id: string;
  user_id: string;
  stt_provider: string;
  stt_fallback_reason: string | null;
  transcript: string | null;
  parser_name: string;
  parser_version: string;
  catalog_version: number;
  raw_json: unknown;
  log_json: GymLog | null;
  ground_notes: string[];
  warnings: string[];
  errors: string[];
  attempts: ParseAttempt[];
  fallback_reason: string | null;
  duration_ms: number;
}

export function toParseRow(r: ProcessResult, ids: { recordingId: string; userId: string }): ParseRow {
  return {
    recording_id: ids.recordingId,
    user_id: ids.userId,
    stt_provider: r.sttProvider,
    stt_fallback_reason: r.sttFallbackReason,
    transcript: r.transcript,
    parser_name: r.parserName,
    parser_version: r.parserVersion,
    catalog_version: r.catalogVersion,
    raw_json: r.raw ?? null,
    log_json: r.log,
    ground_notes: r.notes,
    warnings: r.warnings,
    errors: r.errors,
    attempts: r.attempts,
    fallback_reason: r.fallbackReason,
    duration_ms: r.ms,
  };
}
