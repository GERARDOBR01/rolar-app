// Los discos de un lado de la barra, dibujados: para cargarla sin hacer la cuenta (decisión 0080). El texto de arriba dice
// lo mismo (platesLine), así que el lector de pantalla se salta el dibujo.
import { plateStacks, plateTone, type PlateLoad, type PlateUnit } from '@rolar/core';
import { Text, View } from 'react-native';

import { makeStyles, plateColors, space, type } from '@/theme';

const HEAVIEST: Record<PlateUnit, number> = { kg: 25, lb: 45 };
const TALL = 52;

/** El texto y su dibujo. El texto va arriba: en un teléfono chico, lo que quede bajo la orilla es el dibujo. Sin discos, solo el texto. */
export function Plates({ load, unit, line }: { load: PlateLoad; unit: PlateUnit; line: string }) {
  const styles = useStyles();
  return (
    <View style={styles.both}>
      <Text style={styles.line}>{line}</Text>
      <PlateBar load={load} unit={unit} />
    </View>
  );
}

function PlateBar({ load, unit }: { load: PlateLoad; unit: PlateUnit }) {
  const styles = useStyles();
  if (!load.side.length) return null;
  const { stacks, each } = plateStacks(load);
  return (
    <View style={styles.bar} accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <View style={styles.shaft} />
      <View style={styles.collar} />
      {stacks.map(({ plate, n }, k) => {
        const size = Math.min(1, plate / HEAVIEST[unit]);
        const color = plateColors[plateTone(plate, unit)];
        return (
          <View key={plate} style={styles.stack}>
            <View style={styles.discs}>
              {Array.from({ length: each ? n : 1 }, (_, i) => (
                <View key={i} style={[styles.disc, { height: TALL * (0.4 + 0.6 * Math.sqrt(size)), width: 7 + 6 * size, backgroundColor: color }]} />
              ))}
            </View>
            <Text maxFontSizeMultiplier={1.3} style={styles.label}>
              {plate}
              {n > 1 ? ` ×${n}` : ''}
            </Text>
          </View>
        );
      })}
      <View style={styles.tip} />
    </View>
  );
}

const useStyles = makeStyles(({ color }) => ({
  both: { gap: space.xs },
  line: { ...type.sub, color: color.muted, textAlign: 'center' },
  bar: { flexDirection: 'row', alignSelf: 'center', gap: 2 },
  // La barra va a la altura del centro de los discos; el número, abajo.
  shaft: { width: 34, height: 6, marginTop: TALL / 2 - 3, backgroundColor: color.muted, borderTopLeftRadius: 3, borderBottomLeftRadius: 3 },
  collar: { width: 6, height: 18, marginTop: TALL / 2 - 9, borderRadius: 2, backgroundColor: color.muted },
  tip: { width: 20, height: 10, marginTop: TALL / 2 - 5, borderTopRightRadius: 3, borderBottomRightRadius: 3, backgroundColor: color.muted },
  stack: { alignItems: 'center', gap: space.xs, paddingHorizontal: 1 },
  discs: { height: TALL, flexDirection: 'row', alignItems: 'center', gap: 2 },
  disc: { borderRadius: 3, borderWidth: 1, borderColor: color.line },
  label: { ...type.caption, color: color.muted, fontVariant: ['tabular-nums'] },
}));
