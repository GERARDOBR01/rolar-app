// Barras simples hechas con vistas, sin librería de gráficas: una columna por valor, la última resaltada.
// Para pocas cosas (8 semanas, 12 sesiones): si hiciera falta más, se cambia aquí.
import { Text, View } from 'react-native';

import { makeStyles, space, type } from '@/theme';

export interface Bar {
  /** Lo de abajo de la columna. */
  label: string;
  value: number;
  /** Una parte de la columna en el color secundario (jiu jitsu dentro de la semana). */
  secondary?: number;
}

export function Bars({ bars, height = 96, accessibilityLabel }: { bars: Bar[]; height?: number; accessibilityLabel: string }) {
  const styles = useStyles();
  const max = Math.max(1, ...bars.map((b) => b.value + (b.secondary ?? 0)));
  return (
    <View accessible accessibilityLabel={accessibilityLabel} style={styles.wrap}>
      <View style={[styles.plot, { height }]}>
        {bars.map((b, k) => {
          const last = k === bars.length - 1;
          return (
            <View key={k} style={styles.col}>
              {!!b.secondary && <View style={[styles.secondary, { height: (b.secondary / max) * height }]} />}
              {b.value > 0 && <View style={[styles.bar, last && styles.barLast, { height: (b.value / max) * height }]} />}
              {b.value === 0 && !b.secondary && <View style={styles.zero} />}
            </View>
          );
        })}
      </View>
      <View style={styles.labels}>
        {bars.map((b, k) => (
          <Text key={k} maxFontSizeMultiplier={1} style={styles.label} numberOfLines={1}>
            {b.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ color }) => ({
  wrap: { gap: space.xs },
  plot: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  col: { flex: 1, justifyContent: 'flex-end', gap: 2 },
  bar: { backgroundColor: color.accentSolid, opacity: 0.55, borderRadius: 5 },
  barLast: { opacity: 1 },
  secondary: { backgroundColor: color.bodyMid, opacity: 0.45, borderRadius: 5 },
  zero: { height: 3, borderRadius: 2, backgroundColor: color.fill },
  labels: { flexDirection: 'row', gap: space.sm },
  // Se sale un poco de su columna: con ocho semanas, «26/10» no cabía en un teléfono chico.
  label: { ...type.small, fontSize: 11, letterSpacing: -0.3, marginHorizontal: -space.xs, color: color.muted, flex: 1, textAlign: 'center', fontVariant: ['tabular-nums'] },
}));
