// «Hecho»: lo que se celebra al guardar un entreno o una clase de jiu jitsu (decisión 0022). El número de tu entreno (o
// de tu clase), tus récords de hoy, las insignias que ganaste, tu racha de semanas y, en el tapete, lo de la próxima. Todo sale de tu historial (momentFor en core): la sesión recién
// guardada todavía está en el buzón, y withPending la pone encima de lo último que se leyó de la nube.
// Como habla Rolar: sin admiración ni emojis. Con «reducir movimiento», el disco aparece sin moverse.
import { activityTitle, capitalize, exerciseName, localDate, momentFor, parseBjjNote, sessionFocus, WEEK_DAYS } from '@rolar/core';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Persona } from '@/components/Persona';
import { Button, Group, Muted, Title } from '@/components/ui';
import { readCache } from '@/lib/cache';
import { dayKey, historyKey } from '@/lib/draft';
import { activitiesOf, historyWithPending, withPending, type DayData, type HistoryData } from '@/lib/history';
import { useOutbox } from '@/lib/outbox';
import { readPrefs } from '@/lib/prefs';
import { useSession } from '@/lib/session';
import { makeStyles, space, SPRING, toneOf, type, useTheme } from '@/theme';

const kg = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10));

export default function Hecho() {
  const styles = useStyles();
  const { scheme } = useTheme();
  const { at } = useLocalSearchParams<{ at?: string }>();
  const userId = useSession().session?.user.id;
  const outbox = useOutbox();
  const today = localDate(new Date());

  const moment = useMemo(() => {
    if (!userId || !at) return null;
    // Lo más completo que haya en el teléfono: el historial de Diario (un año) o, si nunca lo abriste, el de Hoy.
    const hist = readCache<HistoryData>(historyKey(userId))?.value;
    const day = readCache<DayData>(dayKey(userId))?.value;
    const data: HistoryData | null = hist ?? (day ? { gym: day.gym, bjj: day.bjj, pains: day.pains } : null);
    if (!data) return null;
    let all = activitiesOf(historyWithPending(data, outbox.entries));
    let session = all.find((a) => a.at === at);
    // Si ya subió, el buzón la soltó y pasó a la copia de Hoy (settleDelivered), no a la de Diario: se toma de ahí. Sin
    // esto, con buena señal salía «Guardado.» en vez del momento (lo encontró el recorrido del emulador, 28-nov).
    if (!session && hist && day) {
      session = activitiesOf(withPending(day, outbox.entries)).find((a) => a.at === at);
      if (session) all = [...all, session];
    }
    if (!session) return null;
    // Con solo lo de Hoy (las últimas 40 de gym, 30 de jiu jitsu) no se sabe tu número si llevas más: mejor no decirlo.
    const counted = !!hist || (session.type === 'gym' ? data.gym.length < 40 : data.bjj.length < 30);
    return { session, counted, ...momentFor(all.filter((a) => a !== session), session, today, data.pains) };
  }, [userId, at, outbox.entries, today]);

  // El disco entra con un resorte corto y un golpe en la mano: se siente sin mirar.
  const scale = useSharedValue(0.6);
  useEffect(() => {
    scale.value = withSpring(1, { ...SPRING, reduceMotion: ReduceMotion.System });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [scale]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const done = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const tone = toneOf(1, scheme);

  if (!moment) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.body}>
          <Title>Guardado.</Title>
          <Button label="Listo" onPress={done} />
        </View>
      </SafeAreaView>
    );
  }

  const { session, counted, number, records, badges, streak } = moment;
  const mat = session.type === 'bjj';
  const { next, intent } = parseBjjNote(mat ? session.note : null);
  const streakLine = streak.thisWeek
    ? streak.weeks === 1
      ? 'Esta semana ya cuenta para tu racha.'
      : `${streak.weeks} semanas seguidas.`
    : `Esta semana llevas ${streak.daysThisWeek} de ${WEEK_DAYS} días para que cuente.`;

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.body}>
        <Animated.View style={[styles.hero, pop]}>
          {session.type === 'gym' ? (
            <Persona pose={sessionFocus(session.exercises) ?? 'push'} tone={tone} width={300} />
          ) : (
            <Persona pose="bjj" tone={tone} width={300} belt={readPrefs(userId).belt} />
          )}
        </Animated.View>
        {counted ? (
          <Text style={[styles.eyebrow, { color: tone.text }]}>
            {mat ? 'CLASE' : 'ENTRENO'} {number}
          </Text>
        ) : null}
        <Title style={styles.center}>{counted && number === 1 ? (mat ? 'Tu primera clase.' : 'Tu primer entreno.') : 'Hecho.'}</Title>
        <Muted style={styles.center}>{activityTitle(session)}</Muted>
        {intent?.worked && <Muted style={styles.center}>Trabajaste tu intención: {intent.text}.</Muted>}

        {next ? (
          <Group title="Para la próxima">
            <View style={styles.row}>
              <Text style={styles.rowTitle}>{capitalize(next)}.</Text>
              <Text style={styles.rowMeta}>Te lo recuerdo antes de tu siguiente clase.</Text>
            </View>
          </Group>
        ) : null}

        {records.length > 0 && (
          <Group title={records.length === 1 ? 'Récord' : 'Récords'}>
            {records.map((r) => (
              <View key={r.exercise_id} style={styles.row}>
                <Text style={styles.rowTitle}>
                  {kg(r.kg)} kg en {exerciseName(r.exercise_id).toLowerCase()}
                </Text>
                <Text style={styles.rowMeta}>Antes: {kg(r.previous)} kg</Text>
              </View>
            ))}
          </Group>
        )}

        {counted && badges.length > 0 && (
          <Group title={badges.length === 1 ? 'Insignia nueva' : 'Insignias nuevas'}>
            {badges.map((b) => (
              <View key={b.id} style={styles.row}>
                <Text style={styles.rowTitle}>{b.title}</Text>
                <Text style={styles.rowMeta}>{b.how}</Text>
              </View>
            ))}
          </Group>
        )}

        <Muted style={styles.center}>{streakLine}</Muted>
        <Button label="Listo" tone={tone} onPress={done} />
        <Button
          variant="ghost"
          label="Estirar un rato"
          onPress={() => router.replace({ pathname: '/guia/[tema]', params: { tema: 'estirar', dia: session.type === 'bjj' ? 'bjj' : (sessionFocus(session.exercises) ?? 'push') } })}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.bg },
  body: { flexGrow: 1, paddingHorizontal: space.xl, paddingTop: space.xxl, paddingBottom: space.xl, gap: space.lg, justifyContent: 'center' },
  hero: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  eyebrow: { ...type.caption, letterSpacing: 1.6, textAlign: 'center', marginBottom: -space.sm },
  center: { textAlign: 'center' },
  row: { paddingVertical: space.md, paddingHorizontal: space.lg, gap: 2 },
  rowTitle: { ...type.body, color: color.text },
  rowMeta: { ...type.sub, color: color.muted },
}));
