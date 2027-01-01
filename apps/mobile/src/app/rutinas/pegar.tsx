// La rutina de tu entrenador (decisión 0018): la pegas como te la mandó (un mensaje, una nota) y se lee sin IA, con
// reglas (core/routine-text.ts). Ves lo que entendió antes de guardar; lo que no reconoció lo eliges tú o lo quitas.
// Se guarda como rutinas tuyas, en tu plan, en el orden del texto.
import { exerciseName, readRoutineText, summarizeSets, type ReadRoutine, type Template } from '@rolar/core';
import { randomUUID } from 'expo-crypto';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AboveKeyboard } from '@/components/AboveKeyboard';
import { ExercisePicker } from '@/components/ExercisePicker';
import { Icon } from '@/components/Icon';
import { BottomSheet, Button, Field, Group, Muted } from '@/components/ui';
import { readPrefs } from '@/lib/prefs';
import { useSession } from '@/lib/session';
import { useTemplates } from '@/lib/templates';
import { makeStyles, space, type, useTheme } from '@/theme';

const EXAMPLE = 'Día 1 - Pecho y tríceps\nPress banca 4x8 80kg\nAperturas 3x12\nFondos 3 x al fallo\n\nDía 2 - Pierna\nSentadilla 5x5\nPeso muerto rumano 3x10';
const MAX = 12000;

type At = { r: number; l: number };

