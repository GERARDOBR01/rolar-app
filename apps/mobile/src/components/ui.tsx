// Piezas de interfaz comunes, con las formas de iOS: cápsulas, listas agrupadas y hojas que suben desde abajo.
// Colores, fuentes y espacios salen de src/theme.ts; aquí solo se arman.
import { Children, Fragment, isValidElement, useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useOnce } from '@/lib/once';
import { TOUCH } from '@/lib/touch';
import { cartelColors, font, hairline, makeStyles, radius, space, SPRING, type, useTheme, type Tone } from '@/theme';

import { Icon, type IconName } from './Icon';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  busy,
  tone,
  icon,
  cartel,
  repeat,
  accessibilityLabel,
  style,
}: {
  label: string;
  /** Si fuera de su lugar el texto no dice a qué se refiere («Poner peso a sentadilla»). */
  accessibilityLabel?: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  busy?: boolean;
  /** El color del día, en el botón principal. Sin él, índigo. */
  tone?: Tone;
  /** Un ícono chico después del texto. */
  icon?: IconName;
  /** Sobre el cartel (components/Cartel.tsx): el principal en papel con la letra del color del día; los demás, en sombra. */
  cartel?: boolean;
  /** Se toca varias veces seguidas a propósito («+15», «+ Serie»). Los demás ignoran el segundo toque pegado al primero. */
  repeat?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  const once = useOnce(onPress);
  const primary = variant === 'primary';
  const ink = cartel ? (primary ? (tone?.solid ?? color.accentSolid) : cartelColors.paper) : primary ? color.accentText : variant === 'danger' ? color.danger : variant === 'ghost' ? color.accent : color.text;
  return (
    <Pressable
      accessibilityRole="button"
      {...(accessibilityLabel ? { accessibilityLabel } : {})}
      accessibilityState={{ disabled: disabled || busy, busy }}
      onPress={repeat ? onPress : once}
      disabled={disabled || busy}
      style={({ pressed }) => [styles.button, styles[variant], primary && tone && { backgroundColor: tone.solid }, cartel && (primary ? styles.cartelPrimary : styles.cartelOther), (disabled || busy) && styles.disabled, pressed && styles.pressed, style]}
    >
      {busy ? (
        <ActivityIndicator color={ink} />
      ) : (
        <>
          <Text style={[styles.buttonText, { color: ink }]} numberOfLines={2}>
            {label}
          </Text>
          {icon && <Icon name={icon} color={ink} size={16} />}
        </>
      )}
    </Pressable>
  );
}

/** Tapa lo que pasa bajo la hora y la batería al desplazar, en las pantallas sin barra de título. */
export function StatusBand({ color }: { color: string }) {
  const insets = useSafeAreaInsets();
  return <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: color }} />;
}

/** Un botón redondo que flota: cerrar, más, anotar. */
export function RoundButton({ icon, label, onPress, size = 44, repeat, style }: { icon: IconName; label: string; onPress: () => void; size?: number; repeat?: boolean; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  const { color } = useTheme();
  const once = useOnce(onPress);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={Math.max(0, (TOUCH - size) / 2)}
      onPress={repeat ? onPress : once}
      style={({ pressed }) => [styles.round, { width: size, height: size, borderRadius: size / 2 }, pressed && styles.pressed, style]}
    >
      <Icon name={icon} color={color.text} size={size >= 52 ? 24 : 21} />
    </Pressable>
  );
}

/** Un bloque suelto: avisos y lo que no es una lista. */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[useStyles().card, style]}>{children}</View>;
}

/** Lista agrupada: filas en un bloque, con su título arriba y su nota abajo. Las líneas entre filas se ponen solas. */
export function Group({ title, note, children, style, inset = space.lg }: { title?: string; note?: ReactNode; children: ReactNode; style?: StyleProp<ViewStyle>; inset?: number }) {
  const styles = useStyles();
  const rows = Children.toArray(children).filter(Boolean);
  return (
    <View style={style}>
      {title ? (
        <Text accessibilityRole="header" style={styles.groupTitle}>
          {title}
        </Text>
      ) : null}
      <View style={styles.group}>
        {rows.map((row, k) => (
          <Fragment key={isValidElement(row) && row.key !== null ? row.key : k}>
            {k > 0 && <View style={[styles.groupLine, { marginLeft: inset }]} />}
            {row}
          </Fragment>
        ))}
      </View>
      {note ? <Text style={styles.groupNote}>{note}</Text> : null}
    </View>
  );
}

