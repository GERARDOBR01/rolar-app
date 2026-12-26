// Una técnica de BJJ en el estilo Cartel afinado (bocetos «Técnica BJJ»): de dónde sale y a dónde llega, tu monito de
// kimono en la viñeta fija y tres pasos. «Ver en el mapa» abre el mapa en la posición de salida; «La practiqué» la anota.
import { BELT_NAME, levelInfo, TECH_LEVELS, techniqueById, techniquePath, techniquesFor, withLevel } from '@rolar/core';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Choice, Muted, useLargeText } from '@/components/ui';
import { Vignette } from '@/components/Vignette';
import { usePrefs } from '@/lib/prefs';
import { makeStyles, radius, space, type } from '@/theme';

export default function Tecnica() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const large = useLargeText();
  const [prefs, change] = usePrefs();
  const t = techniqueById(id);
  if (!t) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: 'Técnica' }} />
        <Muted style={styles.missing}>Esta técnica ya no está.</Muted>
      </View>
    );
  }
  const open = techniquesFor(prefs.belt);
  const at = open.findIndex((o) => o.id === t.id);
  const level = levelInfo(prefs.techLevels[t.id]);
  const belt = BELT_NAME[prefs.belt].toLowerCase();

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: t.name }} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}>
        <View style={styles.head}>
          <Text style={styles.kicker}>{techniquePath(t)}</Text>
          {at >= 0 && <Text style={styles.count}>{`${belt} · ${at + 1} de ${open.length}`}</Text>}
        </View>
        <Text accessibilityRole="header" style={styles.title}>
          {t.name}
        </Text>

        <Vignette pose="bjj" belt={prefs.belt} height={250} />

        <View style={styles.steps}>
          {t.steps.map((s, k) => (
            <View key={s} style={[styles.step, k > 0 && styles.stepLine]}>
              <Text maxFontSizeMultiplier={1} style={styles.stepNumber}>{k + 1}</Text>
              <Text style={styles.stepText}>{s}</Text>
            </View>
          ))}
        </View>
        <Muted>Practícala suave, con tu profe y un compañero.</Muted>

        <View style={styles.level}>
          <Text accessibilityRole="header" style={styles.levelTitle}>
            ¿Qué tan tuya es?
          </Text>
          <Choice
            label="Qué tan tuya es"
            options={TECH_LEVELS.map((l) => ({ value: l.value, label: l.label }))}
            value={level?.value ?? null}
            onChange={(v) => change({ techLevels: withLevel(prefs.techLevels, t.id, v) })}
          />
          <Muted>{level?.means ?? 'Pule pocas. La que practiques sale entre las ideas para tu clase.'}</Muted>
        </View>

        <View style={[styles.actions, large && styles.stack]}>
          <Button variant="secondary" label="Ver en el mapa" onPress={() => router.dismissTo({ pathname: '/mapa', params: { pos: t.from, ver: String(Date.now()) } })} style={large ? styles.actionFull : styles.action} />
          <Button label="La practiqué" onPress={() => router.push({ pathname: '/jiu-jitsu', params: { modo: 'anotar' } })} style={large ? styles.actionFull : styles.action} />
        </View>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.grouped },
  content: { paddingHorizontal: space.xl, paddingTop: space.md, gap: space.md },
  missing: { padding: space.xl },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.sm },
  kicker: { ...type.kicker, fontSize: 11, color: color.mapMove, flexShrink: 1 },
  count: { ...type.caption, color: color.muted, flexShrink: 0 },
  title: { ...type.poster, fontSize: 40, lineHeight: 42, letterSpacing: -1.3, color: color.text },
  steps: { backgroundColor: color.card, borderRadius: radius.lg, paddingHorizontal: space.lg },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  stepLine: { borderTopWidth: 1, borderTopColor: color.line },
  stepNumber: { ...type.caption, width: 24, height: 24, borderRadius: 12, overflow: 'hidden', textAlign: 'center', lineHeight: 24, backgroundColor: color.text, color: color.bg },
  stepText: { ...type.headline, fontSize: 15, color: color.text, flex: 1 },
  level: { backgroundColor: color.card, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  levelTitle: { ...type.headline, color: color.text },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
  action: { flex: 1 },
  // Con letra grande, uno debajo del otro.
  stack: { flexDirection: 'column' },
  actionFull: { flex: 0 },
}));
