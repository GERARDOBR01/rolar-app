// Lo que viene (decisión 0056): tus próximos días en una hoja, con el sello de cada uno. Sale de packages/core/src/ahead.ts.
import { matDays, nearness, type AheadDay, type MatPlan, type Activity } from '@rolar/core';
import { Text, View } from 'react-native';

import { StampDisc } from '@/components/DayStamp';
import { BottomSheet, Button, Group, Muted } from '@/components/ui';
import { makeStyles, space, type } from '@/theme';

export function Ahead({
  visible,
  days,
  activities,
  plan,
  today,
  noGymDays,
  onGymDays,
  onClose,
}: {
  visible: boolean;
  days: AheadDay[];
  activities: Activity[];
  plan: MatPlan;
  today: string;
  /** Si no ha dicho qué días va al gym: se supone que entrena cada día libre, y se ofrece decirlo. */
  noGymDays: boolean;
  onGymDays: () => void;
  onClose: () => void;
}) {
  const styles = useStyles();
  const last = days[days.length - 1]?.date ?? today;
  const mats = matDays(activities, plan, today, today, last);
  return (
    <BottomSheet visible={visible} title="Lo que viene" onClose={onClose}>
      <Group inset={space.lg + 40 + space.md}>
        {days.map((d) => (
          <View key={d.date} style={styles.row} accessible accessibilityLabel={`${d.when}: ${d.title}. ${d.why ?? ''}`}>
            {d.kind === 'rest' ? (
              <View style={styles.rest} />
            ) : (
              <StampDisc pose={d.focus ?? 'bjj'} near={d.focus ? nearness(d.date, mats) : 1} size={40} />
            )}
            <View style={styles.words}>
              <Text style={styles.when}>{d.when}</Text>
              <Text style={[styles.title, d.kind === 'rest' && styles.quiet]}>{d.title}</Text>
              {d.why && <Text style={styles.when}>{d.why}</Text>}
            </View>
          </View>
        ))}
      </Group>
      <Muted style={styles.note}>
        {noGymDays ? 'No me has dicho qué días vas al gym: aquí supongo que entrenas cada día libre.' : 'Es la idea de hoy. Se acomoda con lo que hagas, cómo llegues y lo que te duela.'}
      </Muted>
      {noGymDays ? <Button label="Decir mis días" onPress={onGymDays} /> : <Button label="Listo" onPress={onClose} />}
    </BottomSheet>
  );
}

const useStyles = makeStyles(({ color }) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm },
  rest: { width: 40, height: 40, borderRadius: 20, backgroundColor: color.fill },
  words: { flex: 1 },
  when: { ...type.sub, color: color.muted },
  title: { ...type.headline, color: color.text },
  quiet: { color: color.muted },
  note: { paddingVertical: space.md },
}));
