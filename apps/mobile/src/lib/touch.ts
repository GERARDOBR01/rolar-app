// El dedo necesita 44 puntos. Lo que mide menos se completa con margen invisible (hitSlop), sin cambiar cómo se ve.
export const TOUCH = 44;

/** Cuánto alcanza de más, hacia un lado, un botón de `size` con un vecino a `gap`: nunca más de la mitad, para no robarle el toque. */
export const sideReach = (size: number, gap: number): number => Math.max(0, Math.min(TOUCH - size, Math.floor(gap / 2)));
