// «¿Con cuánto?»: al guardar la hoja, los ejercicios que llevan peso y aún no lo tienen, con un campo cada uno (decisión 0091).
// Nunca obliga: se guarda con los que llenes, o sin ninguno.
import { exerciseName, LOAD_NAME, loadMode, type Draft } from '@rolar/core';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { makeStyles, space, type } from '@/theme';

import { NumField } from './NumField';
import { BottomSheet, Button, Muted } from './ui';

export const WEIGHT_HELP = 'Uno que te deje 2 o 3 de sobra.';
/** Más que esto es un dedazo. */
export const MAX_WEIGHT = 999;

/** «kg por mano»: cómo se cuenta el peso de un ejercicio, en su unidad. */
export const weightUnit = (id: string, unit: 'kg' | 'lb') => (loadMode(id) === 'total' ? unit : `${unit} ${LOAD_NAME[loadMode(id)]}`);

export function WeightAsk({
  draft,
  at,
  unitOf,
  onSave,
  onClose,
}: {
  draft: Draft;
  /** Los que faltan, por su lugar en la hoja. Null: cerrada. */
  at: number[] | null;
  unitOf: (i: number) => 'kg' | 'lb';
  /** Lo que escribiste, por lugar; vacío con «Guardar sin peso». */
  onSave: (weights: Map<number, number>) => void;
  onClose: () => void;
}) {
  const styles = useStyles();
  const [typed, setTyped] = useState<Record<number, number | undefined>>({});
  // Cada vez que se abre, en blanco (se ajusta al pintar, no en un efecto).
  const [shown, setShown] = useState(at);
  if (shown !== at) {
    setShown(at);
    setTyped({});
  }
  return (
    <BottomSheet visible={!!at} title="¿Con cuánto?" onClose={onClose}>
      {at && (
        <View style={styles.sheet}>
          {at.map((i) => {
            const id = draft.log.exercises[i]?.exercise_id;
            if (!id) return null;
            const unit = weightUnit(id, unitOf(i));
            return (
              <View key={i} style={styles.row}>
                <Text style={styles.name}>{exerciseName(id)}</Text>
                <NumField label={`${exerciseName(id)}, ${unit}`} showLabel={false} width={76} max={MAX_WEIGHT} value={typed[i]} onChange={(n) => setTyped((t) => ({ ...t, [i]: n }))} />
                <Text style={styles.unit}>{unit}</Text>
              </View>
            );
          })}
          <Muted>Con eso, la próxima hoja ya trae tu peso y te dice cuándo subir.</Muted>
          <Button label="Guardar" onPress={() => onSave(new Map(at.flatMap((i) => (typed[i] ? [[i, typed[i]!] as [number, number]] : []))))} />
          <Button variant="ghost" label="Guardar sin peso" onPress={() => onSave(new Map())} />
        </View>
      )}
    </BottomSheet>
  );
}

const useStyles = makeStyles(({ color }) => ({
  sheet: { gap: space.md, paddingBottom: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  name: { ...type.headline, color: color.text, flex: 1 },
  unit: { ...type.sub, color: color.muted, width: 62 },
}));
