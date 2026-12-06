// Un programa del libro (decisión 0018): 18 rutinas completas para empezar. Los que van con tu meta y con donde entrenas
// salen primero. «Usarlo» copia sus días como rutinas tuyas, en tu plan; desde ahí las editas como quieras.
// Los programas pueden cambiar desde la nube sin otra versión de la app (decisión 0031). Quien es admin ve, además,
// «Publicar tu plan en este programa»: lo que armó con el editor de siempre pasa a ser el programa para todos.
import { PROGRAMS, type Program } from '@rolar/catalog';
import { adoptProgram, exerciseName, programFromPlan, programTemplates, summarizeSets, type TrainingGoal } from '@rolar/core';
import { randomUUID } from 'expo-crypto';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { ask, BottomSheet, Button, Group, Muted } from '@/components/ui';
import { readPrefs, type Prefs } from '@/lib/prefs';
import { hideProgram, publishProgram, restoreProgram, useIsAdmin, usePrograms } from '@/lib/programs';
import { errorMessage } from '@/lib/supabase';
import { useSession } from '@/lib/session';
import { useTemplates } from '@/lib/templates';
import { makeStyles, space, type, useTheme } from '@/theme';

const LEVEL: Record<Program['level'], string> = { beginner: 'Para empezar', intermediate: 'Intermedio', advanced: 'Avanzado' };
const EQUIPMENT: Record<Program['equipment'], string> = { gym: 'Gym', dumbbells: 'Mancuernas', kettlebell: 'Pesa rusa', bodyweight: 'Sin equipo' };
/** Tu meta en el idioma del libro. */
const GOAL: Record<TrainingGoal, Program['goal']> = { mat: 'combat', strength: 'strength', muscle: 'muscle', health: 'general' };
const PLACE: Record<NonNullable<Prefs['place']>, Program['equipment'][]> = { gym: ['gym', 'dumbbells', 'kettlebell', 'bodyweight'], dumbbells: ['dumbbells', 'bodyweight'], bodyweight: ['bodyweight'] };

/** Primero lo que va con tu meta y se puede hacer donde entrenas; luego, lo que se puede hacer ahí; al final, lo demás. */
function ranked(prefs: Prefs, programs: Program[]): Program[] {
  const goal = prefs.goal ? GOAL[prefs.goal] : null;
  const can = prefs.place ? PLACE[prefs.place] : null;
  const score = (p: Program) => (can && !can.includes(p.equipment) ? 0 : 2) + (goal === p.goal ? 1 : 0);
  return [...programs].sort((a, b) => score(b) - score(a));
}

const meta = (p: Program) => [`${p.plan.perWeek.gym} de gym`, p.plan.perWeek.combat ? `${p.plan.perWeek.combat} de combate` : null, LEVEL[p.level], EQUIPMENT[p.equipment]].filter(Boolean).join(' · ');

export default function Libro() {
  const styles = useStyles();
  const { color } = useTheme();
  const insets = useSafeAreaInsets();
  const userId = useSession().session!.user.id;
  const routines = useTemplates();
  const cloud = usePrograms();
  const [prefs] = useState(() => readPrefs(userId));
  const admin = useIsAdmin();
  // Quien es admin también ve los escondidos, al final, para poder regresarlos.
  const hiddenIds = useMemo(() => new Set(cloud.remote.filter((r) => r.hidden).map((r) => r.id)), [cloud.remote]);
  const programs = useMemo(
    () => [...ranked(prefs, cloud.programs), ...(admin ? PROGRAMS.filter((p) => hiddenIds.has(p.id)) : [])],
    [prefs, cloud.programs, admin, hiddenIds],
  );
  const [shown, setShown] = useState<Program | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const changedInCloud = !!shown && cloud.remote.some((r) => r.id === shown.id);

  /** Solo admin: sube, esconde o regresa un programa para todos, y relee la lista. */
  async function forEveryone(work: () => Promise<void>) {
    setBusy(true);
    setProblem(null);
    try {
      await work();
      await cloud.reload();
      setShown(null);
    } catch (e) {
      setProblem(await errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function publishPlan(p: Program) {
    const plan = routines.templates.filter((t) => t.in_plan);
    if (!plan.length) return setProblem('Tu plan está vacío: usa este programa, cámbialo con el editor y vuelve aquí.');
    const next = programFromPlan(p, plan);
    ask(
      '¿Publicar para todos?',
      `«${p.name}» queda con las ${plan.length} rutinas de tu plan. Le llega a todos al abrir el libro.`,
      'Publicar',
      () => void forEveryone(() => publishProgram(next)),
    );
  }

  function adopt(p: Program) {
    const ts = programTemplates(p, { newId: () => randomUUID(), savedAt: new Date().toISOString() });
    // Las de tu plan que se quedan guardadas: las copias idénticas del mismo programa se cambian, no se quedan.
    const after = adoptProgram(routines.templates, ts);
    const staying = routines.templates.filter((t) => t.in_plan && after.some((a) => a.id === t.id)).length;
    const go = () => {
      // Las de tu plan anterior se quedan guardadas, fuera del plan; usar otra vez el mismo programa no lo duplica.
      routines.adopt(ts);
      setShown(null);
      router.back();
    };
    if (!staying) return go();
    const why = staying === 1 ? 'Tu rutina de ahora se queda guardada, fuera del plan.' : `Tus ${staying} rutinas de ahora se quedan guardadas, fuera del plan.`;
    ask('¿Cambiar tu plan?', why, 'Cambiar', go);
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
                <Text style={styles.detail}>{hiddenIds.has(p.id) ? `Escondido para todos · ${meta(p)}` : meta(p)}</Text>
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
            {admin && (
              <View style={styles.admin}>
                <Text style={styles.dayName}>Para todos</Text>
                <Button variant="secondary" label="Publicar tu plan en este programa" disabled={busy} onPress={() => publishPlan(shown)} />
                {changedInCloud && (
                  <Button variant="secondary" label="Volver al de la app" disabled={busy} onPress={() => ask('¿Volver al de la app?', 'Se quita lo publicado.', 'Volver', () => void forEveryone(() => restoreProgram(shown.id)))} />
                )}
                {!hiddenIds.has(shown.id) && <Button variant="ghost" label="Esconder para todos" disabled={busy} onPress={() => ask('¿Esconderlo para todos?', 'Ya no sale en el libro de nadie. Tú lo sigues viendo al final, para regresarlo con «Volver al de la app».', 'Esconder', () => void forEveryone(() => hideProgram(shown.id)))} />}
                {problem && <Muted>{problem}</Muted>}
              </View>
            )}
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
  admin: { gap: space.sm, paddingTop: space.md },
  dayName: { ...type.headline, color: color.text },
}));