export default function Pegar() {
  const styles = useStyles();
  const { color } = useTheme();
  const insets = useSafeAreaInsets();
  const userId = useSession().session!.user.id;
  const routines = useTemplates();
  const [text, setText] = useState('');
  const [read, setRead] = useState<ReadRoutine[] | null>(null);
  const [touched, setTouched] = useState<At | null>(null);
  const [picking, setPicking] = useState<At | null>(null);

  const lines = read?.flatMap((r) => r.lines) ?? [];
  const unknown = lines.filter((l) => !l.exercise_id).length;
  const ready = read?.filter((r) => r.lines.some((l) => l.exercise_id)) ?? [];

  function readText() {
    setRead(readRoutineText(text, { unit: readPrefs(userId).unit }));
  }

  function setLine(at: At, exercise_id: string | null) {
    setRead((rs) =>
      (rs ?? [])
        .map((r, i) =>
          i !== at.r
            ? r
            : {
                ...r,
                lines: exercise_id === null ? r.lines.filter((_, j) => j !== at.l) : r.lines.map((l, j) => (j === at.l ? { ...l, exercise_id, guess: false } : l)),
              },
        )
        .filter((r) => r.lines.length > 0),
    );
  }

  function save() {
    const now = new Date().toISOString();
    const ts: Template[] = ready.map((r) => ({
      id: randomUUID(),
      name: r.name,
      focus: null,
      // Lo que no se reconoció y no elegiste no entra.
      exercises: r.lines.flatMap((l) => (l.exercise_id ? [{ exercise_id: l.exercise_id, sets: l.sets }] : [])),
      saved_at: now,
      source: 'coach',
      in_plan: true,
      used_at: null,
    }));
    routines.add(ts);
    router.back();
  }

  const touchedLine = touched ? read?.[touched.r]?.lines[touched.l] : undefined;

  return (
    <>
      <AboveKeyboard>
        <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]} keyboardShouldPersistTaps="handled">
          {!read ? (
            <>
              <Muted style={styles.intro}>
                Pega la rutina como te la mandaron. Un renglón por ejercicio, con sus series («4x8», «3 series de 12», «3 x 30 s»); un
                renglón como «Día 1» o «Pierna:» empieza otra rutina. También sirve copiada de Notion o de una tabla.
              </Muted>
              <Field
                multiline
                value={text}
                onChangeText={setText}
                placeholder={EXAMPLE}
                maxLength={MAX}
                style={styles.input}
                accessibilityLabel="La rutina de tu entrenador"
              />
              <Button label="Leer la rutina" disabled={!text.trim()} onPress={readText} />
            </>
          ) : read.length === 0 ? (
            <>
              <Muted style={styles.intro}>No encontré ejercicios. Revisa que cada uno tenga su renglón, con sus series: «Sentadilla 4x8».</Muted>
              <Button variant="secondary" label="Volver al texto" onPress={() => setRead(null)} />
            </>
          ) : (
            <>
              <Muted style={styles.intro}>
                {unknown
                  ? `Esto entendí. ${unknown === 1 ? 'Un renglón no lo reconocí' : `${unknown} renglones no los reconocí`}: tócalo para elegir el ejercicio. Lo que no elijas no se guarda.`
                  : 'Esto entendí. Toca un ejercicio para cambiarlo o quitarlo.'}
              </Muted>
              {read.map((r, ri) => (
                <Group key={`${r.name}-${ri}`} title={r.name}>
                  {r.lines.map((l, li) => (
                    <Pressable
                      key={`${l.raw}-${li}`}
                      accessibilityRole="button"
                      onPress={() => setTouched({ r: ri, l: li })}
                      style={({ pressed }) => [styles.line, pressed && styles.pressed]}
                    >
                      <View style={styles.grow}>
                        <Text style={[styles.name, !l.exercise_id && { color: color.danger }]}>{l.exercise_id ? exerciseName(l.exercise_id) : `No lo reconocí: «${l.name || l.raw}»`}</Text>
                        <Text style={styles.detail}>
                          {[l.sets.length ? summarizeSets(l.sets, l.exercise_id ?? undefined) : null, l.guess ? `escribiste «${l.name}»` : null].filter(Boolean).join(' · ')}
                        </Text>
                      </View>
                      <Icon name="right" color={color.faint} size={17} width={2.4} />
                    </Pressable>
                  ))}
                </Group>
              ))}
              <Button
                label={ready.length === 1 ? 'Guardar en tu plan' : `Guardar ${ready.length} rutinas en tu plan`}
                disabled={ready.length === 0}
                onPress={save}
              />
              <Button variant="ghost" label="Volver al texto" onPress={() => setRead(null)} />
            </>
          )}
        </ScrollView>
      </AboveKeyboard>

      <BottomSheet visible={!!touchedLine} title={touchedLine ? `«${touchedLine.raw}»` : ''} onClose={() => setTouched(null)}>
        <View style={styles.sheet}>
          <Button
            label={touchedLine?.exercise_id ? 'Cambiar el ejercicio' : 'Elegir el ejercicio'}
            onPress={() => {
              setPicking(touched);
              setTouched(null);
            }}
          />
          <Button
            variant="ghost"
            label="Quitar este renglón"
            onPress={() => {
              if (touched) setLine(touched, null);
              setTouched(null);
            }}
          />
        </View>
      </BottomSheet>

      {/* Con `key`: cada renglón abre el buscador con su propio nombre ya escrito. */}
      <ExercisePicker
        key={picking ? `${picking.r}-${picking.l}` : 'cerrado'}
        visible={picking !== null}
        title="Elige el ejercicio"
        initialQuery={picking ? (read?.[picking.r]?.lines[picking.l]?.name ?? '') : ''}
        onPick={(id) => {
          if (picking) setLine(picking, id);
          setPicking(null);
        }}
        onClose={() => setPicking(null)}
      />
    </>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.grouped },
  content: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.lg },
  intro: { paddingHorizontal: space.xs },
  input: { minHeight: 220, textAlignVertical: 'top', paddingTop: space.md },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md, paddingLeft: space.lg + 2, paddingRight: space.lg },
  pressed: { backgroundColor: color.fillPressed },
  grow: { flex: 1, gap: 2 },
  name: { ...type.headline, color: color.text },
  detail: { ...type.sub, color: color.muted },
  sheet: { gap: space.sm },
}));
