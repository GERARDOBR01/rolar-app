// Una barra que se llena de verde a rojo: cuánto carga una parte del cuerpo. El degradado está fijo en la barra entera, así que lo
// corto se ve verde y solo lo muy cargado llega al rojo. Sin número: la palabra va al lado (decisión 0043).
import { useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { loadColors, makeStyles, useTheme } from '@/theme';

const HEIGHT = 10;

export function LoadBar({ level, plain }: { level: number; plain?: boolean }) {
  const styles = useStyles();
  const { scheme, color } = useTheme();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [width, setWidth] = useState(0);
  const c = loadColors[scheme];
  // Lo mínimo se ve como un punto, no como una raya.
  const fill = level <= 0 ? 0 : Math.max(HEIGHT, width * Math.min(1, level));
  return (
    <View style={styles.track} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && fill > 0 && (
        <View style={[styles.fill, { width: fill }, plain && { backgroundColor: color.accentSolid }]}>
          {!plain && (
            <Svg width={width} height={HEIGHT}>
              <Defs>
                <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0.12" stopColor={c.from} />
                  <Stop offset="0.55" stopColor={c.mid} />
                  <Stop offset="0.88" stopColor={c.to} />
                </LinearGradient>
              </Defs>
              <Rect width={width} height={HEIGHT} fill={`url(#${id})`} />
            </Svg>
          )}
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles(({ color }) => ({
  track: { height: HEIGHT, borderRadius: HEIGHT / 2, backgroundColor: color.fill, overflow: 'hidden' },
  fill: { ...StyleSheet.absoluteFill, right: undefined, borderRadius: HEIGHT / 2, overflow: 'hidden' },
}));
