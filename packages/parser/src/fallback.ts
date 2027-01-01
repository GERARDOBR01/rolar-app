import type { GymLog } from '@rolar/catalog';

import { looksDegenerate } from './json';
import { type GymParser, type ParseContext, unspent } from './types';
import { validateGymLog } from './validate';

export interface ParseAttempt {
  brain: string;
  ms: number;
  /** Por qué no sirvió. Vacío en el intento que respondió bien. */
  error?: string;
}

export type ParseOutcome =
  | {
      ok: true;
      log: GymLog;
      /** Lo que devolvió el modelo tal cual, para guardarlo junto al registro. */
      raw: unknown;
      /** Quién respondió. */
      brain: string;
      warnings: string[];
      attempts: ParseAttempt[];
      /** Por qué no respondió el primero a la primera. Null si no hizo falta. */
      fallbackReason: string | null;
    }
  | {
      ok: false;
      attempts: ParseAttempt[];
      reason: string;
      /** Ninguno contestó (sin cuota, caído, lento): más tarde puede salir. Falso si alguno contestó algo que no sirve. */
      down: boolean;
      /** Todos dijeron que no antes de trabajar: no gastó cuota. */
      unspent: boolean;
    };

export interface FallbackOptions {
  /** Tiempo máximo por intento. Pasado eso se da por perdido (la llamada sigue, pero ya no se espera). */
  timeoutMs?: number;
  /** Intentos con el primer cerebro antes de pasar al siguiente. Los de respaldo tienen uno cada uno. */
  firstBrainTries?: number;
  /** Lo que se sabe de quien habla (sus alias). Se pasa igual a todos los cerebros. */
  context?: ParseContext;
}

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`tardó más de ${Math.round(ms / 1000)} s`)), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Pasa el texto por los cerebros en orden hasta tener un registro válido:
 * - el primero se reintenta (por defecto, una vez más);
 * - luego cada cerebro de respaldo, una vez.
 * Un intento falla si el proveedor da error, tarda demasiado, no devuelve JSON, el JSON no pasa `validateGymLog`
 * o trae texto repetido en bucle.
 */
export async function parseWithFallback(brains: GymParser[], transcript: string, opts: FallbackOptions = {}): Promise<ParseOutcome> {
  const timeoutMs = opts.timeoutMs ?? 15_000;
  const plan = brains.flatMap((b, i) => Array.from({ length: i === 0 ? (opts.firstBrainTries ?? 2) : 1 }, () => b));
  const attempts: ParseAttempt[] = [];
  let answered = false;
  let spent = false;
  for (const brain of plan) {
    const started = Date.now();
    const fail = (error: string) => attempts.push({ brain: brain.name, ms: Date.now() - started, error });
    let raw: unknown;
    try {
      raw = await withTimeout(brain.parseText(transcript, opts.context), timeoutMs);
    } catch (e) {
      fail(errText(e));
      spent ||= !unspent(e);
      continue;
    }
    answered = true;
    const v = validateGymLog(raw);
    if (!v.ok) {
      fail(`registro inválido: ${v.errors.slice(0, 3).join('; ')}`);
      continue;
    }
    if (looksDegenerate(JSON.stringify(v.log))) {
      fail('el registro trae texto repetido en bucle');
      continue;
    }
    attempts.push({ brain: brain.name, ms: Date.now() - started });
    const failed = attempts.slice(0, -1);
    return {
      ok: true,
      log: v.log,
      raw,
      brain: brain.name,
      warnings: v.warnings,
      attempts,
      fallbackReason: failed.length ? failed.map((a) => `${a.brain}: ${a.error}`).join(' · ') : null,
    };
  }
  return {
    ok: false,
    down: !answered,
    unspent: !answered && !spent,
    attempts,
    reason: attempts.length ? attempts.map((a) => `${a.brain}: ${a.error}`).join(' · ') : 'No hay cerebros configurados',
  };
}
