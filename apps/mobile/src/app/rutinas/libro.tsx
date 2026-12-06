// Un programa del libro (decisión 0018): 18 rutinas completas para empezar. Los que van con tu meta y con donde entrenas
// salen primero. «Usarlo» copia sus días como rutinas tuyas, en tu plan; desde ahí las editas como quieras.
import { PROGRAMS, type Program } from '@rolar/catalog';
import { exerciseName, programTemplates, sameRoutine, summarizeSets, type TrainingGoal } from '@rolar/core';
import { randomUUID } from 'expo-crypto';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { ask, BottomSheet, Button, Group, Muted } from '@/components/ui';
import { readPrefs, type Prefs } from '@/lib/prefs';
import { useSession } from '@/lib/session';
import { readTemplates, useTemplates } from '@/lib/templates';
import { makeStyles, space, type, useTheme } from '@/theme';

const LEVEL: Record<Program['level'], string> = { beginner: 'Para empezar', intermediate: 'Intermedio', advanced: 'Avanzado' };
const EQUIPMENT: Record<Program['equipment'], string> = { gym: 'Gym', dumbbells: 'Mancuernas', kettlebell: 'Pesa rusa', bodyweight: 'Sin equipo' };
/** Tu meta en el idioma del libro. */
const GOAL: Record<TrainingGoal, Program['goal']> = { mat: 'combat', strength: 'strength', muscle: 'muscle', health: 'general' };
const PLACE: Record<NonNullable<Prefs['place']>, Program['equipment'][]> = { gym: ['gym', 'dumbbells', 'kettlebell', 'bodyweight'], dumbbells: ['dumbbells', 'bodyweight'], bodyweight: ['bodyweight'] };

/** Primero lo que va con tu meta y se puede hacer donde entrenas; luego, lo que se puede hacer ahí; al final, lo demás. */
function ranked(prefs: Prefs): Program[] {
  const goal = prefs.goal ? GOAL[prefs.goal] : null;
  const can = prefs.place ? PLACE[prefs.place] : null;
  const score = (p: Program) => (can && !can.includes(p.equipment) ? 0 : 2) + (goal === p.goal ? 1 : 0);
  return [...PROGRAMS].sort((a, b) => score(b) - score(a));
}

const meta = (p: Program) => [`${p.plan.perWeek.gym} de gym`, p.plan.perWeek.combat ? `${p.plan.perWeek.combat} de combate` : null, LEVEL[p.level], EQUIPMENT[p.equipment]].filter(Boolean).join(' · ');

export default function Libro() {
  const styles = useStyles();
  const { color } = useTheme();
  const insets = useSafeAreaInsets();
  const userId = useSession().session!.user.id;
  const routines = useTemplates();
  const [programs] = useState(() => ranked(readPrefs(userId)));
  const [shown, setShown] = useState<Program | null>(null);

  function adopt(p: Program) {
    const ts = programTemplates(p, { newId: () => randomUUID(), savedAt: new Date().toISOString() });
    const inPlan = routines.templates.filter((t) => t.in_plan);
    const go = () => {
      // Usar otra vez el mismo programa no lo duplica: las copias sin cambios del libro se cambian por las nuevas.
      for (const t of routines.templates) if (t.source === 'book' && ts.some((n) => sameRoutine([t], n) && n.name === t.name)) routines.remove(t.id);
      // Las de tu plan anterior se quedan guardadas, fuera del plan: nada se borra.
      for (const t of readTemplates(userId).filter((x) => x.in_plan)) routines.put({ ...t, in_plan: false });
      routines.add(ts);
      setShown(null);
      router.back();
    };
    if (!inPlan.length) return go();
    ask('¿Cambiar tu plan?', `Tus ${inPlan.length} rutinas de ahora se quedan guardadas, fuera del plan.`, 'Cambiar', go);
  }

  return (
    <>
      <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}>
        <Muted style={styles.intro}>Primero los que van con tu meta y con donde entrenas. Al usar uno, sus días quedan como rutinas tuyas: las cambias como quieras.</Muted>
        <Group>
          {programs.map((p) => (
            <Pressable key={p.id} accessibilityRole="button" onPress={() => setShown(p)} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
              <View style={styles.grow}>
                <Text style={styles.name}>{p.name}</Text>
                <Text style={styles.detail}>{meta(p)}</Text>
                <Text style={styles.blurb}>{p.blurb}</Text>
              </View>
              <Icon name="right" color={color.faint} size={17} width={2.4} />
            </Pressable>
          ))}
        </Group>
      </ScrollView>

      <BottomSheet visible={!!shown} title={shown?.name ?? ''} onClose={() => setShown(null)}>
        {shown && (
          <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheet}>
            <Text style={styles.detail}>{meta(shown)}</Text>
            <Text style={styles.body}>{shown.why}</Text>
            {shown.plan.days.map((d) =>
              d.type === 'gym' ? (
                <View key={d.id} style={styles.day}>
                  <Text style={styles.dayName}>{d.name}</Text>
                  {d.exercises.map((e) => (
                    <Text key={e.exercise_id} style={styles.detail}>
                      {exerciseName(e.exercise_id)}: {summarizeSets(Array.from({ length: e.sets }, () => (e.seconds !== undefined ? { duration_s: e.seconds } : { reps: e.reps ?? 10 })), e.exercise_id)}
                    </Text>
                  ))}
                </View>
              ) : null,
            )}
            <Text style={styles.detail}>{shown.progression}</Text>
            <Button label="Usar este programa" onPress={() => adopt(shown)} />
          </ScrollView>
        )}
      </BottomSheet>
    </>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.grouped },
  content: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.lg },
  intro: { paddingHorizontal: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md, paddingLeft: space.lg + 2, paddingRight: space.lg },
  pressed: { backgroundColor: color.fillPressed },
  grow: { flex: 1, gap: 2 },
  name: { ...type.headline, color: color.text },
  detail: { ...type.sub, color: color.muted },
  blurb: { ...type.sub, color: color.text },
  body: { ...type.body, color: color.text },
  sheetScroll: { flexGrow: 0 },
  sheet: { gap: space.md, paddingBottom: space.md },
  day: { gap: 2 },
  dayName: { ...type.headline, color: color.text },
}));
