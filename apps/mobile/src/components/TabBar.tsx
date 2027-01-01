// La barra que flota: Hoy, Mapa, Diario y Tú, y «+» para anotar lo que no salió de la hoja. Si hay un entreno empezado, queda
// arriba de la barra con «Seguir», en cualquier pestaña (decisión 0015).
import { draftTitle, exerciseList, isUnderway, progressOf, type Draft } from '@rolar/core';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { createContext, useContext, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { usePrefs } from '@/lib/prefs';
import { useTemplates } from '@/lib/templates';
import { hairline, makeStyles, radius, space, SPRING, TAB_BAR, type, useTheme } from '@/theme';

import { Disc } from './Disc';
import { Icon, type IconName } from './Icon';
import { Menu, type Anchor } from './Menu';

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Hoy', icon: 'hoy' },
  mapa: { label: 'Mapa', icon: 'mapa' },
  diario: { label: 'Diario', icon: 'diario' },
  tu: { label: 'Tú', icon: 'tu' },
};
const PAD = 4;
/** El desvanecido mide siempre lo mismo y lo demás es fondo liso: en Android el Svg no se estira si la zona crece. */
const FADE = 40;

/** Si «Seguir» está arriba de la barra: entonces tapa más. */
export const LiveContext = createContext(false);

/** Cuánto dejar abajo en una pestaña para que su último renglón no quede tapado por la barra. */
export function useTabRoom() {
  const insets = useSafeAreaInsets();
  return TAB_BAR.room + insets.bottom + (useContext(LiveContext) ? TAB_BAR.live : 0);
}

