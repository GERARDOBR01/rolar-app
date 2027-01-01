// Los lugares (decisión 0029): una escena con luz y profundidad (decisión 0068) y tu monito parado en ella. Qué escena sale hoy lo decide
// lib/scenes.ts; el monito, lo que toca. Si no cabe entera, se recorta el cielo: el piso, el monito y lo de abajo siempre
// se ven.
import { KEEPSAKES, type AthleteLook, type Belt, type Keepsake, type SceneKind } from '@rolar/core';
import { Image } from 'expo-image';
import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

import type { Pose } from '@/figures';
import { THING_GRID, THING_SPOTS, THINGS, type Thing } from '@/figures/keepsakes';
import { SCENE_BOX, type Scene } from '@/figures/scenes';
import { SPRITES } from '@/figures/sprites';
import { useDayPart } from '@/lib/place';
import { framePaths } from '@/lib/sprite-grid';
import { keepsakePalette, useTheme } from '@/theme';

import { Alive } from './Alive';
import { MovingSprite, pixelSize, Sprite } from './Sprite';

/** Lo que mide el monito parado en la caja de la escena: 1.72 m a la escala del lugar (tools/escenas/luz.mjs). */
const SPRITE_HEIGHT = 142;

/** El tipo de lugar de una pose: el kimono va al tapete, el descanso a descansar, lo demás al gym. */
export const kindOfPose = (pose: Pose): SceneKind => (pose === 'bjj' ? 'bjj' : pose === 'rest' ? 'rest' : 'gym');

/** Dónde va el monito: su esquina de arriba a la izquierda, en puntos, dentro de una escena de ancho `width` y alto `height`. `clear`: lo que se deja libre arriba (la fecha). */
function spriteSpot(scene: Scene, pose: Pose, width: number, height: number, clear = 4) {
  const k = width / SCENE_BOX.width;
  const top = height - SCENE_BOX.height * k; // cuánto se recortó el cielo (negativo o cero)
  const sprite = SPRITES[pose];
  const floor = top + scene.ground * k;
  const px = pixelSize(sprite, SPRITE_HEIGHT * k, floor - clear);
  return { left: scene.x * k - (sprite.w * px) / 2, top: floor - sprite.ground * px, px };
}

const drawnThings = new Map<Thing, ReturnType<typeof framePaths>>();
/** Los trazos de un recuerdo. Se arman la primera vez que se ve. */
function thingPaths(t: Thing) {
  const paths = drawnThings.get(t) ?? framePaths(THINGS[t], 0.05);
  drawnThings.set(t, paths);
  return paths;
}

