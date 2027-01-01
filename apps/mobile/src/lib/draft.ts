// El entreno en curso, guardado en el teléfono con cada cambio: si la app se cierra en el gym, no se pierde nada.
// Uno a la vez por cuenta. Se borra al guardarlo (pasa al buzón de salida) o al descartarlo.
import { hasStarted, isLeftOpen, type Draft } from '@rolar/core';

import { clearCache, readCache, writeCache } from './cache';
import { endRest } from './rest-timer';

/** Dónde se guarda: el aviso de gym lo escucha para callar si ya abriste la hoja (gym-reminder.ts). */
export const draftKey = (userId: string) => `entreno:${userId}`;

export const readDraft = (userId: string): Draft | null => readCache<Draft>(draftKey(userId))?.value ?? null;
/** El entreno que ocupa Hoy: uno empezado, o el de otro día por contestar. La hoja que solo miraste no (decisión 0091). */
export const startedDraft = (userId: string): Draft | null => {
  const d = readDraft(userId);
  return d && hasStarted(d, Date.now()) ? d : null;
};
/** El que va en la barra («Seguir»): uno que se quedó abierto de otro día no, ese lo pregunta Hoy. */
export const liveDraft = (userId: string): Draft | null => {
  const d = startedDraft(userId);
  return d && isLeftOpen(d, Date.now()) ? null : d;
};
export const saveDraft = (userId: string, d: Draft) => writeCache(draftKey(userId), d);
/** Al guardarlo o descartarlo. El descanso se va con él: sin entreno no hay a qué serie volver. */
export const clearDraft = (userId: string) => {
  endRest(userId);
  clearCache(draftKey(userId));
};

/** Dónde Hoy guarda lo último que leyó de la nube: el entreno lo usa para armar la rutina, también sin señal. */
export const dayKey = (userId: string) => `dia:${userId}`;
export const historyKey = (userId: string) => `historial2:${userId}`;