export function TabBar({ state, emitter, navigateToTab, insets, draft }: BottomTabBarProps & { draft: Draft | null }) {
  const styles = useStyles();
  const { color, tone } = useTheme();
  const { templates } = useTemplates();
  const [width, setWidth] = useState(0);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const plus = useRef<ComponentRef<typeof View>>(null);
  const tab = width ? (width - PAD * 2) / state.routes.length : 0;
  const x = useSharedValue(state.index);
  useEffect(() => {
    x.value = withSpring(state.index, { ...SPRING, reduceMotion: ReduceMotion.System });
  }, [state.index, x]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * tab }] }));
  const bottom = Math.max(insets.bottom, TAB_BAR.gap);
  const behind = state.routes[state.index]?.name === 'index' ? color.bg : color.grouped;

  const go = (path: Parameters<typeof router.push>[0]) => () => {
    setAnchor(null);
    router.push(path);
  };

  return (
    <View style={styles.root} pointerEvents="box-none">
      {/* Lo que pasa por detrás se desvanece antes de llegar a la barra. */}
      <View style={[styles.fade, { height: bottom + TAB_BAR.height + (draft ? TAB_BAR.live : 0) + 24 }]} pointerEvents="none">
        <Svg width="100%" height={FADE} accessible={false}>
          <Defs>
            <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={behind} stopOpacity="0" />
              <Stop offset="1" stopColor={behind} stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height={FADE} fill="url(#fade)" />
        </Svg>
        <View style={[styles.solid, { backgroundColor: behind }]} />
      </View>

      {draft && <InProgress draft={draft} />}

      <View style={[styles.row, { paddingBottom: bottom }]}>
        <View style={styles.bar} accessibilityRole="tablist" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          {tab > 0 && <Animated.View style={[styles.pill, { width: tab }, pill]} />}
          {state.routes.map((route, i) => {
            const t = TABS[route.name];
            if (!t) return null;
            const on = i === state.index;
            const ink = on ? tone.text : color.text;
            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={t.label}
                onPress={() => {
                  const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                  if (!on && !e.defaultPrevented) navigateToTab(route.key);
                }}
                style={styles.tab}
              >
                <Icon name={t.icon} color={ink} size={25} />
                <Text maxFontSizeMultiplier={1.3} style={[styles.label, { color: ink }]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <View ref={plus} collapsable={false}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Anotar"
            onPress={() => plus.current?.measureInWindow((px, py, w, h) => setAnchor({ x: px, y: py, width: w, height: h }))}
            style={({ pressed }) => [styles.plus, pressed && styles.pressed]}
          >
            <Icon name="plus" color={color.text} size={26} width={2.2} />
          </Pressable>
        </View>
      </View>

      <Menu
        visible={anchor !== null}
        anchor={anchor}
        align="right"
        onClose={() => setAnchor(null)}
        items={[
          { label: 'Jiu jitsu', icon: 'mat', onPress: go({ pathname: '/jiu-jitsu', params: { modo: 'anotar' } }) },
          // Solo a quien ya tiene las suyas: desde aquí se empieza cualquiera (decisión 0087).
          ...(templates.length ? [{ label: 'Una rutina tuya', icon: 'list' as const, onPress: go('/rutinas') }] : []),
          { label: 'Escribir una sesión', icon: 'pencil', onPress: go({ pathname: '/entreno', params: { modo: 'manual' } }) },
          { label: 'Contarla con la voz', icon: 'mic', onPress: go('/grabar') },
        ]}
      />
    </View>
  );
}

/** Un entreno empezado y sin guardar: se sigue donde se quedó. */
function InProgress({ draft }: { draft: Draft }) {
  const styles = useStyles();
  const { tone } = useTheme();
  const p = progressOf(draft);
  const [{ mode }] = usePrefs();
  const what = draft.source === 'manual' ? 'Sesión escrita a mano' : isUnderway(draft) || mode !== 'sheet' ? 'Entreno en curso' : 'Tu hoja, con cambios';
  const title = draftTitle(draft) ?? (exerciseList(draft.log.exercises.map((e) => e.exercise_id)) || 'Sin ejercicios aún');
  return (
    <Pressable accessibilityRole="button" accessibilityHint="Seguir el entreno" onPress={() => router.push('/entreno')} style={({ pressed }) => [styles.live, pressed && styles.pressed]}>
      <Disc size={34} tone={tone} />
      <View style={styles.liveText}>
        <Text style={styles.liveTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.liveSub} numberOfLines={1}>
          {draft.source === 'guided' && p.done > 0 ? `${p.done} de ${p.total} series` : what}
        </Text>
      </View>
      <View style={[styles.liveGo, { backgroundColor: tone.solid }]}>
        <Text style={styles.liveGoText}>Seguir</Text>
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles(({ color, scheme }) => {
  const float = {
    backgroundColor: color.floating,
    borderWidth: hairline,
    borderColor: color.floatingLine,
    shadowColor: color.shadow,
    shadowOpacity: scheme === 'light' ? 0.12 : 0.5,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  };
  return {
    root: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.xl, gap: 10 },
    // Un View con las dos orillas: con width 100 %, Android descuenta el margen y deja una franja sin cubrir.
    fade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
    solid: { flex: 1 },
    row: { flexDirection: 'row', gap: 10 },
    bar: { ...float, flex: 1, height: TAB_BAR.height, borderRadius: TAB_BAR.height / 2, flexDirection: 'row', paddingHorizontal: PAD },
    pill: { position: 'absolute', left: PAD, top: PAD, bottom: PAD, borderRadius: TAB_BAR.height / 2, backgroundColor: color.floatingOn },
    tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
    label: { ...type.caption, fontSize: 11, lineHeight: 14 },
    plus: { ...float, width: TAB_BAR.height, height: TAB_BAR.height, borderRadius: TAB_BAR.height / 2, alignItems: 'center', justifyContent: 'center' },
    pressed: { opacity: 0.7 },
    live: { ...float, minHeight: 58, borderRadius: radius.pill, paddingLeft: 12, paddingRight: 8, flexDirection: 'row', alignItems: 'center', gap: 10 },
    liveText: { flex: 1 },
    liveTitle: { ...type.label, color: color.text },
    liveSub: { ...type.small, color: color.muted },
    liveGo: { height: 42, borderRadius: 21, paddingHorizontal: 18, justifyContent: 'center' },
    liveGoText: { ...type.label, color: color.accentText },
  };
});
