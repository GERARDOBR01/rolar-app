// Una hoja para anotar un número (tu peso, una medida, tu altura): el campo, la unidad, Guardar y, si ya había uno,
// Quitar. Lo que está fuera de rango no se guarda y dice por qué, en una línea.
import { useState } from 'react';
import { Text, View } from 'react-native';

import { BottomSheet, Button, Field, Muted, numText, parseNum } from '@/components/ui';
import { makeStyles, space, type } from '@/theme';

export interface NumberAsk {
  title: string;
  unit: string;
  value: number | undefined;
  /** Lo que se acepta, en la unidad de la hoja. */
  min: number;
  max: number;
  int?: boolean;
  help?: string;
  onSave: (n: number) => void;
  /** Si se puede quitar lo anotado. */
  onRemove?: () => void;
}

export function NumberSheet({ ask, onClose }: { ask: NumberAsk | null; onClose: () => void }) {
  const styles = useStyles();
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  // Cada pregunta nueva empieza con su valor (se ajusta al pintar, no en un efecto).
  const [shown, setShown] = useState<NumberAsk | null>(null);
  if (shown !== ask) {
    setShown(ask);
    setText(numText(ask?.value));
    setProblem(null);
  }

  function save() {
    if (!ask) return;
    const n = parseNum(text, { int: ask.int });
    if (n === undefined || n < ask.min || n > ask.max) return setProblem(`Escribe un número entre ${ask.min} y ${ask.max}.`);
    ask.onSave(n);
    onClose();
  }

  return (
    <BottomSheet visible={!!ask} title={ask?.title ?? ''} onClose={onClose}>
      {ask && (
        <View style={styles.sheet}>
          <View style={styles.row}>
            <Field
              value={text}
              onChangeText={(t) => {
                setText(t);
                setProblem(null);
              }}
              keyboardType={ask.int ? 'number-pad' : 'decimal-pad'}
              autoFocus
              selectTextOnFocus
              onSubmitEditing={save}
              accessibilityLabel={ask.title}
              style={styles.field}
              maxLength={6}
            />
            <Text style={styles.unit}>{ask.unit}</Text>
          </View>
          {problem ? <Text style={styles.problem}>{problem}</Text> : ask.help ? <Muted>{ask.help}</Muted> : null}
          <Button label="Guardar" onPress={save} />
          {ask.onRemove && ask.value !== undefined && (
            <Button
              variant="ghost"
              label="Quitar"
              onPress={() => {
                ask.onRemove?.();
                onClose();
              }}
            />
          )}
        </View>
      )}
    </BottomSheet>
  );
}

const useStyles = makeStyles(({ color }) => ({
  sheet: { gap: space.md, paddingBottom: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  field: { flex: 1, ...type.title },
  unit: { ...type.headline, color: color.muted },
  problem: { ...type.sub, color: color.danger },
}));
