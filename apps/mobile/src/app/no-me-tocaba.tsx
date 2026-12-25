// Lo que has dicho en Hoy > «Cambiar el día» («No me tocaba», decisión 0044): qué propuso Rolar y por qué. Se puede mandar para afinar las reglas; si no, no
// sale de este teléfono.
import { dayMonth, MISS_NAME, missesText } from '@rolar/core';
import { ScrollView, Share, Text } from 'react-native';

import { ask, Button, Group, GroupBox, Muted } from '@/components/ui';
import { useMisses } from '@/lib/misses';
import { makeStyles, space, type } from '@/theme';

export default function NoMeTocaba() {
  const styles = useStyles();
  const { misses, clear } = useMisses();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Muted style={styles.text}>
        {misses.length
          ? 'Si dices dos veces en cuatro semanas que fue muy largo, la rutina trae un ejercicio menos; si fue muy corto, uno más.'
          : 'Cuando Hoy proponga algo que no te tocaba, dilo ahí en «Cambiar el día». Aquí queda qué propuso y por qué.'}
      </Muted>
      {misses.length > 0 && (
        <>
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
          <Button label="Mandar" onPress={() => Share.share({ message: missesText(misses) }).catch(() => {})} />
          <Button variant="ghost" label="Borrar todo" onPress={() => ask('¿Borrar lo que dijiste?', 'El largo de tus rutinas vuelve al de siempre.', 'Borrar', clear)} />
        </>
      )}
    </ScrollView>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.grouped },
  content: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.xxl, gap: space.lg },
  text: { paddingHorizontal: space.xs },
  name: { ...type.headline, color: color.text },
}));
