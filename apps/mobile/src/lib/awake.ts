// Al llegar a una pantalla y también al volver a la app con ella abierta. El teléfono casi nunca cierra la app: si se
// quedó en Hoy en la noche, en la mañana sigue ahí, y sin esto proponía el entreno de ayer (decisión 0071).
import { useFocusEffect } from 'expo-router';
import { localDate } from '@rolar/core';
import { useCallback, useState } from 'react';
import { AppState } from 'react-native';

/** `run` debe ser estable (useCallback). */
export function useOnAwake(run: () => void) {
  useFocusEffect(
    useCallback(() => {
      run();
      const sub = AppState.addEventListener('change', (s) => s === 'active' && run());
      return () => sub.remove();
    }, [run]),
  );
}

/** La fecha de hoy, que también cambia si la pantalla se quedó abierta de un día para otro. */
export function useToday(): string {
  const [today, setToday] = useState(() => localDate(new Date()));
  useOnAwake(useCallback(() => setToday(localDate(new Date())), []));
  return today;
}

/**
 * Corre algo que se mueve solo mientras se ve: se apaga con la pantalla fuera de foco, con la app en segundo plano o si `on` es falso.
 * `start` enciende y devuelve cómo apagar; debe ser estable (useCallback).
 */
export function useWhileSeen(start: () => () => void, on = true) {
  useFocusEffect(
    useCallback(() => {
      if (!on) return;
      let stop: (() => void) | null = null;
      const set = (seen: boolean) => {
        if (seen && !stop) stop = start();
        else if (!seen && stop) {
          stop();
          stop = null;
        }
      };
      set(AppState.currentState !== 'background');
      const sub = AppState.addEventListener('change', (s) => set(s === 'active'));
      return () => {
        sub.remove();
        set(false);
      };
    }, [start, on]),
  );
}
