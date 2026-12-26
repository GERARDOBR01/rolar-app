// Tus rutinas (decisión 0018): las de tu plan en su orden, las que solo guardaste, y cómo agregar: desde cero, pegando la
// de tu entrenador o desde el libro. Tocar una la abre para editarla; subir y bajar cambian el orden de tu plan.
import { exerciseList, nextInPlan, type Template } from '@rolar/core';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { PlanNotes } from '@/components/PlanNotes';
import { Group, LinkRow, Muted, useLargeText } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useTemplates } from '@/lib/templates';
import { hairline, makeStyles, space, type, useTheme } from '@/theme';

const SOURCE: Record<NonNullable<Template['source']>, string> = { mine: 'Tuya', book: 'Del libro', coach: 'De tu entrenador' };

export default function Rutinas() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const routines = useTemplates();
  const userId = useSession().session!.user.id;
  const { reload } = routines;
  // Al volver del editor, lo que se guardó ahí.
  useFocusEffect(useCallback(() => reload(), [reload]));

  const plan = routines.templates.filter((t) => t.in_plan);
  const saved = routines.templates.filter((t) => !t.in_plan);
  const next = nextInPlan(routines.templates);
  const open = (id: string) => router.push({ pathname: '/rutinas/[id]', params: { id } });

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}>
      {routines.templates.length === 0 && (
        <Muted style={styles.intro}>
          Arma tus rutinas, pega las de tu entrenador o toma un programa del libro. Las que pongas en tu plan te las propone Hoy, una
          tras otra; si algo te duele, cambia solo lo que lo carga.
        </Muted>
      )}

      {plan.length > 0 && (
        <Group title="Tu plan" note="Hoy te las propone en este orden, una tras otra. Si algo te duele, cambia solo lo que lo carga.">
          {plan.map((t, k) => (
            <Row
              key={t.id}
              t={t}
              tag={t.id === next?.id ? 'Sigue' : null}
              onOpen={() => open(t.id)}
              onUp={k > 0 ? () => routines.move(t.id, -1) : null}
              onDown={k < plan.length - 1 ? () => routines.move(t.id, 1) : null}
            />
          ))}
        </Group>
      )}

      {plan.length > 0 && <PlanNotes userId={userId} templates={routines.templates} onPut={routines.put} />}

      {saved.length > 0 && (
        <Group title="Guardadas" note="No salen solas en Hoy: las empiezas tú, o las pones en tu plan.">
          {saved.map((t) => (
            <Row key={t.id} t={t} tag={null} onOpen={() => open(t.id)} onUp={null} onDown={null} />
          ))}
        </Group>
      )}

      <Group title="Agregar">
        <LinkRow label="Nueva rutina" value="Desde cero" onPress={() => open('nueva')} />
        <LinkRow label="Pegar una rutina" value="De Notion o tu entrenador" onPress={() => router.push('/rutinas/pegar')} />
        <LinkRow label="Un programa del libro" value="18 programas" onPress={() => router.push('/rutinas/libro')} />
      </Group>
    </ScrollView>
  );
}

function Row({ t, tag, onOpen, onUp, onDown }: { t: Template; tag: string | null; onOpen: () => void; onUp: (() => void) | null; onDown: (() => void) | null }) {
  const styles = useStyles();
  const large = useLargeText();
  const { color } = useTheme();
  const detail = [SOURCE[t.source ?? 'mine'], `${t.exercises.length} ${t.exercises.length === 1 ? 'ejercicio' : 'ejercicios'}`].join(' · ');
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityHint="Abre la rutina para editarla" onPress={onOpen} style={({ pressed }) => [styles.main, pressed && styles.pressed]}>
        <View style={styles.titleRow}>
          <Text style={styles.name} numberOfLines={large ? 3 : 1}>
            {t.name}
          </Text>
          {tag && <Text style={styles.tag}>{tag}</Text>}
        </View>
        <Text style={styles.detail} numberOfLines={large ? 3 : 1}>
          {detail}
        </Text>
        <Text style={styles.detail} numberOfLines={large ? 3 : 1}>
          {exerciseList(t.exercises.map((e) => e.exercise_id), 3)}
        </Text>
      </Pressable>
      {(onUp || onDown) && (
        <View style={styles.arrows}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Subir ${t.name}`} disabled={!onUp} onPress={onUp ?? undefined} hitSlop={4} style={styles.arrow}>
            <Icon name="up" color={onUp ? color.accent : color.faint} size={20} width={2.4} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Bajar ${t.name}`} disabled={!onDown} onPress={onDown ?? undefined} hitSlop={4} style={styles.arrow}>
            <Icon name="down" color={onDown ? color.accent : color.faint} size={20} width={2.4} />
          </Pressable>
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.grouped },
  content: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.xl },
  intro: { paddingHorizontal: space.xs },
  row: { flexDirection: 'row', alignItems: 'center' },
  main: { flex: 1, paddingVertical: space.md, paddingLeft: space.lg + 2, paddingRight: space.sm, gap: 2 },
  pressed: { backgroundColor: color.fillPressed },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  name: { ...type.headline, color: color.text, flexShrink: 1 },
  tag: { ...type.caption, color: color.accent, borderWidth: hairline * 2, borderColor: color.accent, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1 },
  detail: { ...type.sub, color: color.muted },
  arrows: { flexDirection: 'row', paddingRight: space.sm },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
}));
