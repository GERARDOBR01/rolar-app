// Del lugar a la hoja (decisión 0087): al abrir la hoja desde Hoy, la escena empieza grande y se encoge hasta su miniatura. Una vez. Va detrás
// del título y de «Volver a Hoy», no recibe toques y el lector no la ve: la miniatura de siempre está debajo desde el principio. Solo se mueve
// con `transform`, que no acomoda nada de nuevo.
import { useEffect, useEffectEvent } from 'react';
import { StyleSheet, useWindowDimensions, View, type LayoutRectangle } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { radius } from '@/theme';

import { Persona } from './Persona';

/** Espera a que la hoja suba un poco: si no, nadie la ve encoger. */
const WAIT = 120;
const SHRINK = 300;
/** Al empezar se pasa un poco de las orillas: así sus esquinas redondas no se ven. */
const OVER = 1.2;

/** `to`: dónde quedó la miniatura, en el cartel. */
export function FromToday({ to, onDone, ...figure }: { to: LayoutRectangle; onDone: () => void } & Pick<React.ComponentProps<typeof Persona>, 'pose' | 'bearing' | 'tone'>) {
  const { width } = useWindowDimensions();
  const at = useSharedValue(0);
  const finish = useEffectEvent(onDone);
  useEffect(() => {
    at.value = withDelay(WAIT, withTiming(1, { duration: SHRINK, easing: Easing.out(Easing.cubic) }));
    const t = setTimeout(() => finish(), WAIT + SHRINK + 60);
    return () => clearTimeout(t);
  }, [at]);
  const small = to.width / width;
  const height = to.height / small;
  const moved = useAnimatedStyle(() => ({
    transform: [
      // Al empezar, a la altura del piso: ahí está parado el Atleta.
      { translateX: interpolate(at.value, [0, 1], [(-width * (OVER - 1)) / 2, to.x]) },
      { translateY: interpolate(at.value, [0, 1], [to.y * 2 + to.height - height * OVER * 0.93, to.y]) },
      { scale: interpolate(at.value, [0, 1], [OVER, small]) },
    ],
  }));
  return (
    <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={styles.clip}>
      <Animated.View style={[styles.scene, { width, height, borderRadius: radius.lg / small }, moved]}>
        <Persona {...figure} width={width} style={styles.square} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  scene: { position: 'absolute', left: 0, top: 0, transformOrigin: 'top left', overflow: 'hidden' },
  square: { borderRadius: 0 },
});
