// Tu semana: cada día es gym, jiu jitsu, los dos o descanso. Lo usan la bienvenida y Tú (decisiones 0017 y 0060).
// Con esto la app sabe qué días toca gym (un día que no es de gym va a descanso) y cuáles ruedas (el día antes, nada
// pesado de pierna ni de agarre). Si tus días de gym se pueden acomodar mejor con tus clases, lo dice y a un toque se cambia.
import { betterGymDays, capitalize, dayList, dayName, type BjjKind } from '@rolar/core';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { readCache, writeCache } from '@/lib/cache';
import { kindTone, makeStyles, radius, space, type, useTheme } from '@/theme';

import { Button, Muted } from './ui';

/** De lunes a domingo, con el número de Date.getDay (0 = domingo). */
const WEEK = [1, 2, 3, 4, 5, 6, 0];
/** La semana en que dijiste «Así está bien»: esa no se vuelve a sugerir. */
const KEPT = 'weekfit:kept';

const toggle = (days: number[], d: number) => (days.includes(d) ? days.filter((x) => x !== d) : [...days, d]);

export function WeekPlan({
  gymDays,
  bjjDays,
  bjjKind,
  onChange,
}: {
  gymDays: number[];
  bjjDays: number[];
  bjjKind: BjjKind;
  onChange: (gym: number[], bjj: number[]) => void;
}) {
  const styles = useStyles();
  const [kept, setKept] = useState(() => readCache<string>(KEPT)?.value ?? null);
  const key = JSON.stringify([[...gymDays].sort(), [...bjjDays].sort(), bjjKind]);
  const fit = kept === key ? null : betterGymDays(gymDays, bjjDays.length ? { days: bjjDays, kind: bjjKind } : null);

  return (
    <View style={styles.week}>
      {WEEK.map((d) => {
        const gym = gymDays.includes(d);
        const bjj = bjjDays.includes(d);
        return (
          <View key={d} style={styles.day}>
            <Text maxFontSizeMultiplier={1.15} style={styles.name} accessible={false}>
              {capitalize(dayName(d)).slice(0, 3)}
            </Text>
            <Mark label="Gym" day={d} on={gym} kind="gym" onPress={() => onChange(toggle(gymDays, d), bjjDays)} />
            <Mark label="Jiu jitsu" day={d} on={bjj} kind="bjj" onPress={() => onChange(gymDays, toggle(bjjDays, d))} />
          </View>
        );
      })}
      <Muted>Un día puede llevar los dos. Sin marcar, es de descanso.</Muted>
      {fit && (
        <View style={styles.fit}>
          <Text style={styles.fitTitle}>Para el gym te conviene {dayList(fit.days)}</Text>
          <Muted>{fit.why}</Muted>
          <View style={styles.actions}>
            <Button label="Usar esos días" onPress={() => onChange(fit.days, bjjDays)} style={styles.action} />
            <Button
              variant="secondary"
              label="Así está bien"
              onPress={() => {
                writeCache(KEPT, key);
                setKept(key);
              }}
              style={styles.action}
            />
          </View>
        </View>
      )}
    </View>
  );
}

/** `kind` da el color, el mismo de los sellos: el gym ladrillo y el jiu jitsu verde. */
function Mark({ label, day, on, kind, onPress }: { label: string; day: number; on: boolean; kind: 'gym' | 'bjj'; onPress: () => void }) {
  const styles = useStyles();
  const { scheme } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={`${label}, ${dayName(day)}`}
      onPress={onPress}
      style={({ pressed }) => [styles.mark, on && { backgroundColor: kindTone(kind, scheme).solid }, pressed && styles.pressed]}
    >
      <Text maxFontSizeMultiplier={1.15} numberOfLines={1} style={[styles.markText, on && styles.markTextOn]}>
        {label}
      </Text>
    </Pressable>
  );
}

const useStyles = makeStyles(({ color }) => ({
  week: { gap: space.sm },
  day: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  name: { ...type.label, color: color.text, width: 40 },
  mark: { flex: 1, minHeight: 44, borderRadius: radius.pill, backgroundColor: color.fill, alignItems: 'center', justifyContent: 'center' },
  markText: { ...type.label, color: color.muted },
  markTextOn: { color: color.accentText },
  pressed: { opacity: 0.65 },
  fit: { gap: space.xs, paddingTop: space.sm },
  fitTitle: { ...type.headline, color: color.text },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingTop: space.sm },
  action: { flexGrow: 1 },
}));
