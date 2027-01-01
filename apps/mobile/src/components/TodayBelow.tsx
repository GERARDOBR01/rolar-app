// Lo de abajo de Hoy (decisión 0087): solo «Mañana» y «Cómo estás». Lo demás vive en su lugar: tus rutinas y la comida en Tú, la técnica de
// la semana en Mapa. En campamento de torneo, la comida vuelve a salir aquí con su línea del pesaje. Sin nada que decir, no se pinta nada.
import { View } from 'react-native';

import { Group, LinkRow, Muted } from '@/components/ui';
import { makeStyles, space } from '@/theme';

interface Row {
  value: string;
  onPress: () => void;
}

export function TodayBelow({ tomorrow, body, food }: { tomorrow: Row | null; body: Row | null; food: (Row & { line: string }) | null }) {
  const styles = useStyles();
  if (!tomorrow && !body && !food) return null;
  return (
    <View style={styles.box}>
      <Group>
        {tomorrow && <LinkRow label="Mañana" value={tomorrow.value} onPress={tomorrow.onPress} />}
        {body && <LinkRow label="Cómo estás" value={body.value} onPress={body.onPress} />}
        {food && <LinkRow label="Comida de hoy" value={food.value} onPress={food.onPress} />}
      </Group>
      {food && <Muted style={styles.line}>{food.line}</Muted>}
    </View>
  );
}

const useStyles = makeStyles(() => ({
  box: { paddingHorizontal: space.lg, paddingTop: space.xl + space.xs },
  line: { paddingHorizontal: space.lg, paddingTop: space.sm },
}));