const thingName = (t: Thing) => (t === 'gato' ? 'un gato' : KEEPSAKES.find((k) => k.id === t)!.name);
/** «una foto, una planta y un gato». */
const listed = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names.at(-1)}` : names[0]);

/** La imagen de la escena, a la luz de esta hora, a lo ancho y pegada abajo, con lo que se ha quedado en ella (decisión 0080). */
function Backdrop({ scene, width, height, things = [] }: { scene: Scene; width: number; height: number; things?: Thing[] }) {
  const part = useDayPart();
  const tall = (SCENE_BOX.height * width) / SCENE_BOX.width;
  const spots = THING_SPOTS[scene.id];
  // Lo que el recorte de arriba se llevaría no se pinta ni se dice.
  const cut = ((tall - height) / width) * THING_GRID;
  const shown = things.filter((t) => spots[t] && spots[t][1] - THINGS[t].length >= cut);
  const colors = keepsakePalette(part);
  return (
    <>
      <Image
        source={scene.at[part].image}
        style={{ position: 'absolute', left: 0, bottom: 0, width, height: tall }}
        contentFit="cover"
        accessible
        accessibilityLabel={`Lugar: ${scene.name}${shown.length ? `, con ${listed(shown.map(thingName))}` : ''}`}
        // Las escenas vienen en la app: sin transición, para que no parpadee al volver a la pantalla.
        transition={null}
      />
      {shown.length > 0 && (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { top: height - tall }]}>
          <Svg width={width} height={tall} viewBox={`0 0 ${THING_GRID} ${(THING_GRID * SCENE_BOX.height) / SCENE_BOX.width}`} accessible={false}>
            {shown.map((t) => (
              <G key={t} x={spots[t]![0]} y={spots[t]![1] - THINGS[t].length}>
                {thingPaths(t).map(({ c, d }) => (
                  <Path key={c} d={d} fill={colors[c]} />
                ))}
              </G>
            ))}
          </Svg>
        </View>
      )}
    </>
  );
}

/** Una escena con su monito, en una caja de `width` × `height` (si es más baja que la escena, se recorta el cielo). */
export function SceneView({
  scene,
  pose,
  belt,
  width,
  height,
  moving,
  bearing,
  style,
}: {
  scene: Scene;
  pose: Pose;
  belt: Belt;
  width: number;
  height: number;
  /** El monito hace su movimiento. */
  moving?: boolean;
  bearing?: AthleteLook;
  style?: StyleProp<ViewStyle>;
}) {
  const Figure = moving ? MovingSprite : Sprite;
  const spot = spriteSpot(scene, pose, width, Math.min(height, (SCENE_BOX.height * width) / SCENE_BOX.width));
  return (
    <View style={[{ width, height, overflow: 'hidden' }, style]}>
      <Backdrop scene={scene} width={width} height={height} />
      <Figure pose={pose} belt={belt} px={spot.px} bearing={bearing} style={{ position: 'absolute', left: spot.left, top: spot.top }} />
    </View>
  );
}

/**
 * Hoy en los lugares: la escena a todo lo ancho, con lo de arriba (la fecha y el «Hoy») encima. Deslizar cambia el
 * monito por el de la otra opción del día; la escena se queda. Sin escena todavía (no se sabe qué toca), solo un bloque del tema
 * con lo de arriba, del mismo alto: así nada brinca cuando llega.
 */
export function SceneHero({
  scene,
  poses,
  bearings,
  at,
  onAt,
  belt,
  width,
  height,
  clear,
  calm,
  header,
  keepsakes,
  cat,
}: {
  scene: Scene | null;
  /** Los recuerdos que ya tienes, y si hoy anda el gato. */
  keepsakes: Keepsake[];
  cat: boolean;
  /** El monito de cada opción del día, en orden. */
  poses: Pose[];
  /** Cómo viene en cada una, en el mismo orden. */
  bearings: AthleteLook[];
  at: number;
  onAt: (n: number) => void;
  belt: Belt;
  width: number;
  height: number;
  /** Hasta dónde llega lo de arriba: el monito no se mete debajo. */
  clear: number;
  /** Hoy no se entrena: el lugar se queda quieto. */
  calm?: boolean;
  /** Lo que va arriba, sobre el cielo. No recibe toques: deslizar funciona en toda la escena. */
  header: ReactNode;
}) {
  const part = useDayPart();
  const { color } = useTheme();
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    pager.current?.scrollTo({ x: at * width, animated: true });
  }, [at, width]);
  return (
    // El fondo, del color de la orilla de la escena: mientras llega la imagen, la fecha se sigue leyendo. Sin escena, el de un bloque:
    // el papel claro deslumbraba en oscuro.
    <View style={{ width, height, overflow: 'hidden', backgroundColor: scene?.at[part].top ?? color.cell }}>
      {scene && <Backdrop scene={scene} width={width} height={height} things={cat ? [...keepsakes, 'gato'] : keepsakes} />}
      {scene && !calm && <Alive key={scene.id} place={scene.id} width={width} top={height - (SCENE_BOX.height * width) / SCENE_BOX.width} />}
      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEnabled={poses.length > 1}
        onMomentumScrollEnd={(e) => onAt(Math.max(0, Math.min(poses.length - 1, Math.round(e.nativeEvent.contentOffset.x / width))))}
        style={{ position: 'absolute', left: 0, top: 0, width, height }}
      >
        {poses.map((pose, k) => {
          if (!scene) return <View key={k} style={{ width, height }} />;
          const spot = spriteSpot(scene, pose, width, height, clear);
          return (
            <View key={k} style={{ width, height }}>
              <MovingSprite pose={pose} belt={belt} px={spot.px} bearing={bearings[k]} run={k === at} style={{ position: 'absolute', left: spot.left, top: spot.top }} />
            </View>
          );
        })}
      </ScrollView>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0 }}>
        {header}
      </View>
    </View>
  );
}
