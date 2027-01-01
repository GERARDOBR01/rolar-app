// Lo que no te gusta: los ejercicios que marcaste «No me gusta» al tocarlos en Entreno (decisión 0014).
// La rutina no los vuelve a proponer; se quitan en Tú. Viven en el teléfono, por cuenta, como tus rutinas y tus notas.
// Las reglas están en packages/core/src/exercise-prefs.ts. Pasarlo a la nube queda para cuando el entrenador lo necesite.
import { dislike, EMPTY_EXERCISE_PREFS, undislike, type ExercisePrefs } from '@rolar/core';
import { useCallback, useState } from 'react';

import { readCache, writeCache } from './cache';
import { useScreenFocus } from './focus';
import { useSession } from './session';

const key = (userId: string) => `exercise-prefs:${userId}`;

export const readExercisePrefs = (userId: string | undefined): ExercisePrefs =>
  userId ? { ...EMPTY_EXERCISE_PREFS, ...(readCache<ExercisePrefs>(key(userId))?.value ?? {}) } : EMPTY_EXERCISE_PREFS;

export function useExercisePrefs(): { prefs: ExercisePrefs; dislike: (id: string) => void; undislike: (id: string) => void } {
  const userId = useSession().session?.user.id;
  const [prefs, setPrefs] = useState(() => readExercisePrefs(userId));
  // Al volver a una pantalla: lo pudo cambiar otra (Entreno o Tú).
  useScreenFocus(useCallback(() => setPrefs(readExercisePrefs(userId)), [userId]));
  const change = useCallback(
    (f: (p: ExercisePrefs) => ExercisePrefs) => {
      if (!userId) return;
      const next = f(readExercisePrefs(userId));
      writeCache(key(userId), next);
      setPrefs(next);
    },
    [userId],
  );
  return {
    prefs,
    dislike: useCallback((id: string) => change((p) => dislike(p, id)), [change]),
    undislike: useCallback((id: string) => change((p) => undislike(p, id)), [change]),
  };
}