/** Contenido libre dentro de una lista agrupada. */
export function GroupBox({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[useStyles().groupBox, style]}>{children}</View>;
}

/** Línea fina para separar sin encerrar. */
export function Rule({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[useStyles().rule, style]} />;
}

/** El título grande de una pantalla. */
/** `fixed`: ya es muy grande; con la letra del teléfono al doble se partía a media palabra. */
export function Title({ children, style, fixed }: { children: ReactNode; style?: StyleProp<TextStyle>; fixed?: boolean }) {
  return (
    <Text accessibilityRole="header" {...(fixed ? { maxFontSizeMultiplier: 1 } : {})} style={[useStyles().title, style]}>
      {children}
    </Text>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityRole="header" style={useStyles().section}>
      {children}
    </Text>
  );
}

export function Body({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[useStyles().body, style]}>{children}</Text>;
}

export function Muted({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[useStyles().muted, style]}>{children}</Text>;
}

export function Field(props: TextInputProps) {
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <TextInput
      placeholderTextColor={color.muted}
      selectionColor={color.accent}
      cursorColor={color.accent}
      {...props}
      style={[styles.field, props.style]}
    />
  );
}

/** Como Choice, pero se pueden prender varias: cada una se prende o se apaga al tocarla. */
export function Toggles<T extends string | number>({
  options,
  value,
  onChange,
  label,
  fill,
}: {
  options: { value: T; label: string }[];
  value: T[];
  onChange: (v: T[]) => void;
  /** Para el lector de pantalla. */
  label: string;
  /** Todas en un renglón, repartidas a lo ancho (los días de la semana). */
  fill?: boolean;
}) {
  const styles = useStyles();
  return (
    <View style={[styles.choices, fill && styles.oneRow]} accessibilityLabel={label}>
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}
            style={({ pressed }) => [styles.choice, fill && styles.choiceFill, on && styles.choiceOn, pressed && styles.pressed]}
          >
            <Text style={[styles.choiceText, on && styles.choiceTextOn]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Una opción entre pocas (tipo de jiu jitsu, cómo llegas, nivel de dolor). Con `fill`, un control de segmentos:
 * las opciones se reparten el ancho, así que la letra crece poco: si no, se cortaban.
 */
export function Choice<T extends string | number>({
  options,
  value,
  onChange,
  label,
  fill,
}: {
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (v: T) => void;
  /** Para el lector de pantalla. */
  label: string;
  fill?: boolean;
}) {
  const styles = useStyles();
  return (
    <View style={fill ? styles.segments : styles.choices} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="radio"
            // Un radio se anuncia con `checked` (TalkBack y la web); `selected` solo no decía cuál estaba elegido.
            accessibilityState={{ checked: on, selected: on }}
            hitSlop={fill ? { top: 4, bottom: 4 } : undefined}
            onPress={() => onChange(o.value)}
            style={({ pressed }) => (fill ? [styles.segment, on && styles.segmentOn, pressed && !on && styles.pressed] : [styles.choice, on && styles.choiceOn, pressed && styles.pressed])}
          >
            <Text style={fill ? styles.segmentText : [styles.choiceText, on && styles.choiceTextOn]} numberOfLines={1} adjustsFontSizeToFit={fill} minimumFontScale={0.75} {...(fill && { maxFontSizeMultiplier: 1.15 })}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Una casilla para aceptar algo: todo el renglón se toca, y el texto puede llevar un enlace adentro. */
export function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      style={({ pressed }) => [styles.check, pressed && styles.pressed]}
    >
      <View style={[styles.checkBox, checked && styles.checkBoxOn]}>{checked && <Icon name="check" color={color.accentText} size={16} width={3} />}</View>
      <View style={styles.checkText}>{children}</View>
    </Pressable>
  );
}

/** Con la letra del teléfono en grande: lo que iba lado a lado o en una línea pasa abajo, para que nada se corte. */
export const useLargeText = () => useWindowDimensions().fontScale > 1.15;

/** Una fila de lista: lo que es a la izquierda, cómo está a la derecha. Con onPress lleva flecha; sin él, solo muestra. */
export function LinkRow({ label, value, onPress, onLongPress, danger }: { label: string; value: string; onPress?: () => void; onLongPress?: () => void; danger?: boolean }) {
  const styles = useStyles();
  const large = useLargeText();
  const { color } = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      disabled={!onPress}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.linkRow, pressed && styles.rowPressed]}
    >
      {large ? (
        <View style={styles.linkStack}>
          <Text style={[styles.linkLabel, danger && { color: color.danger }]}>{label}</Text>
          {value ? <Text style={styles.linkBelow}>{value}</Text> : null}
        </View>
      ) : (
        <>
          <Text style={[styles.linkLabel, danger && { color: color.danger }]}>{label}</Text>
          <Text style={styles.linkValue} numberOfLines={3}>
            {value}
          </Text>
        </>
      )}
      {onPress && !danger && <Icon name="right" color={color.faint} size={17} width={2.4} />}
    </Pressable>
  );
}

