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
