// Un monito en pixel art con volumen (decisiones 0029 y 0068). Las cuadrículas están en figures/sprites.ts; los colores, en
// theme.ts, con tu cinta en el de kimono. Cada pixel del dibujo mide un número entero de pixeles del teléfono: así queda
// nítido. `MovingSprite` es el mismo, haciendo su movimiento. Solo Hoy y la hoja dicen cómo viene (`bearing`, decisión 0087); en lo demás
// va siempre fresco.
import { FRESH, type AthleteLook, type Belt } from '@rolar/core';
import { memo, useCallback, useState } from 'react';
import { PixelRatio, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Ellipse, Path } from 'react-native-svg';

import type { Pose } from '@/figures';
import { SPRITE_STAND, SPRITES, type Sprite as SpriteData } from '@/figures/sprites';
import { useWhileSeen } from '@/lib/awake';
import { useBuddy, type Buddy } from '@/lib/buddy';
import { spriteAlt } from '@/lib/sprite-alt';
import { moveSteps, supportSpan, type framePaths } from '@/lib/sprite-grid';
import { frameCount, pathsOf, rowsOf } from '@/lib/sprite-rows';
import { spritePalette, spriteShadow } from '@/theme';

/** El ritmo de cada movimiento, en milisegundos: cada cuadro, lo que aguanta en la otra punta y lo que descansa. */
const PACE: Record<Pose, { step: number; top: number; rest: number }> = {
  push: { step: 90, top: 420, rest: 1100 },
  pull: { step: 120, top: 360, rest: 1300 },
  legs: { step: 110, top: 700, rest: 700 },
  rest: { step: 260, top: 700, rest: 900 },
  bjj: { step: 130, top: 260, rest: 260 },
};
/** Cargado se mueve con calma: cada paso tarda más y descansa más. */
const CALM = { step: 2, top: 1.2, rest: 1.6 };
/** Cada cuántas vueltas se queda quieto un rato, y cuánto (ms): respira, y el lector de pantalla alcanza a leer. */
const PAUSE = { every: 4, ms: 2600 };

/** Lo que se agranda cada tramo cuando el pixel no cae entero en la pantalla: tapa las rayitas entre filas. */
const BLEED = 0.08;

/**
 * El tamaño de un pixel del dibujo para que alguien parado mida cerca de `stand`, sin pasarse: todas las poses van a la
 * misma escala. En pixeles enteros del teléfono, salvo en los dibujos muy chicos, donde redondear los encogería de más.
 * `max`: lo más alto que puede medir el dibujo completo (la barra de dominadas es más alta que el monito).
 */
export function pixelSize(sprite: SpriteData, stand: number, max = Infinity): number {
  const ratio = PixelRatio.get();
  const exact = Math.min(stand / SPRITE_STAND, max / sprite.ground) * ratio;
  return (exact >= 3 ? Math.floor(exact) : exact) / ratio;
}

/** Un cuadro del monito; el quieto lleva la sombra que lo apoya en el piso (MONITOS.md, sección 6). */
const Frame = memo(function Frame({ pose, paths, belt, px, skin, hair }: { pose: Pose; paths: ReturnType<typeof framePaths>; belt: Belt; px: number } & Pick<Buddy, 'skin' | 'hair'>) {
  const sprite = SPRITES[pose];
  const colors = spritePalette(belt, skin, hair);
  return (
    <Svg width={sprite.w * px} height={sprite.h * px} viewBox={`0 0 ${sprite.w} ${sprite.h}`}>
      {paths.map(({ c, d }) => (
        <Path key={c} d={d} fill={colors[c]} />
      ))}
    </Svg>
  );
});

/** Lo que se agranda cada tramo a este tamaño: nada si el pixel cae entero. */
const bleedAt = (px: number) => (Number.isInteger(Math.round(px * PixelRatio.get() * 1000) / 1000) ? 0 : BLEED);

function Shadow({ pose, px, bearing }: { pose: Pose; px: number; bearing: AthleteLook }) {
  const sprite = SPRITES[pose];
  const at = supportSpan(rowsOf(pose, 0, 'copete', { loaded: bearing.loaded, wraps: [] }), sprite.ground);
  const x = at.x + at.w / 2;
  return (
    <Svg width={sprite.w * px} height={sprite.h * px} viewBox={`0 0 ${sprite.w} ${sprite.h}`} style={StyleSheet.absoluteFill}>
      <Ellipse cx={x} cy={sprite.ground - 2} rx={Math.min(at.w / 2 + 3, sprite.w / 2)} ry={3.4} fill={spriteShadow.color} fillOpacity={spriteShadow.opacity} />
    </Svg>
  );
}

