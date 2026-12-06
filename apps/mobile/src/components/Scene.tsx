// Los lugares (decisión 0029): una escena impresa y tu monito parado en ella. Qué escena sale hoy lo decide
// lib/scenes.ts; el monito, lo que toca. Si no cabe entera, se recorta el cielo: el piso, el monito y lo de abajo siempre
// se ven.
import type { Belt, SceneKind } from '@rolar/core';
import { Image } from 'expo-image';
import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';

import type { Pose } from '@/figures';
import { SCENE_BOX, type Scene } from '@/figures/scenes';
import { SPRITES } from '@/figures/sprites';
import { sceneColors } from '@/theme';

import { pixelSize, Sprite } from './Sprite';

/** Lo alto del monito en la caja de la escena: cerca de un tercio, como en los bocetos. */
const SPRITE_HEIGHT = 126;

/** El tipo de lugar de una pose: el kimono va al tapete, el descanso a descansar, lo demás al gym. */
export const kindOfPose = (pose: Pose): SceneKind => (pose === 'bjj' ? 'bjj' : pose === 'rest' ? 'rest' : 'gym');

/** Dónde va el monito: su esquina de arriba a la izquierda, en puntos, dentro de una escena de ancho `width` y alto `height`. */
function spriteSpot(scene: Scene, pose: Pose, width: number, height: number) {
  const k = width / SCENE_BOX.width;
  const top = height - SCENE_BOX.height * k; // cuánto se recortó el cielo (negativo o cero)
  const sprite = SPRITES[pose];
  const px = pixelSize(sprite, SPRITE_HEIGHT * k);
  return { left: scene.x * k - (sprite.w * px) / 2, top: top + scene.ground * k - sprite.ground * px, height: SPRITE_HEIGHT * k };
}

/** La imagen de la escena, a lo ancho y pegada abajo. */
function Backdrop({ scene, width, height }: { scene: Scene; width: number; height: number }) {
  return (
    <Image
      source={scene.image}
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
  style,
}: {
  scene: Scene;
  pose: Pose;
  belt: Belt;
  width: number;
  height: number;
  style?: StyleProp<ViewStyle>;
}) {
  const spot = spriteSpot(scene, pose, width, Math.min(height, (SCENE_BOX.height * width) / SCENE_BOX.width));
  return (
    <View style={[{ width, height, overflow: 'hidden' }, style]}>
      <Backdrop scene={scene} width={width} height={height} />
      <Sprite pose={pose} belt={belt} height={spot.height} style={{ position: 'absolute', left: spot.left, top: spot.top }} />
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
  /** Lo que va arriba, sobre el cielo. No recibe toques: deslizar funciona en toda la escena. */
  header: ReactNode;
}) {
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    pager.current?.scrollTo({ x: at * width, animated: true });
  }, [at, width]);
  return (
    // El fondo, del color de la orilla de la escena (o el papel si no hay): mientras llega la imagen, la fecha se sigue leyendo.
    <View style={{ width, height, overflow: 'hidden', backgroundColor: scene?.top ?? sceneColors.paper }}>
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
          const spot = spriteSpot(scene, pose, width, height);
          return (
            <View key={k} style={{ width, height }}>
              <Sprite pose={pose} belt={belt} height={spot.height} style={{ position: 'absolute', left: spot.left, top: spot.top }} />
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
