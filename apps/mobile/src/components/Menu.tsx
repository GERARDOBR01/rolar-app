// Un menú junto a lo que tocaste, como en iOS: lo demás se apaga y las opciones salen pegadas.
// Si lo tocado está abajo, el menú sale arriba.
import { useEffect, type ReactNode } from 'react';
import { Modal, Pressable, Text, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { hairline, makeStyles, space, SPRING, type, useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';

export interface MenuItem {
  label: string;
  help?: string;
  icon?: IconName;
  danger?: boolean;
  /** No se puede ahora. Se queda en su lugar, apagada, para que las demás no se muevan bajo el dedo. */
  disabled?: boolean;
  onPress: () => void;
}

/** Dónde está lo que se tocó, en la ventana. */
export interface Anchor {
  x: number;
  y: number;
  width: number;
  height: number;
}

const WIDTH = 300;
const GAP = 10;

export function Menu({
  visible,
  anchor,
  items,
  note,
  top,
  preview,
  align = 'center',
  onClose,
}: {
  visible: boolean;
  anchor: Anchor | null;
  items: MenuItem[];
  /** Una línea arriba de las opciones. */
  note?: string;
  /** Algo que ver antes de las opciones, de cerca de 110 de alto. */
  top?: ReactNode;
  /** Lo tocado, levantado sobre lo apagado. */
  preview?: ReactNode;
  align?: 'center' | 'right';
  onClose: () => void;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  const win = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const grow = useSharedValue(0);
  const open = visible && anchor !== null;
  useEffect(() => {
    grow.value = open ? withSpring(1, { ...SPRING, reduceMotion: ReduceMotion.System }) : 0;
  }, [open, grow]);
  const panel = useAnimatedStyle(() => ({ opacity: Math.min(1, grow.value * 1.6), transform: [{ scale: 0.86 + 0.14 * grow.value }] }));
  const lifted = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.025 * grow.value }] }));

  // Alto aproximado, para decidir si cabe abajo.
  const tall = ((note ? 56 : 0) + (top ? 110 : 0) + items.reduce((n, i) => n + (i.help ? 74 : 50), 0)) * Math.max(1, win.fontScale) + 14;
  const below = anchor ? win.height - insets.bottom - (anchor.y + anchor.height) - GAP : 0;
  const up = !!anchor && below < tall && anchor.y - insets.top > below;
  const left = !anchor ? 0 : align === 'right' ? Math.max(space.lg, anchor.x + anchor.width - WIDTH) : Math.max(space.lg, (win.width - WIDTH) / 2);
  const above = anchor ? anchor.y - insets.top - GAP : 0;
  // Si no cabe ni abajo ni arriba (pantalla chica, fila a la mitad), se acomoda dentro de la pantalla aunque tape la fila.
  const squeezed = !!anchor && below < tall && above < tall;
  const place = !anchor
    ? null
    : squeezed
      ? { bottom: insets.bottom + GAP }
      : up
        ? { bottom: win.height - anchor.y + GAP }
        : { top: anchor.y + anchor.height + GAP };

  // Lo más que puede medir sin salirse; si no alcanza (letra grande), las opciones se deslizan.
  const room = squeezed ? win.height - insets.top - insets.bottom - 2 * GAP : up ? above : below;

  return (
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" style={styles.back} onPress={onClose} />
      {anchor && preview ? (
        <Animated.View pointerEvents="none" style={[styles.preview, { left: anchor.x, top: anchor.y, width: anchor.width, minHeight: anchor.height }, lifted]}>
          {preview}
        </Animated.View>
      ) : null}
      {anchor ? (
        <Animated.View style={[styles.panel, { left, transformOrigin: up ? 'bottom' : 'top' }, place, panel]}>
          <ScrollView style={[styles.list, { maxHeight: room - 14 }]} bounces={false}>
          {top ? <View style={styles.top}>{top}</View> : null}
          {note ? <Text style={styles.note}>{note}</Text> : null}
          {items.map((i) => {
            const ink = i.disabled ? color.faint : i.danger ? color.danger : color.text;
            return (
              <Pressable key={i.label} accessibilityRole="button" disabled={!!i.disabled} accessibilityState={{ disabled: !!i.disabled }} onPress={i.onPress} style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
                {i.icon && <Icon name={i.icon} color={ink} size={23} width={1.9} />}
                <View style={styles.text}>
                  <Text style={[styles.label, { color: ink }]}>{i.label}</Text>
                  {i.help ? <Text style={styles.help}>{i.help}</Text> : null}
                </View>
              </Pressable>
            );
          })}
          </ScrollView>
        </Animated.View>
      ) : null}
    </Modal>
  );
}

const useStyles = makeStyles(({ color, scheme }) => ({
  back: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: color.scrim },
  preview: { position: 'absolute', borderRadius: 24, backgroundColor: color.cell, overflow: 'hidden' },
  panel: {
    position: 'absolute',
    width: WIDTH,
    paddingVertical: 7,
    borderRadius: 30,
    backgroundColor: color.floating,
    borderWidth: hairline,
    borderColor: color.floatingLine,
    shadowColor: color.shadow,
    shadowOpacity: scheme === 'light' ? 0.22 : 0.6,
    shadowRadius: 34,
    shadowOffset: { width: 0, height: 16 },
    elevation: 16,
  },
  list: { borderRadius: 24 },
  top: { paddingTop: space.md, paddingBottom: space.sm, paddingHorizontal: space.lg },
  note: { ...type.small, color: color.muted, paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.xs },
  row: { minHeight: 50, paddingHorizontal: space.xl, paddingVertical: space.sm, flexDirection: 'row', alignItems: 'center', gap: space.md + 2 },
  rowPressed: { backgroundColor: color.fill },
  text: { flex: 1 },
  label: { ...type.body, lineHeight: 22 },
  help: { ...type.small, color: color.muted },
}));