/** Una fila que abre sus opciones en una hoja, como en Ajustes. */
export function SelectRow<T extends string | number>({
  label,
  options,
  value,
  onChange,
  help,
  empty = 'Sin decir',
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (v: T) => void;
  /** Lo que significa la opción elegida, o la lista. */
  help?: string;
  empty?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <LinkRow label={label} value={options.find((o) => o.value === value)?.label ?? empty} onPress={() => setOpen(true)} />
      <BottomSheet visible={open} title={label} onClose={() => setOpen(false)}>
        <SelectList
          options={options}
          value={value}
          onChange={(v) => {
            onChange(v);
            setOpen(false);
          }}
        />
        {help ? <Muted style={{ paddingHorizontal: space.sm }}>{help}</Muted> : null}
      </BottomSheet>
    </>
  );
}

/** Las opciones como lista, con una palomita en la elegida. */
export function SelectList<T extends string | number>({
  options,
  value,
  onChange,
}: {
  /** `help`, si la hay, va debajo de cada opción: qué significa elegirla. */
  options: { value: T; label: string; help?: string }[];
  value: T | null;
  onChange: (v: T) => void;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <Group>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, selected: on }}
            onPress={() => onChange(o.value)}
            style={({ pressed }) => [styles.linkRow, pressed && styles.rowPressed]}
          >
            <View style={styles.grow}>
              <Text style={styles.linkLabel}>{o.label}</Text>
              {o.help ? <Text style={styles.optionHelp}>{o.help}</Text> : null}
            </View>
            {on && <Icon name="check" color={color.accent} size={20} width={2.4} />}
          </Pressable>
        );
      })}
    </Group>
  );
}

/** Una hoja que sube desde abajo. Se cierra tocando fuera. */
/** Qué tanto tapa el teclado ahora (0 si no está). En un Modal de Android la ventana no se encoge sola. */
function useKeyboardHeight(): number {
  const [h, setH] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setH(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setH(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return h;
}

export function BottomSheet({ visible, title, onClose, children }: { visible: boolean; title?: string; onClose: () => void; children: ReactNode }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  // Con un campo de texto, la hoja sube encima del teclado (antes quedaba tapada: «Tu nombre» en Tú).
  const keyboard = useKeyboardHeight();
  const up = useSharedValue(0);
  useEffect(() => {
    up.value = visible ? withSpring(1, { ...SPRING, reduceMotion: ReduceMotion.System }) : 0;
  }, [visible, up]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * height * 0.82 }] }));
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" style={styles.sheetBack} onPress={onClose} />
      <Animated.View
        style={[
          styles.sheet,
          { bottom: keyboard, maxHeight: (height - keyboard) * 0.82, paddingBottom: keyboard ? space.md : Math.max(insets.bottom, space.lg) + space.sm },
          slide,
        ]}
      >
        <View style={styles.grabber} />
        {title ? (
          <Text accessibilityRole="header" style={styles.sheetTitle}>
            {title}
          </Text>
        ) : null}
        <ScrollView bounces={false} contentContainerStyle={styles.sheetContent} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

/**
 * Pregunta antes de algo que no se deshace: «No» o la acción. En la web, Alert de React Native no hace nada,
 * así que ahí se usa la pregunta del navegador.
 */
export function ask(title: string, message: string, yes: string, onYes: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onYes();
    return;
  }
  Alert.alert(title, message, [
    { text: 'No', style: 'cancel' },
    { text: yes, style: 'destructive', onPress: onYes },
  ]);
}

/** Pregunta antes de borrar una sesión (`voice`: la contaste con la voz). No se deshace: por eso siempre se pregunta. */
export function askDelete(onYes: () => void, voice = false) {
  ask('¿Borrar esta sesión?', `Deja de contar en tu historial y en lo que Rolar te recomienda.${voice ? ' También se borra su audio.' : ''} No se puede deshacer.`, 'Borrar', onYes);
}

