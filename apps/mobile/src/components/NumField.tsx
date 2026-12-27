// Campo numérico que no pierde lo que se va escribiendo (p. ej. «22,» antes del «5»).
// Con `step`, lleva − y + a los lados: en el gym se corrige con un toque, sin abrir el teclado.
import { nudge } from '@rolar/core';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { sideReach } from '@/lib/touch';
import { font, makeStyles, radius, type } from '@/theme';

import { Field, numText, parseNum } from './ui';

export function NumField({
  value,
  onChange,
  label,
  int = false,
  width = 72,
  showLabel = true,
  step,
  button = 34,
  gap = 6,
  max,
}: {
  value: number | undefined;
  onChange: (n: number | undefined) => void;
  label: string;
  int?: boolean;
  width?: number;
  /** En una tabla con encabezado, la etiqueta sobra: queda solo para el lector de pantalla. */
  showLabel?: boolean;
  /** Cuánto sube o baja cada toque de ± (ver stepFor en packages/core). Sin `step`, no hay botones. */
  step?: number;
  /** El ancho de ±, donde la fila va apretada. */
  button?: number;
  /** Lo que hay hasta el vecino de al lado: de ahí sale cuánto puede alcanzar de más el dedo. */
  gap?: number;
  max?: number;
}) {
  const styles = useStyles();
  const [text, setText] = useState(numText(value));
  // Si el valor cambia desde fuera (otra serie copiada, un toque de ±), el texto lo sigue.
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    setPrev(value);
    if (parseNum(text, { int }) !== value) setText(numText(value));
  }

  const bump = (dir: 1 | -1) => {
    const next = nudge(value, dir, step!);
    onChange(max !== undefined && next !== undefined ? Math.min(max, next) : next);
  };

  const field = (
    <Field
      accessibilityLabel={label}
      value={text}
      keyboardType={int ? 'number-pad' : 'decimal-pad'}
      selectTextOnFocus
      onChangeText={(t) => {
        setText(t);
        const n = parseNum(t, { int });
        onChange(max !== undefined && n !== undefined ? Math.min(max, n) : n);
      }}
      style={[styles.field, { width }, step !== undefined && styles.fieldInStepper]}
    />
  );

  return (
    <View style={styles.box}>
      {step === undefined ? (
        field
      ) : (
        <View style={styles.stepper}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Menos ${label}`} hitSlop={{ top: 2, bottom: 2, left: sideReach(button, gap) }} onPress={() => bump(-1)} style={({ pressed }) => [styles.btn, { width: button }, pressed && styles.pressed]}>
            <Text style={styles.btnText}>−</Text>
          </Pressable>
          {field}
          <Pressable accessibilityRole="button" accessibilityLabel={`Más ${label}`} hitSlop={{ top: 2, bottom: 2, right: sideReach(button, gap) }} onPress={() => bump(1)} style={({ pressed }) => [styles.btn, { width: button }, pressed && styles.pressed]}>
            <Text style={styles.btnText}>+</Text>
          </Pressable>
        </View>
      )}
      {showLabel && <Text style={styles.label}>{label}</Text>}
    </View>
  );
}

const useStyles = makeStyles(({ color }) => ({
  box: { alignItems: 'center', gap: 2 },
  field: { textAlign: 'center', fontFamily: font.medium, fontVariant: ['tabular-nums'], paddingHorizontal: 0 },
  fieldInStepper: { minHeight: 44, borderRadius: radius.sm },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  btn: { minHeight: 44, borderRadius: radius.sm, backgroundColor: color.fill, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  btnText: { fontFamily: font.medium, fontSize: 20, color: color.text, lineHeight: 24 },
  label: { ...type.small, color: color.muted },
}));
