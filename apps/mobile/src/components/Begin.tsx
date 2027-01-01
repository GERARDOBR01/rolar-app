// «Iniciar entreno» (decisión 0093): un telón corto. Baja la luz, tu Atleta hace lo de hoy en grande y, al abrirse, la hoja ya está en
// modo gym. Una vez, al empezar. Mientras dura no deja pasar toques: el segundo de un doble toque no guarda nada. Con «reducir movimiento»
// no sale (lo decide entreno.tsx).
import { useEffect, useEffectEvent } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';

import { cartelColors, currentPlace, makeStyles, posterSize, space, SPRING, themeOf, type } from '@/theme';

import { Persona } from './Persona';

const CLOSE = 200;
const HOLD = 750;
const OPEN = 350;

/** `onCovered`: ya tapa todo, es cuando cambia la luz. */
export function Begin({ title, onCovered, onDone, ...figure }: { title: string; onCovered: () => void; onDone: () => void } & Pick<React.ComponentProps<typeof Persona>, 'pose' | 'bearing' | 'tone'>) {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const shown = useSharedValue(0);
  const near = useSharedValue(0);
  const covered = useEffectEvent(onCovered);
  const finish = useEffectEvent(onDone);
  useEffect(() => {
    shown.value = withSequence(withTiming(1, { duration: CLOSE }), withDelay(HOLD, withTiming(0, { duration: OPEN, easing: Easing.out(Easing.cubic) })));
    near.value = withTiming(1, { duration: SPRING.duration + CLOSE, easing: Easing.out(Easing.cubic) });
    const a = setTimeout(() => covered(), CLOSE + 40);
    const b = setTimeout(() => finish(), CLOSE + HOLD + OPEN + 60);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [shown, near]);
  const curtain = useAnimatedStyle(() => ({ opacity: shown.value }));
  const scene = useAnimatedStyle(() => ({ transform: [{ scale: interpolate(near.value, [0, 1], [0.9, 1]) }] }));
  const room = Math.min(width - space.xl * 2, 360);
  return (
    <Animated.View aria-hidden importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={[styles.curtain, { backgroundColor: themeOf(currentPlace(), 'dark').color.bg }, curtain]}>
      <Animated.View style={scene}>
        <Persona {...figure} moving width={room} />
      </Animated.View>
      <View style={styles.words}>
        <Text maxFontSizeMultiplier={1.15} style={styles.kicker}>
          A entrenar
        </Text>
        <Text maxFontSizeMultiplier={1} style={[styles.title, posterSize(title, room)]}>
          {title}
        </Text>
      </View>
    </Animated.View>
  );
}

const useStyles = makeStyles(() => ({
  curtain: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: space.xl },
  words: { alignItems: 'center', gap: space.xs, paddingHorizontal: space.xl },
  kicker: { ...type.kicker, color: cartelColors.soft },
  title: { ...type.poster, color: cartelColors.paper, textAlign: 'center' },
}));
