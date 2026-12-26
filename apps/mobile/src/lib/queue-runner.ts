// Cuándo corren las colas del teléfono: al abrir la app y al volver a ella (`awake`: sin esperar turno), y cada poco mientras
// está abierta.
import { useEffect } from 'react';
import { AppState } from 'react-native';

const TICK_MS = 15_000;

export function useQueueRunner(run: (awake: boolean) => unknown) {
  useEffect(() => {
    run(true);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && run(true));
    const timer = setInterval(() => run(false), TICK_MS);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [run]);
}
