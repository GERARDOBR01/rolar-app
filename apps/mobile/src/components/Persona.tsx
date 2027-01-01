// Tu monito (decisión 0029), en el estilo que elijas en Tú:
// - Lugares: parado en la escena impresa del día (components/Scene.tsx).
// - Atardecer: en un disco con el sol, en el mismo papel impreso.
// - Emblema: en el disco con el color del lugar de hoy.
// Se pinta en la misma caja de 390 × 332 que los dibujos de antes, así nada se movió en las pantallas. Los monitos son
// datos (figures/sprites.ts) y el de kimono lleva tu cinta.
import type { AthleteLook, Belt } from '@rolar/core';
import { Image } from 'expo-image';
import { memo, useId } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Pattern, RadialGradient, Stop } from 'react-native-svg';

import { FIGURE_BOX, type Pose } from '@/figures';
import { SUNSET } from '@/figures/scenes';
import { SPRITES } from '@/figures/sprites';
import { useLook } from '@/lib/prefs';
import { sceneFor } from '@/lib/scenes';
import { radius, sceneColors, type Tone } from '@/theme';

import { kindOfPose, SceneView } from './Scene';
import { MovingSprite, pixelSize, Sprite } from './Sprite';

/** El disco ocupa casi todo lo alto de la caja; el monito, la mitad del disco. */
const DISC = 0.94;
const FIGURE = 0.54;

/** El disco de un estilo, con el monito parado en su piso. */
function DiscFigure({ pose, belt, tone, size, sunset, moving, bearing }: { pose: Pose; belt: Belt; tone: Tone; size: number; sunset: boolean; moving?: boolean; bearing?: AthleteLook }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const sprite = SPRITES[pose];
  const Figure = moving ? MovingSprite : Sprite;
  // El piso: en el atardecer, el de la imagen; en el emblema, una línea a la misma altura.
  const ground = sunset ? (SUNSET.ground / SUNSET.size) * size : size * 0.79;
  const px = pixelSize(sprite, size * FIGURE, ground - size * 0.06);
  return (
    <View style={[styles.disc, { width: size, height: size, borderRadius: size / 2 }]}>
      {sunset ? (
        <Image source={SUNSET.image} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} transition={null} />
      ) : (
        <Svg width={size} height={size} viewBox="0 0 200 200" style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id={`${id}d`} x1="0.3" y1="0" x2="0.7" y2="1">
              <Stop offset="0" stopColor={tone.from} />
              <Stop offset="1" stopColor={tone.to} />
            </LinearGradient>
            <Pattern id={`${id}g`} width={4} height={4} patternUnits="userSpaceOnUse">
              <Circle cx={1} cy={1} r={0.6} fill={sceneColors.grain} fillOpacity={0.1} />
            </Pattern>
          </Defs>
          <Circle cx={100} cy={100} r={100} fill={`url(#${id}d)`} />
          <Circle cx={100} cy={100} r={100} fill={`url(#${id}g)`} />
          <Circle cx={100} cy={100} r={86} fill="none" stroke={sceneColors.grain} strokeOpacity={0.16} strokeWidth={2} />
          <Circle cx={100} cy={260} r={102} fill={sceneColors.grain} fillOpacity={0.16} />
        </Svg>
      )}
      <Figure
        pose={pose}
        belt={belt}
        px={px}
        bearing={bearing}
        style={{ position: 'absolute', left: (size - sprite.w * px) / 2, top: ground - sprite.ground * px }}
      />
    </View>
  );
}

export const Persona = memo(function Persona({
  pose,
  tone,
  width,
  belt = 'white',
  ghost,
  moving,
  bearing,
  style,
}: {
  pose: Pose;
  tone: Tone;
  width: number;
  /** Tu cinta: la lleva el de kimono. */
  belt?: Belt;
  /** Sobre un disco grande que ya está pintado: solo el monito. */
  ghost?: boolean;
  /** El monito hace su movimiento: en las pantallas donde es lo principal. */
  moving?: boolean;
  /** Cómo viene: cargado o con venda (decisión 0087). Solo Hoy y la hoja. */
  bearing?: AthleteLook;
  style?: StyleProp<ViewStyle>;
}) {
  const look = useLook();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const height = (width * FIGURE_BOX.height) / FIGURE_BOX.width;
  if (ghost) {
    return (
      <View style={[styles.box, { width, height }, style]}>
        <Sprite pose={pose} belt={belt} px={pixelSize(SPRITES[pose], height * 0.62, height)} bearing={bearing} />
      </View>
    );
  }
  if (look === 'lugares') {
    return <SceneView scene={sceneFor(kindOfPose(pose))} pose={pose} belt={belt} width={width} height={height} moving={moving} bearing={bearing} style={[styles.card, style]} />;
  }
  const size = height * DISC;
  const halo = look === 'atardecer' ? sceneColors.sunHalo : tone.to;
  return (
    <View style={[styles.box, { width, height }, style]}>
      {/* El halo detrás del disco: que no se vea plano. */}
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id={`${id}h`} cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0.55" stopColor={halo} stopOpacity={0.26} />
            <Stop offset="1" stopColor={halo} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={width / 2} cy={height / 2} r={height / 2} fill={`url(#${id}h)`} />
      </Svg>
      <DiscFigure pose={pose} belt={belt} tone={tone} size={size} sunset={look === 'atardecer'} moving={moving} bearing={bearing} />
    </View>
  );
});

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: radius.lg },
  disc: { overflow: 'hidden' },
});
