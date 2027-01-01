// Lo que el entrenador entiende de lo que le cuentas: «vengo desvelado, me molesta la rodilla y mañana rolo».
// Es solo lectura de tus palabras. Qué entrenar lo siguen decidiendo las reglas (packages/core/src/coach.ts): el
// modelo no puede proponer nada que no quepa aquí.
import { z } from 'zod';

import { Joint } from './joint';

export const COACH_VERSION = 'coach-2';

export const CoachBjjKind = z.enum(['technique', 'sparring', 'mixed', 'competition']);
/** Señales de alarma (decisión 0085): el teléfono las busca primero (packages/core/src/alarm.ts); la IA, por si se le escapó una. */
export const CoachAlarm = z.enum(['chest', 'breath', 'faint', 'head', 'nerve', 'deformity', 'rhabdo', 'self_harm']);
export type CoachAlarm = z.infer<typeof CoachAlarm>;
const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const fields = {
  /** `question` cuando preguntas por tu historial en vez de contar cómo llegas. */
  kind: z.enum(['checkin', 'question']),
  /** Algo que no espera a un entrenador. Con esto, lo demás no importa. */
  alarm: CoachAlarm,
  energy: z.enum(['low', 'normal', 'high']),
  /** 0: ya no duele. 1: molestia. 2: duele. 3: fuerte. */
  pains: z.array(z.object({ joint: Joint, level: z.number().int().min(0).max(3) })).max(9),
  next_bjj: z.object({ date: IsoDate, kind: CoachBjjKind }),
  /** Un jiu jitsu que ya pasó y se contó de paso («ayer rolé»). */
  bjj_done: z.object({
    date: IsoDate,
    kind: CoachBjjKind,
    minutes: z.number().int().min(10).max(300).optional(),
    rpe: z.number().min(1).max(10).optional(),
  }),
  /** Minutos que tienes hoy para entrenar. */
  minutes: z.number().int().min(10).max(240),
  /** Lo que pides hacer hoy. */
  wants: z.enum(['push', 'pull', 'legs', 'rest']),
  question: z.object({
    exercise_id: z.string().regex(/^[a-z0-9_]+$/),
    /** `last`: la última vez. `best`: la mejor marca. `weight`: cuándo moviste ese peso. */
    ask: z.enum(['last', 'best', 'weight']),
    weight: z.number().positive().optional(),
    unit: z.enum(['kg', 'lb']).optional(),
  }),
  /** Una línea del entrenador, en su tono. Opcional: si falta, hablan las razones de las reglas. */
  note: z.string().max(240),
} as const;

export const CoachRead = z.object(fields).partial().required({ kind: true });
export type CoachRead = z.infer<typeof CoachRead>;

/**
 * Lo que devolvió el modelo, campo por campo: lo que no cumple se tira y lo demás se queda. Así un campo mal
 * formado no arruina la lectura entera. Null si no hay ni un objeto.
 */
export function parseCoachRead(raw: unknown): CoachRead | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out: Record<string, unknown> = {};
  for (const [key, schema] of Object.entries(fields)) {
    const value = (raw as Record<string, unknown>)[key];
    if (value === null || value === undefined || value === '') continue;
    const parsed = schema.safeParse(value);
    if (parsed.success) out[key] = parsed.data;
  }
  if (!out.kind) out.kind = out.question ? 'question' : 'checkin';
  return out as CoachRead;
}

/** El mismo esquema como JSON Schema, para pedirle al modelo salida estructurada. */
export const coachReadJsonSchema = (): Record<string, unknown> => {
  const { $schema: _ignored, ...schema } = z.toJSONSchema(CoachRead, { io: 'input', unrepresentable: 'any' }) as Record<string, unknown>;
  return schema;
};
