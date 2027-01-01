// Las filas y los trazos de cada cuadro del Atleta: con su peinado y, si se pide, cargado o con venda (decisión 0087). Se arman una vez, la
// primera vez que se ven. Cómo viene va en la llave: si no, lo que se pintó en Hoy saldría también en un sello.
import { FRESH, type AthleteLook } from '@rolar/core';

import type { Pose } from '../figures';
import { HAIR, type HairStyle } from '../figures/hair';
import { LOADED, LOADED_HAIR, WRAPS } from '../figures/look';
import { SPRITES } from '../figures/sprites';

import { applyPatch, framePaths, unpackFrame } from './sprite-grid';

/** Cuántos cuadros tiene su movimiento. */
export const frameCount = (pose: Pose, bearing: AthleteLook = FRESH): number => (bearing.loaded ? LOADED[pose] : SPRITES[pose].frames).length;

const keyOf = (pose: Pose, frame: number, cut: HairStyle, { loaded, wraps }: AthleteLook) => `${pose}${frame}/${cut}/${loaded ? 'cargado' : 'fresco'}/${wraps.join('+')}`;

/** La venda de un cuadro; vacía es «la misma del primero». */
const wrapOf = (pose: Pose, loaded: boolean, joint: AthleteLook['wraps'][number], frame: number) => {
  const frames = WRAPS[loaded ? 'loaded' : 'fresh'][pose][joint];
  return frames[frame] || frames[0]!;
};

const opened = new Map<string, readonly string[]>();
export function rowsOf(pose: Pose, frame: number, cut: HairStyle = 'copete', bearing: AthleteLook = FRESH): readonly string[] {
  const key = keyOf(pose, frame, cut, bearing);
  const known = opened.get(key);
  if (known) return known;
  const { loaded, wraps } = bearing;
  let rows: readonly string[];
  const last = wraps.at(-1);
  // La venda va encima del peinado, y este encima de la postura.
  if (last) rows = applyPatch(rowsOf(pose, frame, cut, { loaded, wraps: wraps.slice(0, -1) }), wrapOf(pose, loaded, last, frame));
  else if (cut !== 'copete') rows = applyPatch(rowsOf(pose, frame, 'copete', bearing), (loaded ? LOADED_HAIR : HAIR)[cut][pose][frame]!);
  else if (!loaded) rows = unpackFrame(SPRITES[pose].frames[frame]!);
  else rows = frame ? applyPatch(rowsOf(pose, 0, 'copete', bearing), LOADED[pose][frame]!) : unpackFrame(LOADED[pose][0]!);
  opened.set(key, rows);
  return rows;
}

const drawn = new Map<string, ReturnType<typeof framePaths>>();
export function pathsOf(pose: Pose, frame: number, bleed: number, cut: HairStyle, bearing: AthleteLook = FRESH) {
  const key = `${keyOf(pose, frame, cut, bearing)}/${bleed}`;
  const known = drawn.get(key);
  if (known) return known;
  const paths = framePaths(rowsOf(pose, frame, cut, bearing), bleed);
  drawn.set(key, paths);
  return paths;
}
