// La hoja: el entreno del día como una hoja de gym a la antigua. Se lee antes de salir (o en el gym, si se abre):
// cada ejercicio con sus series, el peso y la intensidad. Sin descansos, sin marcar series, sin avisos.
// Al terminar, «Salió como en la hoja» guarda todo como estaba (app/entreno.tsx).
import { exerciseName, FEEL_NAME, feelOf, hintOf, progressionVerb, sheetLines, type Draft } from '@rolar/core';
import { useRef, type ComponentRef } from 'react';
import { Pressable, Text, View } from 'react-native';

import { makeStyles, space, type, useTheme } from '@/theme';

import { Icon } from './Icon';
import type { Anchor } from './Menu';
import { Button, Group, Muted } from './ui';

type Exercise = Draft['log']['exercises'][number];

export function Sheet({
  draft,
  notes = {},
  onApplyHint,
  onExercise,
}: {
  draft: Draft;
  notes?: Record<string, string>;
  onApplyHint: (i: number) => void;
  /** Tocar un ejercicio: Cambiar, Me duele, No me gusta, Quitar hoy (components/ExerciseActions.tsx), junto a su fila. */
  onExercise: (i: number, anchor: Anchor) => void;
}) {
  const exercises = draft.log.exercises;
  if (exercises.length === 0) return <Muted>La hoja está vacía. Agrega ejercicios en la lista.</Muted>;
  return (
    <Group>
      {exercises.map((ex, i) => (
        <Row
          key={i}
          ex={ex}
          light={!!draft.light}
          note={notes[ex.exercise_id]}
          mat={draft.mat?.[ex.exercise_id]}
          linked={ex.superset_group !== undefined && exercises[i + 1]?.superset_group === ex.superset_group}
          hint={hintOf(draft, i)?.text}
          hintLabel={progressionVerb(hintOf(draft, i))}
          onApplyHint={() => onApplyHint(i)}
          onPress={(anchor) => onExercise(i, anchor)}
        />
      ))}
    </Group>
  );
}

function Row({
  ex,
  light,
  note,
  mat,
  linked,
  hint,
  hintLabel,
  onApplyHint,
  onPress,
}: {
  ex: Exercise;
  light: boolean;
  note?: string;
  mat?: string;
  linked: boolean;
  hint?: string;
  hintLabel: string;
  onApplyHint: () => void;
  onPress: (anchor: Anchor) => void;
}) {
  const styles = useStyles();
  const ref = useRef<ComponentRef<typeof View>>(null);
  return (
    <View>
      <View ref={ref} collapsable={false}>
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Cómo se sintió, cambiar, me duele, no me gusta o quitar hoy"
          onPress={() => ref.current?.measureInWindow((x, y, width, height) => onPress({ x, y, width, height }))}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <SheetRow ex={ex} light={light} note={note} mat={mat} linked={linked} />
        </Pressable>
      </View>
      {hint ? (
        <View style={styles.hint}>
          <Text style={styles.hintText}>{hint}</Text>
          <Button variant="secondary" label={hintLabel} onPress={onApplyHint} style={styles.hintButton} />
        </View>
      ) : null}
    </View>
  );
}

/** Lo que dice la fila de un ejercicio: también se ve levantada detrás de su menú. */
export function SheetRow({ ex, light, note, mat, linked }: { ex: Exercise; light?: boolean; note?: string; mat?: string; linked?: boolean }) {
  const styles = useStyles();
  const { color } = useTheme();
  const feel = feelOf(ex.sets);
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <Text style={styles.name}>{exerciseName(ex.exercise_id)}</Text>
        {note ? <Text style={styles.note}>{note}</Text> : null}
        {sheetLines(ex, light).map((line, k) => (
          <Text key={k} style={styles.line}>
            {line}
          </Text>
        ))}
        {mat ? <Text style={styles.note}>Para el tapete. {mat}</Text> : null}
        {feel ? <Text style={styles.note}>Se sintió: {FEEL_NAME[feel].toLowerCase()}</Text> : null}
        {linked ? <Text style={styles.note}>En superserie con el siguiente</Text> : null}
      </View>
      <Icon name="more" color={color.muted} size={22} />
    </View>
  );
}

const useStyles = makeStyles(({ color }) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingLeft: space.lg + 2, paddingRight: space.lg },
  text: { flex: 1, gap: 2 },
  name: { ...type.headline, color: color.text },
  note: { ...type.sub, color: color.accent },
  line: { ...type.sub, color: color.muted, fontVariant: ['tabular-nums'] },
  hint: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg + 2, paddingRight: space.md, paddingBottom: space.md },
  hintText: { ...type.sub, color: color.accent, flex: 1 },
  hintButton: { minHeight: 44, paddingHorizontal: space.lg + 2 },
  pressed: { backgroundColor: color.fillPressed },
}));
