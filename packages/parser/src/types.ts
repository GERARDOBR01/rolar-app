// El adaptador: todo proveedor de IA se ve igual para el resto del código.
// Solo usa fetch, sin APIs de Node, para poder correr también en las Edge Functions (Deno).

/** Cómo dice una persona un ejercicio, aprendido de sus correcciones (tabla `user_aliases`). */
export interface UserAlias {
  /** Normalizado: minúsculas y sin acentos. */
  term: string;
  exercise_id: string;
}

/** Lo que el cerebro sabe de quien habla, además del catálogo. */
export interface ParseContext {
  aliases?: UserAlias[];
}

export interface GymParser {
  /** Identificador estable, p. ej. "gemini:gemini-2.5-flash". Se guarda junto a cada resultado. */
  name: string;
  /** Devuelve el JSON tal como lo dio el modelo. Validarlo es trabajo de `validateGymLog`. */
  parseText(transcript: string, context?: ParseContext): Promise<unknown>;
}

/** Un cerebro para cualquier pregunta con respuesta en JSON (el entrenador). `key` es un campo que la respuesta debe traer. */
export interface JsonBrain {
  name: string;
  ask(input: { system: string; user: string; schemaName: string; schema: Record<string, unknown>; key: string }): Promise<unknown>;
}

/** Un proveedor que entiende el audio directamente, sin pasar por texto. */
export interface GymAudioParser {
  name: string;
  parseAudio(audio: Uint8Array, mime: string): Promise<unknown>;
}

export interface TranscribeOptions {
  /** Idioma principal (ISO 639-1). El usuario puede mezclar inglés igualmente. */
  language: string;
  /** La pista de vocabulario ya armada (ver `speechPrompt`): ayuda a que "banca" no salga como "vanca". Vacía, sin pista. */
  prompt: string;
}

/** El "oído": convierte audio en texto. */
export interface SpeechToText {
  name: string;
  transcribe(audio: Uint8Array, mime: string, opts: TranscribeOptions): Promise<string | Heard>;
}

/** Lo que se oyó y, si el proveedor lo dice, cuántos segundos contó: es lo que cobra de la cuota. */
export interface Heard {
  text: string;
  seconds?: number;
}

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** Segundos que el proveedor pide esperar antes de reintentar, si lo dijo. */
    readonly retryAfterS?: number,
  ) {
    super(message);
  }
}

/** Dijo que no antes de trabajar (sin cuota o sin permiso): eso no gastó. De un error del servidor o una espera larga no se sabe. */
export const unspent = (e: unknown) => e instanceof ProviderError && [401, 403, 429].includes(e.status);
