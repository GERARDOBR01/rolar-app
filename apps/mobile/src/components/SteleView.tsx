// La estela del año: doce filas de piedra (los meses), un punto por día. Lleno el gym, claro el jiu jitsu, y
// los dos el mismo día, lleno con borde. Sin números: se lee de un vistazo.
import type { Stele, SteleDay } from '@rolar/core';
import { Text, View } from 'react-native';

import { font, makeStyles, space } from '@/theme';

const MONTH_LETTER = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

export function SteleView({ stele, accessibilityLabel }: { stele: Stele; accessibilityLabel: string }) {
  const styles = useStyles();
  const dot: Record<SteleDay, object> = { rest: styles.rest, gym: styles.gym, bjj: styles.bjj, both: styles.both, off: styles.off };
  return (
    <View style={styles.root} accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      {stele.months.map((days, m) => (
        <View key={m} style={styles.row}>
          <Text style={styles.month}>{MONTH_LETTER[m]}</Text>
          <View style={styles.days}>
            {days.map((d, k) => (
              <View key={k} style={[styles.dot, dot[d]]} />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles(({ color }) => ({
  root: { gap: 4, alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  month: { width: 12, fontFamily: font.medium, fontSize: 10, color: color.faint, textAlign: 'center' },
  days: { flex: 1, flexDirection: 'row', justifyContent: 'space-between' },
  dot: { width: 6, height: 6, borderRadius: 3 },
  rest: { backgroundColor: color.fill },
  gym: { backgroundColor: color.accent },
  bjj: { backgroundColor: color.mapMove },
  both: { backgroundColor: color.accent, borderWidth: 1, borderColor: color.text },
  off: { backgroundColor: color.clear },
}));
