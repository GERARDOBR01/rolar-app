// Lo que has dicho en Hoy > «Cambiar el día» («No me tocaba», decisión 0044): qué propuso Rolar y por qué. Se puede mandar para afinar las reglas; si no, no
// sale de este teléfono. Arriba, cómo le fue a Rolar contigo en cuatro semanas (decisión 0073).
import { dayMonth, MISS_NAME, trialLines, trialText } from '@rolar/core';
import { useMemo } from 'react';
import { ScrollView, Share, Text } from 'react-native';

import { ask, Button, Group, GroupBox, Muted } from '@/components/ui';
import { useToday } from '@/lib/awake';
import { useMisses } from '@/lib/misses';
import { useYear } from '@/lib/year';
import { makeStyles, space, type } from '@/theme';

export default function NoMeTocaba() {
  const styles = useStyles();
  const { misses, clear } = useMisses();
  const { activities } = useYear();
  const today = useToday();
  const lines = useMemo(() => (activities ? trialLines(activities, misses, today) : []), [activities, misses, today]);
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Muted style={styles.text}>
        {misses.length
          ? 'Si dices dos veces en cuatro semanas que fue muy largo, la rutina trae un ejercicio menos; si fue muy corto, uno más.'
          : 'Cuando Hoy proponga algo que no te tocaba, dilo ahí en «Cambiar el día». Aquí queda qué propuso y por qué.'}
      </Muted>
      {lines.length > 0 && (
        <Group title="Tus últimas cuatro semanas" note="Sirve para afinar Rolar. Solo sale de tu teléfono si lo mandas.">
          <GroupBox>
            {lines.map((l) => (
              <Text key={l} style={styles.line}>{l}</Text>
            ))}
          </GroupBox>
        </Group>
      )}
      {misses.length > 0 && (
        <Group>
          {misses.map((m, k) => (
            <GroupBox key={k}>
              <Text style={styles.name}>{MISS_NAME[m.kind]}</Text>
              <Muted>
                {dayMonth(m.day)} · {m.title}. {m.reasons.join(' ')}
              </Muted>
            </GroupBox>
          ))}
        </Group>
      )}
      {(lines.length > 0 || misses.length > 0) && <Button label="Mandar" onPress={() => Share.share({ message: trialText(lines, misses) }).catch(() => {})} />}
      {misses.length > 0 && (
        <Button variant="ghost" label="Borrar todo" onPress={() => ask('¿Borrar lo que dijiste?', 'El largo de tus rutinas vuelve al de siempre.', 'Borrar', clear)} />
      )}
    </ScrollView>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.grouped },
  content: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.xxl, gap: space.lg },
  text: { paddingHorizontal: space.xs },
  line: { ...type.body, color: color.text },
  name: { ...type.headline, color: color.text },
}));
