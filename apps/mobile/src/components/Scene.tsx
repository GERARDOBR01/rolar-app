// Los lugares (decisión 0029): una escena con luz y profundidad (decisión 0068) y tu monito parado en ella. Qué escena sale hoy lo decide
// lib/scenes.ts; el monito, lo que toca. Si no cabe entera, se recorta el cielo: el piso, el monito y lo de abajo siempre
// se ven.
import type { Belt, SceneKind } from '@rolar/core';
import { Image } from 'expo-image';
import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';

import type { Pose } from '@/figures';
import { SCENE_BOX, type Scene } from '@/figures/scenes';
import { SPRITES } from '@/figures/sprites';
import { useDayPart } from '@/lib/place';
import { sceneColors } from '@/theme';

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

/** La imagen de la escena, a la luz de esta hora, a lo ancho y pegada abajo. */
function Backdrop({ scene, width, height }: { scene: Scene; width: number; height: number }) {
  const part = useDayPart();
  return (
    <Image
      source={scene.at[part].image}
      style={{ position: 'absolute', left: 0, bottom: 0, width, height: (SCENE_BOX.height * width) / SCENE_BOX.width }}
      contentFit="cover"
      accessible
      accessibilityLabel={`Lugar: ${scene.name}`}
      // Las escenas vienen en la app: sin transición, para que no parpadee al volver a la pantalla.
      transition={null}
    />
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
  style,
}: {
  scene: Scene;
  pose: Pose;
  belt: Belt;
  width: number;
  height: number;
  /** El monito hace su movimiento. */
  moving?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const Figure = moving ? MovingSprite : Sprite;
  const spot = spriteSpot(scene, pose, width, Math.min(height, (SCENE_BOX.height * width) / SCENE_BOX.width));
  return (
    <View style={[{ width, height, overflow: 'hidden' }, style]}>
      <Backdrop scene={scene} width={width} height={height} />
      <Figure pose={pose} belt={belt} px={spot.px} style={{ position: 'absolute', left: spot.left, top: spot.top }} />
    </View>
  );
}

/**
 * Hoy en los lugares: la escena a todo lo ancho, con lo de arriba (la fecha y el «Hoy») encima. Deslizar cambia el
 * monito por el de la otra opción del día; la escena se queda. Sin escena todavía (no se sabe qué toca), solo el papel
 * con lo de arriba, del mismo alto: así nada brinca cuando llega.
 */
export function SceneHero({
  scene,
  poses,
  at,
  onAt,
  belt,
  width,
  height,
  clear,
  header,
}: {
  scene: Scene | null;
  /** El monito de cada opción del día, en orden. */
  poses: Pose[];
  at: number;
  onAt: (n: number) => void;
  belt: Belt;
  width: number;
  height: number;
  /** Hasta dónde llega lo de arriba: el monito no se mete debajo. */
  clear: number;
  /** Lo que va arriba, sobre el cielo. No recibe toques: deslizar funciona en toda la escena. */
  header: ReactNode;
}) {
  const part = useDayPart();
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    pager.current?.scrollTo({ x: at * width, animated: true });
  }, [at, width]);
  return (
    // El fondo, del color de la orilla de la escena (o el papel si no hay): mientras llega la imagen, la fecha se sigue leyendo.
    <View style={{ width, height, overflow: 'hidden', backgroundColor: scene?.at[part].top ?? sceneColors.paper }}>
      {scene && <Backdrop scene={scene} width={width} height={height} />}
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
              <MovingSprite pose={pose} belt={belt} px={spot.px} style={{ position: 'absolute', left: spot.left, top: spot.top }} />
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