/** Texto de un número para un campo; vacío si no hay número. */
export const numText = (n: number | undefined) => (n === undefined ? '' : String(n));

/** Lo escrito en un campo numérico: acepta coma decimal; vacío o inválido es `undefined`. */
export function parseNum(text: string, { int = false } = {}): number | undefined {
  const t = text.replace(',', '.').trim();
  if (!t) return undefined;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0) return undefined;
  return int ? Math.round(n) : n;
}

const useStyles = makeStyles(({ color, scheme }) => ({
  button: { minHeight: 52, borderRadius: radius.pill, paddingHorizontal: space.xl, paddingVertical: space.xs, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs + 2 },
  buttonText: { ...type.headline, flexShrink: 1, textAlign: 'center' },
  primary: { backgroundColor: color.accentSolid },
  secondary: { backgroundColor: color.button, borderWidth: 1, borderColor: color.buttonLine },
  cartelPrimary: { backgroundColor: cartelColors.paper },
  cartelOther: { backgroundColor: cartelColors.pill, borderWidth: 0 },
  ghost: {},
  danger: {},
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.65 },
  round: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.floating,
    borderWidth: hairline,
    borderColor: color.floatingLine,
    shadowColor: color.shadow,
    shadowOpacity: scheme === 'light' ? 0.12 : 0.5,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  card: { backgroundColor: color.card, borderRadius: radius.xl, padding: space.lg + 2, gap: space.sm },
  group: { backgroundColor: color.cell, borderRadius: radius.xl, overflow: 'hidden' },
  groupLine: { height: hairline, backgroundColor: color.line },
  groupTitle: { ...type.headline, color: color.text, paddingHorizontal: space.lg + 2, paddingBottom: space.sm },
  groupNote: { ...type.small, color: color.muted, paddingHorizontal: space.lg + 2, paddingTop: space.sm },
  groupBox: { paddingHorizontal: space.lg + 2, paddingVertical: space.md + 2, gap: space.sm },
  rule: { height: hairline, backgroundColor: color.line },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  optionHelp: { ...type.sub, color: color.muted, paddingTop: 2 },
  choice: { minHeight: 44, minWidth: 44, paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: color.fill, alignItems: 'center', justifyContent: 'center' },
  oneRow: { flexWrap: 'nowrap', gap: 5 },
  choiceFill: { flex: 1, minWidth: 0, paddingHorizontal: 0 },
  choiceOn: { backgroundColor: color.accentSoft },
  check: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, minHeight: 44, paddingVertical: space.xs, borderRadius: radius.sm },
  checkBox: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: color.muted, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  checkBoxOn: { backgroundColor: color.accentSolid, borderColor: color.accentSolid },
  checkText: { flex: 1 },
  choiceText: { ...type.sub, fontFamily: font.medium, color: color.text },
  choiceTextOn: { fontFamily: font.bold, color: color.accent },
  segments: { flexDirection: 'row', backgroundColor: color.fill, borderRadius: radius.pill, padding: 4 },
  segment: { flex: 1, minHeight: 40, borderRadius: radius.pill, paddingHorizontal: 0, alignItems: 'center', justifyContent: 'center' },
  segmentOn: { backgroundColor: color.thumb, shadowColor: color.shadow, shadowOpacity: 0.12, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  segmentText: { ...type.label, color: color.text },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 52, paddingVertical: space.sm, paddingLeft: space.lg + 2, paddingRight: space.lg },
  rowPressed: { backgroundColor: color.fillPressed },
  linkLabel: { ...type.body, color: color.text, flexShrink: 1 },
  linkStack: { flex: 1, gap: 2 },
  linkBelow: { ...type.sub, color: color.muted },
  linkValue: { ...type.body, color: color.muted, flex: 1, textAlign: 'right' },
  grow: { flex: 1 },
  title: { ...type.large, color: color.text },
  section: { ...type.headline, color: color.text },
  body: { ...type.body, color: color.text },
  muted: { ...type.sub, color: color.muted },
  // Sin lineHeight: en Android descuadra el texto dentro del campo.
  field: {
    fontFamily: type.body.fontFamily,
    fontSize: type.body.fontSize,
    backgroundColor: color.fill,
    color: color.text,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    minHeight: 50,
  },
  sheetBack: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: color.scrim },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: color.sheet,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  grabber: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: color.faint, marginBottom: space.md },
  sheetTitle: { ...type.heading, color: color.text, paddingHorizontal: space.sm, paddingBottom: space.md },
  sheetContent: { gap: space.md },
}));
