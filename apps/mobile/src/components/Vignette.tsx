// La viñeta fija del Cartel afinado (bocetos «Ejercicio» y «Técnica BJJ»): el monito parado en una franja morada de piso,
// con su sombra (MONITOS.md, regla del suelo), sobre papel tostado con puntos. No se mueve: la flecha naranja dice hacia
// dónde va el movimiento. La animación queda para después.
import type { Belt } from '@rolar/core';
import { useId, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';

import type { Pose } from '@/figures';
import { SPRITES } from '@/figures/sprites';
import { radius, space, type, vignetteColors as V } from '@/theme';

import { pixelSize, Sprite } from './Sprite';

/** Lo alto de la franja de piso, en puntos. */
const BAND = 48;

/**
 * La flecha doble de subir y bajar, de `top` a `bottom`, como una sola figura. Sin <Marker>: en Android, react-native-svg
 * no entiende `auto-start-reverse` y cierra la app al dibujarlo.
 */
function doubleArrow(x: number, top: number, bottom: number): string {
  const head = 18;
  const half = 12;
  const stem = 2.5;
  return `M${x} ${top}L${x + half} ${top + head}H${x + stem}V${bottom - head}H${x + half}L${x} ${bottom}L${x - half} ${bottom - head}H${x - stem}V${top + head}H${x - half}Z`;
}

export function Vignette({
  pose,
  belt,
  height = 300,
  arrow,
  chips = [],
  corner,
  children,
}: {
  pose: Pose;
  belt: Belt;
  height?: number;
  /** «updown»: la flecha doble de subir y bajar, a la derecha. */
  arrow?: 'updown';
  /** Lo que va arriba a la izquierda, en pastillas (el ritmo, por ejemplo). */
  chips?: string[];
  /** Lo que va arriba a la derecha, grande («1/4»). */
  corner?: string;
  /** Algo más encima del papel, como las flechas de una técnica. */
  children?: ReactNode;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [width, setWidth] = useState(0);
  const sprite = SPRITES[pose];
  const figure = Math.round((height - BAND) * 0.72);
  const px = pixelSize(sprite, figure);
  const floor = height - BAND;
  return (
    <View style={[styles.box, { height }]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <Svg width={width} height={height} style={StyleSheet.absoluteFill} accessible={false}>
          <Defs>
            <Pattern id={`d${id}`} width={7} height={7} patternUnits="userSpaceOnUse">
              <Circle cx={3.5} cy={3.5} r={1.4} fill={V.dots} />
            </Pattern>
          </Defs>
          <Rect width={width} height={height} fill={V.paper} />
          <Rect width={width} height={floor} fill={`url(#d${id})`} opacity={0.35} />
          <Rect y={floor} width={width} height={BAND} fill={V.band} />
          {arrow === 'updown' && (
            <Path d={doubleArrow(width - 36, height * 0.2, floor - 24)} fill={V.arrow} />
          )}
        </Svg>
      )}
      {width > 0 && (
        <Sprite pose={pose} belt={belt} height={figure} style={{ position: 'absolute', left: (width - sprite.w * px) / 2, top: floor - sprite.ground * px }} />
      )}
      {children}
      {chips.length > 0 && (
        <View style={styles.chips} pointerEvents="none">
          {chips.map((c) => (
            <Text key={c} style={styles.chip}>
              {c}
            </Text>
          ))}
        </View>
      )}
      {corner && (
        <Text style={styles.corner} pointerEvents="none">
          {corner}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.xl, overflow: 'hidden', backgroundColor: V.paper },
  chips: { position: 'absolute', left: space.lg, top: space.md, gap: 6 },
  chip: { ...type.caption, color: V.ink, backgroundColor: V.chip, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 5, overflow: 'hidden', alignSelf: 'flex-start' },
  corner: { ...type.kicker, fontSize: 26, lineHeight: 30, letterSpacing: 0, color: V.band, position: 'absolute', right: space.lg, top: space.md },
});
