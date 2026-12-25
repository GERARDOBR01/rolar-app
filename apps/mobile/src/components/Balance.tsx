// Qué tan parejo va tu gym (decisión 0057): una barra por grupo y la frase de lo que va corto. Sale de core/balance.ts.
import type { GymBalance } from '@rolar/core';
import { Text, View } from 'react-native';

import { GroupBox, Group } from '@/components/ui';
import { makeStyles, radius, space, type } from '@/theme';

export function Balance({ balance }: { balance: GymBalance }) {
  const styles = useStyles();
  const max = Math.max(1, ...balance.groups.map((g) => g.sets));
  return (
    <Group title="Qué tan parejo vas" style={styles.block} note="Series por semana, en promedio de las últimas cuatro. Si ruedas seguido, menos es normal.">
      <GroupBox style={styles.box}>
        <Text style={styles.line}>{balance.line}</Text>
        {balance.groups.map((g) => (
          <View key={g.muscle} accessible accessibilityLabel={`${g.name}: ${g.sets} series por semana`}>
            <View style={styles.row}>
              <Text style={styles.name}>{g.name}</Text>
              <Text style={styles.sets}>{g.sets}</Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.bar, g.short && styles.short, { width: `${(g.sets / max) * 100}%` }]} />
            </View>
          </View>
        ))}
      </GroupBox>
    </Group>
  );
}

const useStyles = makeStyles(({ color }) => ({
  block: { marginTop: space.xl },
  box: { gap: space.md },
  line: { ...type.callout, color: color.text },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: space.xs },
  name: { ...type.sub, color: color.text },
  sets: { ...type.sub, color: color.muted, fontVariant: ['tabular-nums'] },
  track: { height: 8, borderRadius: radius.pill, backgroundColor: color.fill, overflow: 'hidden' },
  bar: { height: 8, borderRadius: radius.pill, backgroundColor: color.accentSolid },
  short: { opacity: 0.45 },
}));
