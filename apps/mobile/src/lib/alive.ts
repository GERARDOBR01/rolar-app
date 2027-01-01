// Los trazos de lo que se mueve en los lugares (figures/alive.ts) y su ritmo. Puro: lo prueba figures/alive.test.ts.
import type { AlivePatch } from '../figures/alive';

import { framePaths, unpackFrame } from './sprite-grid';

/** Cuánto se queda quieto entre una vuelta y otra (ms): vida, no anuncio. Y uiautomator no lee una pantalla que nunca para. */
export const REST = 5200;

const drawn = new Map<string, ReturnType<typeof framePaths>>();
/** Los trazos de un cuadro (1, 2…). El 0 es la imagen: no se pinta nada. */
export function alivePaths(patch: AlivePatch, frame: number) {
  const packed = patch.frames[frame - 1]!;
  const paths = drawn.get(packed) ?? framePaths(unpackFrame(packed), 0.02);
  drawn.set(packed, paths);
  return paths;
}
