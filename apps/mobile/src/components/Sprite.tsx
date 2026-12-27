// Un monito en pixel art con volumen (decisiones 0029 y 0068). Las cuadrículas están en figures/sprites.ts; los colores, en
// theme.ts, con tu cinta en el de kimono. Cada pixel del dibujo mide un número entero de pixeles del teléfono: así queda
// nítido. `MovingSprite` es el mismo, haciendo su movimiento.
import type { Belt } from '@rolar/core';
import { useFocusEffect } from 'expo-router';
import { memo, useCallback, useState } from 'react';
import { PixelRatio, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Ellipse, Path } from 'react-native-svg';

import type { Pose } from '@/figures';
import { HAIR } from '@/figures/hair';
import { SPRITE_STAND, SPRITES, type Sprite as SpriteData } from '@/figures/sprites';
import { useBuddy, type Buddy } from '@/lib/buddy';
import { applyPatch, framePaths, moveSteps, supportSpan, unpackFrame } from '@/lib/sprite-grid';
import { spritePalette, spriteShadow } from '@/theme';

export const SPRITE_ALT: Record<Pose, string> = {
  push: 'Tu monito sube dos mancuernas sobre la cabeza',
  pull: 'Tu monito cuelga de la barra de dominadas',
  legs: 'Tu monito hace sentadilla con la barra en la espalda',
  rest: 'Tu monito descansa con la toalla al cuello',
  bjj: 'Tu monito de kimono, en guardia, con tu cinta',
};

/** El ritmo de cada movimiento, en milisegundos: cada cuadro, lo que aguanta en la otra punta y lo que descansa. */
const PACE: Record<Pose, { step: number; top: number; rest: number }> = {
  push: { step: 90, top: 420, rest: 1100 },
  pull: { step: 120, top: 360, rest: 1300 },
  legs: { step: 110, top: 700, rest: 700 },
  rest: { step: 260, top: 700, rest: 900 },
  bjj: { step: 130, top: 260, rest: 260 },
};

/** Las filas y los trazos de cada cuadro. Se arman una vez, la primera vez que se ven. */
const opened = new Map<string, readonly string[]>();
function rowsOf(pose: Pose, frame: number, style: Buddy['cut'] = 'copete'): readonly string[] {
  const key = `${pose}${frame}/${style}`;
  const known = opened.get(key);
  if (known) return known;
  const rows = style === 'copete' ? unpackFrame(SPRITES[pose].frames[frame]!) : applyPatch(rowsOf(pose, frame), HAIR[style][pose][frame]!);
  opened.set(key, rows);
  return rows;
}

const drawn = new Map<string, ReturnType<typeof framePaths>>();
function pathsOf(pose: Pose, frame: number, bleed: number, style: Buddy['cut']) {
  const key = `${pose}${frame}/${bleed}/${style}`;
  const known = drawn.get(key);
  if (known) return known;
  const paths = framePaths(rowsOf(pose, frame, style), bleed);
  drawn.set(key, paths);
  return paths;
}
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
const Frame = memo(function Frame({ pose, frame, belt, px, skin, hair, cut }: { pose: Pose; frame: number; belt: Belt; px: number } & Buddy) {
  const sprite = SPRITES[pose];
  const colors = spritePalette(belt, skin, hair);
  const whole = Number.isInteger(Math.round(px * PixelRatio.get() * 1000) / 1000);
  return (
    <Svg width={sprite.w * px} height={sprite.h * px} viewBox={`0 0 ${sprite.w} ${sprite.h}`}>
      {pathsOf(pose, frame, whole ? 0 : BLEED, cut).map(({ c, d }) => (
        <Path key={c} d={d} fill={colors[c]} />
      ))}
    </Svg>
  );
});

function Shadow({ pose, px }: { pose: Pose; px: number }) {
  const sprite = SPRITES[pose];
  const at = supportSpan(rowsOf(pose, 0), sprite.ground);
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
  /** Para probarlo antes de guardarlo; si no, el tuyo. */
  look?: Buddy;
  style?: StyleProp<ViewStyle>;
}

export const Sprite = memo(function Sprite({ pose, belt = 'white', px, look, style }: SpriteProps) {
  const mine = useBuddy();
  const buddy = look ?? mine;
  return (
    <View style={style} accessible accessibilityRole="image" accessibilityLabel={SPRITE_ALT[pose]}>
      <Shadow pose={pose} px={px} />
      <View>
        <Frame pose={pose} frame={0} belt={belt} px={px} {...buddy} />
      </View>
    </View>
  );
});

/**
 * El monito haciendo su movimiento: sube y baja las mancuernas, se jala, baja en la sentadilla, respira o se mueve en
 * guardia. Los cuadros están todos puestos y solo cambia cuál se ve. Se queda quieto si el teléfono pide menos movimiento
 * o si la pantalla no está al frente.
 */
export const MovingSprite = memo(function MovingSprite({ pose, belt = 'white', px, look, style }: SpriteProps) {
  const mine = useBuddy();
  const buddy = look ?? mine;
  const still = useReducedMotion();
  const [at, setAt] = useState(0);
  const count = SPRITES[pose].frames.length;
  useFocusEffect(
    useCallback(() => {
      if (still) return;
      const steps = moveSteps(count, PACE[pose]);
      let k = 0;
      let timer: ReturnType<typeof setTimeout>;
      const next = () => {
        setAt(steps[k]!.frame);
        timer = setTimeout(next, steps[k]!.ms);
        k = (k + 1) % steps.length;
      };
      next();
      return () => {
        clearTimeout(timer);
        setAt(0);
      };
    }, [still, count, pose]),
  );
  const shown = at < count ? at : 0;
  return (
    <View style={style} accessible accessibilityRole="image" accessibilityLabel={SPRITE_ALT[pose]}>
      <Shadow pose={pose} px={px} />
      {Array.from({ length: still ? 1 : count }, (_, k) => (
        <View key={k} style={[k > 0 && StyleSheet.absoluteFill, { opacity: k === shown ? 1 : 0 }]}>
          <Frame pose={pose} frame={k} belt={belt} px={px} {...buddy} />
        </View>
      ))}
    </View>
  );
});
