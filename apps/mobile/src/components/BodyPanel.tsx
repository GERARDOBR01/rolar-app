// «Cómo estás»: una barra por parte del cuerpo, de azul (fresca) a rojo (pide descanso), y tu fuerza contra tu mejor marca.
// Las cuentas viven en packages/core/src/panel.ts. Tocar una parte dice qué la cargó y cuándo vuelve.
import type { Joint } from '@rolar/catalog';
import { bodyLine, bodyParts, exerciseName, partDetail, strengthNow, strengthWord, ZONE_STATE_NAME, type Activity, type Part } from '@rolar/core';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { makeStyles, space, type } from '@/theme';

import { LoadBar } from './LoadBar';
import { Group, Muted } from './ui';

export function BodyPanel({ activities, now, today, pains }: { activities: Activity[]; now: number; today: string; pains: { joint: Joint }[] }) {
  const styles = useStyles();
  const [open, setOpen] = useState<Part | null>(null);
  const parts = useMemo(() => bodyParts(activities, now, pains), [activities, now, pains]);
  const strength = useMemo(() => strengthNow(activities, today), [activities, today]);
  return (
    <View style={styles.wrap}>
      <Text accessibilityRole="header" style={styles.line}>
        {bodyLine(parts)}
      </Text>
      <Group title="Qué tan cargado estás" note="Azul, para entrenar. Rojo, pide descanso. Toca una para ver qué la cargó.">
        {parts.map((p) => {
          const detail = open === p.part ? partDetail(activities, p.part, now, today) : null;
          const word = p.hurts ? `${ZONE_STATE_NAME[p.state]} · te duele` : ZONE_STATE_NAME[p.state];
          return (
            <Pressable
              key={p.part}
              accessibilityRole="button"
              accessibilityState={{ expanded: open === p.part }}
              onPress={() => setOpen((o) => (o === p.part ? null : p.part))}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <View style={styles.head}>
                <Text style={styles.name}>{p.name}</Text>
                <Text style={styles.word}>{word}</Text>
              </View>
              <LoadBar level={p.level} />
              {detail && (
                <View style={styles.detail}>
                  <Muted>{detail.sources.length ? `Lo que la cargó: ${detail.sources.join('; ')}.` : 'Nada reciente la cargó.'}</Muted>
                  {detail.freshOn && <Muted>Vuelve a estar fresca {detail.freshOn}.</Muted>}
                </View>
              )}
            </Pressable>
          );
        })}
      </Group>
      {strength.length > 0 && (
        <Group title="Tu fuerza" note="Lo mejor de tus últimas cuatro semanas contra tu mejor marca, en el básico que más haces.">
          {strength.map((s) => (
            <View key={s.focus} accessible style={styles.row}>
              <View style={styles.head}>
                <Text style={styles.name}>{s.name}</Text>
                <Text style={styles.word}>{strengthWord(s.ratio)}</Text>
              </View>
              <LoadBar level={s.ratio} plain />
              <Muted>{exerciseName(s.exercise_id)}</Muted>
            </View>
          ))}
        </Group>
      )}
    </View>
  );
}

const useStyles = makeStyles(({ color }) => ({
  wrap: { gap: space.xl, marginTop: space.xl },
  line: { ...type.heading, color: color.text, paddingHorizontal: space.xs },
  row: { paddingHorizontal: space.lg + 2, paddingVertical: space.md, gap: space.sm },
  pressed: { backgroundColor: color.fillPressed },
  // Con letra grande la palabra baja al siguiente renglón en vez de cortarse.
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: space.md },
  name: { ...type.headline, color: color.text },
  word: { ...type.sub, color: color.muted },
  detail: { gap: space.xs },
}));
