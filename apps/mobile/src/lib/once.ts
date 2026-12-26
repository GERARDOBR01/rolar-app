// Un toque es un toque: el segundo que llega pegado al primero no cuenta. Con prisa o con el teléfono lento se toca dos o
// tres veces, y sin esto una rutina se guardaba tres veces y «atrás» se saltaba pantallas.
import { useRef } from 'react';

export const ONCE_MS = 500;

/** Si este toque cuenta, según cuándo fue el último que contó. */
export const counts = (last: number | null, now: number) => last === null || now < last || now - last >= ONCE_MS;

/** La misma función, que ignora los toques pegados. */
export function useOnce(fn: () => void): () => void {
  const last = useRef<number | null>(null);
  return () => {
    const now = Date.now();
    if (!counts(last.current, now)) return;
    last.current = now;
    fn();
  };
}
