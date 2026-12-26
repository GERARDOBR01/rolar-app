// El sello de un día: lo que hiciste, en un disco con el color de qué tan cerca estaba el tapete. Hoy es un aro; lo que
// viene de jiu jitsu, un aro suave. Un sello no se gana ni se pierde: la racha va aparte, por semanas (decisión 0022).
import type { DayStamp as Day } from '@rolar/core';
import { memo, useId } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { type Pose } from '@/figures';
import { makeStyles, toneOf, type, useTheme } from '@/theme';

import { SpriteBust } from './Sprite';

/** La pose del sello: lo que hiciste. Gym sin día claro (todo mezclado) va como empuje. */
export const stampPose = (d: Pick<Day, 'done' | 'focus'>): Pose => (d.done === 'bjj' ? 'bjj' : (d.focus ?? 'push'));

/**
 * El disco con el busto de tu monito (decisión 0068), sobre el color de qué tan cerca estaba el tapete. En un sello chico, el atardecer completo sería ruido; el color sigue diciendo la cercanía.
 */
export const StampDisc = memo(function StampDisc({ pose, near, size }: { pose: Pose; near: number; size: number }) {
  const { scheme } = useTheme();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const tone = toneOf(near, scheme);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden' }}>
      <Svg width={size} height={size} viewBox="0 0 200 200" accessible={false} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={id} x1="0.35" y1="0" x2="0.65" y2="1">
            <Stop offset="0" stopColor={tone.from} />
            <Stop offset="1" stopColor={tone.to} />
          </LinearGradient>
        </Defs>
        <Circle cx={100} cy={100} r={100} fill={`url(#${id})`} />
      </Svg>
      {/* En su propia vista: si no, en web el disco le queda encima. */}
      <View>
        <SpriteBust pose={pose} size={size} />
      </View>
    </View>
  );
});

/** Un día de la semana o del mes. Con `number`, el día del mes va dentro de los que no tienen sello. */
export const DayStamp = memo(function DayStamp({ day, size, number }: { day: Day; size: number; number?: boolean }) {
  const styles = useStyles();
  const { scheme, color } = useTheme();
  if (day.done) return <StampDisc pose={stampPose(day)} near={day.done === 'bjj' ? 1 : day.near} size={size} />;
  const tone = toneOf(day.planned ? 1 : day.near, scheme);
  const ring = day.today ? { borderWidth: 2.5, borderColor: tone.solid } : day.planned ? { borderWidth: 2, borderColor: tone.soft } : null;
  const text = day.today || day.planned ? tone.text : color.muted;
  return (
    <View style={[styles.empty, { width: size, height: size, borderRadius: size / 2 }, ring ?? (!number && styles.rest)]}>
      {number && <Text style={[styles.number, { color: text }, (day.today || day.planned) && styles.numberOn]}>{day.day}</Text>}
    </View>
  );
});

const useStyles = makeStyles(({ color }) => ({
  empty: { alignItems: 'center', justifyContent: 'center' },
  rest: { backgroundColor: color.fill },
  number: { ...type.sub, fontVariant: ['tabular-nums'] },
  numberOn: { fontFamily: type.label.fontFamily },
}));
