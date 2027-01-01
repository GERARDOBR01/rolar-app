// Lo que un entrenador vería en tu plan (decisión 0065): a lo más dos cosas, con su arreglo a un toque. Va debajo de
// «Tu plan» en Tus rutinas. Con «Así está bien» se calla hasta que haya algo distinto que decir.
import { excludedIds, reviewPlan, withExercise, type Template } from '@rolar/core';
import { randomUUID } from 'expo-crypto';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { readCache, writeCache } from '@/lib/cache';
import { gymOnPhone } from '@/lib/day-plan';
import { dayKey } from '@/lib/draft';
import { readExercisePrefs } from '@/lib/exercise-prefs';
import { painsOf, type DayData } from '@/lib/history';
import { readPrefs, routineProfile } from '@/lib/prefs';
import { makeStyles, space, type } from '@/theme';

import { Button, Group, Muted } from './ui';

const keptKey = (userId: string) => `plan-review:kept:${userId}`;

export function PlanNotes({ userId, templates, onPut }: { userId: string; templates: Template[]; onPut: (t: Template) => void }) {
  const styles = useStyles();
  const [kept, setKept] = useState(() => readCache<string>(keptKey(userId))?.value ?? null);
  const prefs = readPrefs(userId);
  const day = readCache<DayData>(dayKey(userId))?.value;
  const { fit, goal } = routineProfile(prefs, gymOnPhone(userId, []));
  const notes = reviewPlan({ templates, gymDays: prefs.gymDays, pains: day ? painsOf(day) : [], exclude: excludedIds(readExercisePrefs(userId)), fit, ...(goal ? { goal } : {}) });
  if (!notes) return null;
  if (!notes.length) return <Muted style={styles.fine}>Tu plan trae de todo.</Muted>;
  const key = notes.map((n) => n.text).join('|');
  if (kept === key) return null;

  return (
    <Group title="Lo que le vería un entrenador">
      {notes.map(({ text, add, create }) => (
        <View key={text} style={styles.note}>
          <Text style={styles.text}>{text}</Text>
          {add || create ? (
            <Button
              variant="secondary"
              label={create ? 'Crear' : 'Agregar'}
              onPress={() => {
                const saved_at = new Date().toISOString();
                if (create) return onPut({ ...create, id: randomUUID(), saved_at, source: 'mine', in_plan: true, used_at: null });
                const t = templates.find((x) => x.id === add!.template);
                if (t) onPut({ ...withExercise(t, add!.exercise_id, goal), saved_at });
              }}
              style={styles.button}
            />
          ) : null}
        </View>
      ))}
      <View style={styles.note}>
        <Button
          variant="secondary"
          label="Así está bien"
          onPress={() => {
            writeCache(keptKey(userId), key);
            setKept(key);
          }}
          style={styles.keep}
        />
      </View>
    </Group>
  );
}

const useStyles = makeStyles(({ color }) => ({
  fine: { paddingHorizontal: space.lg + 2, marginTop: -space.md },
  note: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.md, paddingVertical: space.md, paddingLeft: space.lg + 2, paddingRight: space.md },
  text: { ...type.sub, color: color.text, flexGrow: 1, flexShrink: 1, flexBasis: 180 },
  keep: { minHeight: 44, flexGrow: 1 },
  button: { minHeight: 44, paddingHorizontal: space.lg + 2 },
}));
