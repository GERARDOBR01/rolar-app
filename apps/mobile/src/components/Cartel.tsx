// El cartel (decisiones 0067 y 0079): un bloque con el color del lugar de hoy, pegado a la escena por una orilla de pixeles.
// Lleva lo principal de Hoy, el título de la hoja y el cierre. Lo que va encima usa `cartelColors` (theme.ts), igual en
// claro y en oscuro.
import { memo, useMemo, type ReactNode } from 'react';
import { useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { makeStyles, space, type Tone } from '@/theme';

/** Un cuadro de la orilla mide dos pixeles del lugar (390 puntos son 230). */
const SQUARE = 3.4;
const ROWS = 3;

/** El tablero de la orilla en un solo trazo: cientos de cuadros sueltos costarían en Android. */
export function edgePath(width: number): string {
  let d = '';
  for (let row = 0; row < ROWS; row++) for (let x = row % 2 ? 0 : SQUARE; x < width; x += SQUARE * 2) d += `M${x.toFixed(1)} ${(row * SQUARE).toFixed(1)}h${SQUARE}v${SQUARE}h-${SQUARE}z`;
  return d;
}

const Edge = memo(function Edge({ width, color }: { width: number; color: string }) {
  const d = useMemo(() => edgePath(width), [width]);
  return (
    <Svg width={width} height={ROWS * SQUARE} accessible={false}>
      <Path d={d} fill={color} />
    </Svg>
  );
});

export function Cartel({ tone, children, style }: { tone: Tone; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  return (
    <View style={[styles.block, { backgroundColor: tone.solid }, style]}>
      <View style={styles.edge} pointerEvents="none">
        <Edge width={width} color={tone.solid} />
      </View>
      {children}
    </View>
  );
}

const useStyles = makeStyles(() => ({
  block: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.xl },
  edge: { position: 'absolute', left: 0, top: -ROWS * SQUARE },
}));
