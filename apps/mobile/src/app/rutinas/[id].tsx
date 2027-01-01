// Una rutina tuya: su nombre, si va en tu plan, y sus ejercicios con sus series (decisión 0018). Se edita como una
// sesión (components/LogEditor.tsx), con subir y bajar. Nada se guarda hasta «Guardar». `/rutinas/nueva` empieza vacía.
import type { GymLog } from '@rolar/catalog';
import {
  addExercise,
  exerciseName,
  removeExercise,
  removeSet,
  replaceExercise,
  sameRoutine,
  sessionFocus,
  setPerSide,
  setUnit,
  startingSetsFor,
  templateName,
  updateSet,
  type Template,
} from '@rolar/core';
import { randomUUID } from 'expo-crypto';
import { router, Stack, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AboveKeyboard } from '@/components/AboveKeyboard';
import { ExercisePicker } from '@/components/ExercisePicker';
import { ExerciseLine } from '@/components/LogEditor';
import { ask, Button, Choice, Field, Group, GroupBox, Muted } from '@/components/ui';
import { useOnce } from '@/lib/once';
import { readPrefs } from '@/lib/prefs';
import { useSession } from '@/lib/session';
import { startRoutine } from '@/lib/start';
import { readTemplates, useTemplates } from '@/lib/templates';
import { makeStyles, space, type } from '@/theme';

const IN_PLAN = [
  { value: 'si' as const, label: 'En tu plan' },
  { value: 'no' as const, label: 'Solo guardada' },
];

type Picking = { kind: 'add' } | { kind: 'replace'; i: number } | null;

