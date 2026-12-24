// Un monito en pixel art (decisión 0029). Las cuadrículas están en figures/sprites.ts; los colores, en theme.ts, con tu
// cinta en el de kimono. Cada pixel del dibujo mide un número entero de pixeles del teléfono: así queda nítido.
import type { Belt } from '@rolar/core';
import { memo, useMemo } from 'react';
import { PixelRatio, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import type { Pose } from '@/figures';
import { SPRITES, type Sprite as SpriteData } from '@/figures/sprites';
import { spritePalette, spriteShadow } from '@/theme';

export const SPRITE_ALT: Record<Pose, string> = {
  push: 'Tu monito sube dos mancuernas sobre la cabeza',
  pull: 'Tu monito cuelga de la barra',
  legs: 'Tu monito hace sentadilla con la barra en la espalda',
  rest: 'Tu monito descansa con la toalla al cuello',
  bjj: 'Tu monito de kimono, en guardia, con tu cinta',
};

/** Tramos de un mismo color en cada fila: menos rectángulos que pintar. Se arman una vez por pose. */
type Run = { x: number; y: number; n: number; c: string };
const runs: Partial<Record<Pose, Run[]>> = {};
function runsOf(pose: Pose): Run[] {
  return (runs[pose] ??= SPRITES[pose].rows.flatMap((row, y) => {
    const out: Run[] = [];
    for (let x = 0; x < row.length; ) {
      const c = row[x]!;
      let n = 1;
      while (row[x + n] === c) n++;
      if (c !== '.') out.push({ x, y, n, c });
      x += n;
    }
    return out;
  }));
}

/**
 * Lo que pisa el monito: las columnas con dibujo en su última fila. Bajo eso va la sombra de contacto, dos columnas más
 * ancha de cada lado, para que se vea apoyado y no flotando (MONITOS.md, sección 6).
 */
export function supportSpan(sprite: SpriteData): { x: number; w: number } {
  const row = sprite.rows[sprite.ground - 1] ?? '';
  const first = row.search(/[^.]/);
  const last = row.length - 1 - [...row].reverse().join('').search(/[^.]/);
  if (first < 0) return { x: 0, w: 0 };
  return { x: Math.max(0, first - 2), w: Math.min(sprite.w, last + 3) - Math.max(0, first - 2) };
}

/** El tamaño de un pixel del dibujo para que el monito mida cerca de `height`, sin pasarse y en pixeles enteros. */
export function pixelSize(sprite: SpriteData, height: number): number {
  const ratio = PixelRatio.get();
  return Math.max(1, Math.floor((height / sprite.h) * ratio)) / ratio;
}

export const Sprite = memo(function Sprite({
  pose,
  belt = 'white',
  height,
  style,
}: {
  pose: Pose;
  belt?: Belt;
  /** Lo más alto que puede medir, en puntos. */
  height: number;
  style?: StyleProp<ViewStyle>;
}) {
  const sprite = SPRITES[pose];
  const px = pixelSize(sprite, height);
  const colors = spritePalette(belt);
  const rects = useMemo(() => runsOf(pose), [pose]);
  const support = supportSpan(sprite);
  return (
    <View style={style} accessible accessibilityRole="image" accessibilityLabel={SPRITE_ALT[pose]}>
      <Svg width={sprite.w * px} height={sprite.h * px} viewBox={`0 0 ${sprite.w} ${sprite.h}`}>
        {/* La sombra va primero, detrás de los pies: una barra redonda centrada en la línea del suelo. */}
        <Rect x={support.x} y={sprite.ground - 1} width={support.w} height={2} rx={1} fill={spriteShadow.color} fillOpacity={spriteShadow.opacity} />
        {rects.map((r, k) => (
          <Rect key={k} x={r.x} y={r.y} width={r.n} height={1} fill={colors[r.c]} />
        ))}
      </Svg>
    </View>
  );
});