/** Cuánto del dibujo se ve en un sello, en pixeles a lo ancho: de la cabeza al pecho, con lo que carga. */
const BUST: Record<Pose, number> = { push: 62, pull: 66, legs: 66, rest: 50, bjj: 54 };

/** El monito de la cintura para arriba, para los sellos: llena un cuadro de `size` y se recorta con el disco. */
export const SpriteBust = memo(function SpriteBust({ pose, belt = 'white', size }: { pose: Pose; belt?: Belt; size: number }) {
  const sprite = SPRITES[pose];
  const { skin, hair, cut } = useBuddy();
  const colors = spritePalette(belt, skin, hair);
  const span = BUST[pose];
  const top = rowsOf(pose, 0).findIndex((row) => /[^.]/.test(row)) - span * (pose === 'pull' ? 0.06 : 0.13);
  return (
    <Svg width={size} height={size} viewBox={`${(sprite.w - span) / 2} ${top} ${span} ${span}`} accessible={false}>
      {pathsOf(pose, 0, BLEED, cut).map(({ c, d }) => (
        <Path key={c} d={d} fill={colors[c]} />
      ))}
    </Svg>
  );
});

interface SpriteProps {
  pose: Pose;
  belt?: Belt;
  /** Cuánto mide un pixel del dibujo, en puntos (`pixelSize`). */
  px: number;
  /** Cargado o con venda. Solo lo pasan Hoy y la hoja; sin esto, fresco. */
  bearing?: AthleteLook;
  style?: StyleProp<ViewStyle>;
}

export const Sprite = memo(function Sprite({ pose, belt = 'white', px, bearing = FRESH, style }: SpriteProps) {
  const buddy = useBuddy();
  return (
    <View style={style} accessible accessibilityRole="image" accessibilityLabel={spriteAlt(pose, bearing)}>
      <Shadow pose={pose} px={px} bearing={bearing} />
      <View>
        <Frame pose={pose} paths={pathsOf(pose, 0, bleedAt(px), buddy.cut, bearing)} belt={belt} px={px} skin={buddy.skin} hair={buddy.hair} />
      </View>
    </View>
  );
});

/**
 * El monito haciendo su movimiento: sube y baja las mancuernas, se jala, baja en la sentadilla, respira o se mueve en
 * guardia. Los cuadros están todos puestos y solo cambia cuál se ve. Se queda quieto si el teléfono pide menos movimiento
 * o si la pantalla no está al frente. `run` en falso lo deja quieto: en Hoy solo se mueve el de la opción a la vista.
 */
export const MovingSprite = memo(function MovingSprite({ pose, belt = 'white', px, bearing = FRESH, run = true, style }: SpriteProps & { run?: boolean }) {
  const buddy = useBuddy();
  const still = useReducedMotion() || !run;
  const { loaded } = bearing;
  const [at, setAt] = useState(0);
  const count = frameCount(pose, bearing);
  useWhileSeen(
    useCallback(() => {
      const { step, top, rest } = PACE[pose];
      const steps = moveSteps(count, loaded ? { step: step * CALM.step, top: top * CALM.top, rest: rest * CALM.rest } : { step, top, rest });
      let k = 0;
      let laps = 0;
      let timer: ReturnType<typeof setTimeout>;
      const next = () => {
        setAt(steps[k]!.frame);
        const pause = k === 0 && ++laps % PAUSE.every === 0;
        timer = setTimeout(next, pause ? PAUSE.ms : steps[k]!.ms);
        k = (k + 1) % steps.length;
      };
      next();
      return () => {
        clearTimeout(timer);
        setAt(0);
      };
    }, [loaded, count, pose]),
    !still,
  );
  const shown = at < count ? at : 0;
  return (
    <View style={style} accessible accessibilityRole="image" accessibilityLabel={spriteAlt(pose, bearing)}>
      <Shadow pose={pose} px={px} bearing={bearing} />
      {Array.from({ length: still ? 1 : count }, (_, k) => (
        <View key={k} style={[k > 0 && StyleSheet.absoluteFill, { opacity: k === shown ? 1 : 0 }]}>
          <Frame pose={pose} paths={pathsOf(pose, k, bleedAt(px), buddy.cut, bearing)} belt={belt} px={px} skin={buddy.skin} hair={buddy.hair} />
        </View>
      ))}
    </View>
  );
});
