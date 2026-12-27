// «Cómo estás»: una barra por parte del cuerpo, de verde (fresca) a rojo (pide descanso), y tu fuerza contra tu mejor marca.
// Las cuentas viven en packages/core/src/panel.ts. Tocar una parte dice qué la cargó y cuándo vuelve.
import type { Joint } from '@rolar/catalog';
import { bodyLine, bodyParts, exerciseName, partDetail, strengthNow, strengthWord, ZONE_STATE_NAME, type Activity, type Part } from '@rolar/core';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { makeStyles, radius, space, type } from '@/theme';

import { LoadBar } from './LoadBar';
import { Group, Muted } from './ui';

export function BodyPanel({ activities, now, today, pains }: { activities: Activity[]; now: number; today: string; pains: { joint: Joint }[] }) {
  const styles = useStyles();
  const [open, setOpen] = useState<Part | null>(null);
  const parts = useMemo(() => bodyParts(activities, now, pains), [activities, now, pains]);
  // Una barra solo para lo que tiene algo que decir (cargado, con dolor o tocado); lo fresco, en una fila de nombres.
  const shown = parts.filter((p) => p.state !== 'fresh' || p.hurts || p.part === open);
  const fresh = parts.filter((p) => !shown.includes(p));
  const strength = useMemo(() => strengthNow(activities, today), [activities, today]);
  return (
    <View style={styles.wrap}>
      <Text accessibilityRole="header" style={styles.line}>
        {bodyLine(parts)}
      </Text>
      <Group title="Qué tan cargado estás" note="Verde, para entrenar. Rojo, pide descanso. Toca una para ver qué la cargó.">
        {shown.map((p) => {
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
        {fresh.length > 0 && (
          <View style={styles.row}>
            <Text style={styles.word}>{shown.length ? 'Lo demás, para entrenar' : ZONE_STATE_NAME.fresh}</Text>
            <View style={styles.chips}>
              {fresh.map((p) => (
                <Pressable
                  key={p.part}
                  accessibilityRole="button"
                  accessibilityLabel={`${p.name}, ${ZONE_STATE_NAME[p.state].toLowerCase()}`}
                  onPress={() => setOpen(p.part)}
                  style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
                >
                  <Text style={styles.chipText}>{p.name}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: color.fill },
  chipText: { ...type.sub, fontFamily: type.data.fontFamily, color: color.text },
}));
