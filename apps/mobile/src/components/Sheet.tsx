// La hoja: el entreno del día como una hoja de gym a la antigua. Se lee antes de salir (o en el gym, si se abre):
// cada ejercicio con sus series, el peso y la intensidad. Sin descansos, sin marcar series, sin avisos.
// Al terminar, «Salió como en la hoja» guarda todo como estaba (app/entreno.tsx).
import { exerciseName, FEEL_NAME, feelOf, hintOf, lacksWeight, progressionVerb, tiredNote, type Draft } from '@rolar/core';
import { useRef, type ComponentRef } from 'react';
import { Pressable, Text, View } from 'react-native';

import { sheetText } from '@/lib/sheet-weight';
import { makeStyles, space, type, useTheme } from '@/theme';

import { Icon } from './Icon';
import type { Anchor } from './Menu';
import { Button, Group, Muted, useLargeText } from './ui';

type Exercise = Draft['log']['exercises'][number];

export function Sheet({
  draft,
  notes = {},
  onApplyHint,
  onExercise,
  onWeight,
}: {
  draft: Draft;
  notes?: Record<string, string>;
  onApplyHint: (i: number) => void;
  /** Tocar un ejercicio: Cambiar, Acomodar, Me duele, No me gusta, Quitar hoy (components/ExerciseActions.tsx), junto a su fila. */
  onExercise: (i: number, anchor: Anchor) => void;
  /** «Poner peso», donde iría el peso de los que aún no lo tienen (decisión 0091). */
  onWeight: (i: number) => void;
}) {
  const exercises = draft.log.exercises;
  if (exercises.length === 0) return <Muted>La hoja está vacía. Agrega un ejercicio.</Muted>;
  return (
    <Group>
      {exercises.map((ex, i) => (
        <Row
          key={i}
          ex={ex}
          light={!!draft.light}
          note={notes[ex.exercise_id]}
          mat={draft.mat?.[ex.exercise_id]}
          tired={tiredNote(draft, ex.exercise_id)}
          linked={ex.superset_group !== undefined && exercises[i + 1]?.superset_group === ex.superset_group}
          hint={hintOf(draft, i)?.text}
          hintLabel={progressionVerb(hintOf(draft, i))}
          onApplyHint={() => onApplyHint(i)}
          onPress={(anchor) => onExercise(i, anchor)}
          onWeight={lacksWeight(ex) ? () => onWeight(i) : undefined}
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
  tired,
  linked,
  hint,
  hintLabel,
  onApplyHint,
  onPress,
  onWeight,
}: {
  ex: Exercise;
  light: boolean;
  note?: string;
  mat?: string;
  tired?: string;
  linked: boolean;
  hint?: string;
  hintLabel: string;
  onApplyHint: () => void;
  onPress: (anchor: Anchor) => void;
  onWeight: (() => void) | undefined;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  const large = useLargeText();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const open = () => ref.current?.measureInWindow((x, y, width, height) => onPress({ x, y, width, height }));
  return (
    <View>
      <View ref={ref} collapsable={false} style={onWeight && !large && styles.withWeight}>
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Cómo se sintió, cambiar, acomodar, me duele, no me gusta o quitar hoy"
          onPress={open}
          style={({ pressed }) => [onWeight && !large && styles.grow, pressed && styles.pressed]}
        >
          <SheetRow ex={ex} light={light} note={note} mat={mat} tired={tired} linked={linked} plain={!!onWeight && !large} />
        </Pressable>
        {onWeight && (
          <Button variant="ghost" label="Poner peso" accessibilityLabel={`Poner peso a ${exerciseName(ex.exercise_id)}`} onPress={onWeight} style={[styles.putWeight, large && styles.putWeightBelow]} />
        )}
        {onWeight && !large && (
          // Los tres puntos siguen en su lugar y abren lo mismo que la fila; el lector de pantalla ya la leyó.
          <Pressable accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden tabIndex={-1} onPress={open} style={styles.more}>
            <Icon name="more" color={color.muted} size={22} />
          </Pressable>
        )}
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
export function SheetRow({ ex, light, note, mat, tired, linked, plain }: { ex: Exercise; light?: boolean; note?: string; mat?: string; tired?: string; linked?: boolean; /** Sin los tres puntos: van aparte. */ plain?: boolean }) {
  const styles = useStyles();
  const { color } = useTheme();
  const feel = feelOf(ex.sets);
  // El peso, grande y a la derecha: es lo que se busca con la barra enfrente. Con letra grande no cabe al lado y va en su línea.
  const large = useLargeText();
  const { weight, lines } = sheetText(ex, light);
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <Text style={styles.name}>{exerciseName(ex.exercise_id)}</Text>
        {note ? <Text style={styles.note}>{note}</Text> : null}
        {weight && large ? (
          <Text style={styles.weight}>
            {weight.value} {weight.unit} {weight.label}
          </Text>
        ) : null}
        {lines.map((line, k) => (
          <Text key={k} style={styles.line}>
            {line}
          </Text>
        ))}
        {tired ? <Text style={styles.note}>{tired}</Text> : null}
        {mat ? <Text style={styles.note}>Para el tapete. {mat}</Text> : null}
        {feel ? <Text style={styles.note}>Se sintió: {FEEL_NAME[feel].toLowerCase()}</Text> : null}
        {linked ? <Text style={styles.note}>En superserie con el siguiente</Text> : null}
      </View>
      {weight && !large ? (
        <View style={styles.load}>
          <Text style={styles.weight}>
            {weight.value}
            <Text style={styles.unit}> {weight.unit}</Text>
          </Text>
          {weight.label ? <Text style={styles.per}>{weight.label}</Text> : null}
        </View>
      ) : null}
      {plain ? null : <Icon name="more" color={color.muted} size={22} />}
    </View>
  );
}

const useStyles = makeStyles(({ color }) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingLeft: space.lg + 2, paddingRight: space.lg },
  text: { flex: 1, gap: 2 },
  name: { ...type.headline, color: color.text },
  note: { ...type.sub, color: color.accent },
  line: { ...type.sub, color: color.muted, fontVariant: ['tabular-nums'] },
  load: { alignItems: 'flex-end' },
  weight: { ...type.heading, color: color.text, fontVariant: ['tabular-nums'] },
  unit: { ...type.sub, color: color.muted },
  per: { ...type.small, color: color.muted },
  hint: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg + 2, paddingRight: space.md, paddingBottom: space.md },
  hintText: { ...type.sub, color: color.muted, flex: 1 },
  hintButton: { minHeight: 44, paddingHorizontal: space.lg + 2 },
  withWeight: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  putWeight: { minHeight: 44, paddingHorizontal: space.sm },
  putWeightBelow: { alignSelf: 'flex-start', marginLeft: space.sm + 2, marginTop: -space.sm },
  more: { minHeight: 44, justifyContent: 'center', paddingLeft: space.xs, paddingRight: space.lg },
  pressed: { backgroundColor: color.fillPressed },
}));
