// El cartel (decisión 0067): un bloque impreso con el color de qué tan cerca está el tapete, pegado a la escena, con la trama
// de puntos que se desvanece. Lleva lo principal de Hoy, el título de la hoja y el cierre. Lo que va encima usa
// `cartelColors` (theme.ts), igual en claro y en oscuro.
import { memo, useMemo, type ReactNode } from 'react';
import { useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { cartelColors, makeStyles, space, type Tone } from '@/theme';

/** La separación entre puntos y cuántas filas tarda la trama en desvanecerse. */
const GAP = 8;
const ROWS = 10;
const RADIUS = 2.4;

/** Los puntos en un solo trazo: cientos de círculos sueltos costarían en Android. */
export function tramaPath(width: number): string {
  let d = '';
  for (let row = 0; row < ROWS; row++) {
    const r = RADIUS * (1 - row / ROWS);
    for (let x = row % 2 ? 0 : GAP / 2; x <= width + r; x += GAP) d += `M${x - r} ${row * GAP + 3}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
  }
  return d;
}

const Trama = memo(function Trama({ width }: { width: number }) {
  const d = useMemo(() => tramaPath(width), [width]);
  return (
    <Svg width={width} height={ROWS * GAP} accessible={false}>
      <Path d={d} fill={cartelColors.dots} fillOpacity={cartelColors.dotsOpacity} />
    </Svg>
  );
});

export function Cartel({ tone, children, style }: { tone: Tone; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  return (
    <View style={[styles.block, { backgroundColor: tone.solid }, style]}>
      <View style={styles.trama} pointerEvents="none">
        <Trama width={width} />
      </View>
      {children}
    </View>
  );
}

const useStyles = makeStyles(() => ({
  block: { overflow: 'hidden', paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.xl },
  trama: { position: 'absolute', left: 0, top: 0 },
}));