export default function Rutina() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useSession().session!.user.id;
  const routines = useTemplates();
  const isNew = id === 'nueva';
  // El id se decide al abrir: guardar otra vez es la misma rutina, no una copia.
  const [ownId] = useState(() => randomUUID());
  const [original] = useState<Template | null>(() => (isNew ? null : (readTemplates(userId).find((t) => t.id === id) ?? null)));
  const [name, setName] = useState(original?.name ?? '');
  const [inPlan, setInPlan] = useState(original ? !!original.in_plan : true);
  const [log, setLog] = useState<GymLog>(() => ({
    exercises:
      original?.exercises.map((e) => ({
        ...e,
        sets: e.sets.map((s) => ({ ...s })),
      })) ?? [],
    unknown: [],
  }));
  const [open, setOpen] = useState<number | null>(null);
  const [picking, setPicking] = useState<Picking>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  // Al salir con cambios sin guardar, se pregunta. Guardar o borrar sale sin preguntar.
  // `repeat` y `leave` quitan el bloqueo antes de salir: repetir la salida a mano, con el bloqueo puesto, se volvía a bloquear
  // sin fin y tumbaba la app.
  const leave = usePreventRemove(dirty, ({ repeat }) => {
    ask('¿Salir sin guardar?', 'Los cambios a esta rutina se pierden.', 'Salir', () => {
      setDirty(false);
      repeat();
    });
  });

  function edit(next: GymLog) {
    setLog(next);
    setDirty(true);
    setProblem(null);
  }

  function move(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= log.exercises.length) return;
    const exercises = [...log.exercises];
    const [moved] = exercises.splice(i, 1);
    if (!moved) return;
    exercises.splice(j, 0, moved);
    edit({ ...log, exercises });
    setOpen(j);
  }

  function pick(exerciseId: string) {
    if (!picking) return;
    if (picking.kind === 'add') {
      // Lo nuevo llega con series de partida, según tu meta: una rutina sin series no sirve.
      const added = addExercise(log, exerciseId);
      const i = added.exercises.length - 1;
      edit({
        ...added,
        exercises: added.exercises.map((e, k) =>
          k === i
            ? {
                ...e,
                sets: startingSetsFor(exerciseId, readPrefs(userId).goal ?? undefined),
              }
            : e,
        ),
      });
      setOpen(i);
    } else {
      edit(replaceExercise(log, picking.i, exerciseId));
    }
    setPicking(null);
  }

  /** Guarda; si falta algo lo dice abajo, y con `loud` (desde la barra de arriba, donde no se ve lo de abajo) en un aviso. */
  function save(loud = false): Template | null {
    const fail = (why: string) => {
      setProblem(why);
      if (loud) Alert.alert('Falta algo', why);
      return null;
    };
    const exercises = log.exercises.map(({ exercise_id, sets, superset_group }) => ({
      exercise_id,
      sets,
      ...(superset_group !== undefined ? { superset_group } : {}),
    }));
    if (!exercises.length) return fail('Agrega al menos un ejercicio.');
    const empty = exercises.find((e) => e.sets.length === 0);
    if (empty) return fail(`${exerciseName(empty.exercise_id)} no tiene series: agrégale una o quítalo.`);
    const t: Template = {
      ...(original ?? { source: 'mine' as const, used_at: null }),
      id: original?.id ?? ownId,
      name: name.trim() || templateName(exercises),
      // Su día (empuje, jalón o pierna) se queda; solo si le cambiaste los ejercicios sale de lo que trae ahora.
      focus: original && sameRoutine([original], { exercises }) ? original.focus : (sessionFocus(exercises) ?? original?.focus ?? null),
      exercises,
      saved_at: new Date().toISOString(),
      in_plan: inPlan,
    };
    routines.put(t);
    setDirty(false);
    leave();
    return t;
  }

  const saveFromHeader = useOnce(() => {
    if (save(true)) router.back();
  });

  function remove() {
    if (!original) return;
    ask('¿Borrar esta rutina?', original.name, 'Borrar', () => {
      routines.remove(original.id);
      setDirty(false);
      leave();
      router.back();
    });
  }

  if (!isNew && !original) {
    return (
      <View style={styles.missing}>
        <Muted>Esta rutina ya no está en el teléfono.</Muted>
        <Button label="Volver" onPress={() => router.back()} />
      </View>
    );
  }

  return (
    <>
      {/* «Guardar» también arriba: con varios ejercicios abiertos, el de abajo queda lejos. */}
      <Stack.Screen
        options={{
          title: isNew ? 'Nueva rutina' : 'Tu rutina',
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              hitSlop={12}
              onPress={saveFromHeader}
            >
              <Text maxFontSizeMultiplier={1.15} style={styles.headerSave}>Guardar</Text>
            </Pressable>
          ),
        }}
      />
      <AboveKeyboard>
        <ScrollView
          style={styles.screen}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}
          keyboardShouldPersistTaps="handled"
        >
          <Group>
            <GroupBox>
              <Text style={styles.label}>Nombre</Text>
              <Field
                value={name}
                onChangeText={(v) => {
                  setName(v);
                  setDirty(true);
                }}
                placeholder={log.exercises.length ? templateName(log.exercises) : 'Día A, Pierna, Torso…'}
                accessibilityLabel="Nombre de la rutina"
                maxLength={60}
              />
            </GroupBox>
            <GroupBox>
              <Choice
                label="En tu plan"
                fill
                options={IN_PLAN}
                value={inPlan ? 'si' : 'no'}
                onChange={(v) => {
                  setInPlan(v === 'si');
                  setDirty(true);
                }}
              />
              <Muted style={styles.help}>{inPlan ? 'Hoy te la propone en su turno, después de la anterior.' : 'No sale sola en Hoy: la empiezas tú.'}</Muted>
            </GroupBox>
          </Group>

          <Group title="Ejercicios" note={log.exercises.length ? 'Toca uno para cambiar sus series, el orden o el ejercicio.' : undefined}>
            {log.exercises.map((ex, i) => (
              <View key={`${ex.exercise_id}-${i}`} style={styles.line}>
                <ExerciseLine
                  ex={ex}
                  open={open === i}
                  planning
                  onToggle={() => setOpen(open === i ? null : i)}
                  onChangeSet={(j, patch) => edit(updateSet(log, i, j, patch))}
                  onRemoveSet={(j) => edit(removeSet(log, i, j))}
                  onAddSet={() => {
                    // La serie nueva repite la última; sin ninguna, las de partida.
                    const last = ex.sets[ex.sets.length - 1];
                    const sets = last ? [...ex.sets, { ...last }] : startingSetsFor(ex.exercise_id).slice(0, 1);
                    edit({
                      ...log,
                      exercises: log.exercises.map((e, k) => (k === i ? { ...e, sets } : e)),
                    });
                  }}
                  onReplace={() => setPicking({ kind: 'replace', i })}
                  onRemove={() => {
                    edit(removeExercise(log, i));
                    setOpen(null);
                  }}
                  onUnit={(unit) => edit(setUnit(log, i, unit))}
                  onPerSide={(perSide) => edit(setPerSide(log, i, perSide))}
                  {...(i > 0 ? { onMoveUp: () => move(i, -1) } : {})}
                  {...(i < log.exercises.length - 1 ? { onMoveDown: () => move(i, 1) } : {})}
                />
              </View>
            ))}
            <Button variant="ghost" label="+ Agregar ejercicio" onPress={() => setPicking({ kind: 'add' })} />
          </Group>

          {problem && <Text style={styles.problem}>{problem}</Text>}

          <View style={styles.actions}>
            <Button
              label="Guardar"
              onPress={() => {
                if (save()) router.back();
              }}
            />
            {original && (
              <Button
                variant="secondary"
                label={dirty ? 'Guardar y empezar' : 'Empezar'}
                onPress={() => {
                  const t = dirty ? save() : original;
                  if (t) {
                    startRoutine(userId, t.id, 'replace');
                  }
                }}
              />
            )}
            {original && <Button variant="ghost" label="Borrar rutina" onPress={remove} />}
          </View>
        </ScrollView>
      </AboveKeyboard>

      <ExercisePicker
        visible={picking !== null}
        title={picking?.kind === 'replace' ? 'Cambiar ejercicio' : 'Agregar ejercicio'}
        similarTo={picking?.kind === 'replace' ? log.exercises[picking.i]?.exercise_id : undefined}
        onPick={pick}
        onClose={() => setPicking(null)}
      />
    </>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.grouped },
  content: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.xl },
  label: { ...type.label, color: color.text, paddingBottom: space.xs },
  help: { paddingTop: space.sm },
  line: { paddingHorizontal: space.lg + 2, paddingVertical: space.sm },
  problem: { ...type.sub, color: color.danger, paddingHorizontal: space.xs },
  headerSave: { ...type.headline, color: color.accent },
  actions: { gap: space.sm },
  missing: {
    flex: 1,
    padding: space.xl,
    gap: space.lg,
    justifyContent: 'center',
  },
}));
