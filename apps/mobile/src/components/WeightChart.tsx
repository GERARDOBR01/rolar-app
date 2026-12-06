// Tu peso en una gráfica tranquila (decisión 0030): la tendencia como línea y cada pesaje como un punto suave. Sin
// ejes ni cuadrícula: el número grande está arriba, aquí solo se ve hacia dónde va. El límite de tu categoría, si
// compites, como una raya punteada.
import { dayMonth, type TrendPoint } from '@rolar/core';
import { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { makeStyles, space, type, useTheme } from '@/theme';

const HEIGHT = 140;
const PAD = 8;

export function WeightChart({ points, limit, label }: { points: TrendPoint[]; limit: number | null; label: (kg: number) => string }) {
  const styles = useStyles();
  const { color } = useTheme();
  const [width, setWidth] = useState(0);
  if (points.length < 2) return null;
  const values = points.flatMap((p) => [p.trend, ...(p.kg !== null ? [p.kg] : [])]);
  if (limit !== null) values.push(limit);
  const lo = Math.min(...values) - 0.3;
  const hi = Math.max(...values) + 0.3;
  const x = (i: number) => PAD + (i / (points.length - 1)) * (width - PAD * 2);
  const y = (kg: number) => PAD + ((hi - kg) / (hi - lo)) * (HEIGHT - PAD * 2);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.trend).toFixed(1)}`).join(' ');
  const first = points[0]!;
  const last = points[points.length - 1]!;
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityLabel={`Tu tendencia: de ${label(first.trend)} a ${label(last.trend)} en ${points.length} días.`}
    >
      {width > 0 && (
        <Svg width={width} height={HEIGHT}>
          {limit !== null && <Line x1={PAD} x2={width - PAD} y1={y(limit)} y2={y(limit)} stroke={color.faint} strokeWidth={1.5} strokeDasharray="4 5" />}
          {points.map((p, i) => (p.kg !== null ? <Circle key={p.day} cx={x(i)} cy={y(p.kg)} r={2.6} fill={color.faint} /> : null))}
          <Path d={line} stroke={color.accent} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Circle cx={x(points.length - 1)} cy={y(last.trend)} r={5} fill={color.accent} />
        </Svg>
      )}
      <View style={styles.ends}>
        <Text style={styles.end}>{dayMonth(first.day)}</Text>
        {limit !== null && <Text style={styles.end}>Raya: tu límite, {label(limit)}</Text>}
        <Text style={styles.end}>Hoy</Text>
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ color }) => ({
  ends: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: space.xs },
  end: { ...type.caption, color: color.muted },
}));
