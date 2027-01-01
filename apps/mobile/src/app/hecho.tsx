// «Hecho»: lo que se celebra al guardar un entreno o una clase de jiu jitsu (decisión 0022). El número de tu entreno (o
// de tu clase), tus récords de hoy, las insignias que ganaste, tu racha de semanas y, en el tapete, lo de la próxima. Todo sale de tu historial (momentFor en core): la sesión recién
// guardada todavía está en el buzón, y withPending la pone encima de lo último que se leyó de la nube.
// Como habla Rolar: sin admiración ni emojis. Con «reducir movimiento», el disco aparece sin moverse.
import { activityTitle, capitalize, changesText, exerciseName, FULL_LIST, isRolarSheet, keepAsNew, keepChanges, keepLabel, localDate, momentFor, parseBjjNote, sessionFocus, sheetChanges, undoKeep, WEEK_DAYS, type Template } from '@rolar/core';
import { randomUUID } from 'expo-crypto';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Cartel } from '@/components/Cartel';
import { Persona } from '@/components/Persona';
import { Button, Group, Muted, Title } from '@/components/ui';
import { readCache } from '@/lib/cache';
import { dayKey, historyKey } from '@/lib/draft';
import { activitiesOf, historyWithPending, withPending, type DayData, type HistoryData } from '@/lib/history';
import { forgetSheet, lastSheet, rememberSheet } from '@/lib/keep';
import { useOutbox } from '@/lib/outbox';
import { readPrefs } from '@/lib/prefs';
import { useSession } from '@/lib/session';
import { useTemplates } from '@/lib/templates';
import { cartelColors, kindTone, makeStyles, posterSize, space, SPRING, type, useTheme } from '@/theme';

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
  // El mismo color de su sello: el gym, ladrillo; el jiu jitsu, verde.
  const tone = kindTone(moment?.session.type === 'gym' ? 'gym' : 'bjj', scheme);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  if (!moment) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.body}>
          <Title>Guardado.</Title>
          <Button label="Listo" onPress={done} />
          {userId && at ? <KeepLine userId={userId} at={at} /> : null}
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

  const headline = counted && number === 1 ? (mat ? 'Tu primera clase.' : 'Tu primer entreno.') : 'Hecho.';
  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.moment, { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.xl }]}>
        <Animated.View style={[styles.hero, pop]}>
          {session.type === 'gym' ? (
            <Persona pose={sessionFocus(session.exercises) ?? 'push'} tone={tone} moving width={Math.min(width - space.xl * 2, 360)} />
          ) : (
            <Persona pose="bjj" tone={tone} moving width={Math.min(width - space.xl * 2, 360)} belt={readPrefs(userId).belt} />
          )}
        </Animated.View>
        <Cartel tone={tone}>
          {counted ? (
            <Text style={styles.eyebrow}>
              {mat ? 'Clase' : 'Entreno'} {number}
            </Text>
          ) : null}
          <Text accessibilityRole="header" maxFontSizeMultiplier={1} style={[styles.poster, posterSize(headline, width - space.xl * 2)]}>
            {headline}
          </Text>
          <Text style={styles.what}>{activityTitle(session)}</Text>
          {intent?.worked && <Text style={styles.what}>Trabajaste tu intención: {intent.text}.</Text>}
        </Cartel>

        <View style={styles.rest}>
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
        {userId && at && session.type === 'gym' ? <KeepLine userId={userId} at={at} /> : null}
        <Button
          variant="ghost"
          label="Estirar un rato"
          onPress={() => router.replace({ pathname: '/guia/[tema]', params: { tema: 'estirar', dia: session.type === 'bjj' ? 'bjj' : (sessionFocus(session.exercises) ?? 'push') } })}
        />
        </View>
      </ScrollView>
    </View>
  );
}

/** Lo que le cambiaste a la hoja, para dejarlo en tu rutina con un toque (decisión 0088). Ignorarlo no toca nada. */
function KeepLine({ userId, at }: { userId: string; at: string }) {
  const styles = useStyles();
  const { templates, change } = useTemplates();
  const [kept] = useState(() => lastSheet(userId, at));
  const [said, setSaid] = useState<string | null>(null);
  const [done, setDone] = useState<{ was: Template; now: Template } | null>(null);
  if (said) return <Muted style={styles.center}>{said}</Muted>;
  if (!kept) return null;
  const { draft, full } = kept;
  const now = () => new Date().toISOString();

  if (isRolarSheet(draft)) {
    const save = () => {
      const opts = { id: randomUUID(), savedAt: now() };
      const r = keepAsNew(templates, draft, full, opts);
      if (!r) return;
      if (r.full) return setSaid(FULL_LIST);
      if (!r.had) change((list) => keepAsNew(list, draft, full, opts)?.list ?? list);
      forgetSheet(userId);
      setSaid(r.had ? `Ya la tienes como «${r.saved.name}».` : `Guardada como «${r.saved.name}», fuera de tu plan. La encuentras en Tus rutinas.`);
    };
    return <Button variant="ghost" label="Guardar como rutina tuya" onPress={save} />;
  }

  if (done) {
    const undo = () => {
      change((list) => undoKeep(list, done.was, done.now));
      rememberSheet(userId, draft, full);
      setDone(null);
    };
    return (
      <View>
        <Muted style={styles.center}>{`Así queda «${done.now.name}».`}</Muted>
        <Button variant="ghost" label="Deshacer" onPress={undo} />
      </View>
    );
  }

  const routine = templates.find((t) => t.id === draft.template);
  const changes = sheetChanges(draft, routine, full)?.changes ?? [];
  if (!routine || !changes.length) return null;
  const keep = () => {
    const at = now();
    const next = keepChanges(templates, draft, full, at).find((t) => t.id === routine.id)!;
    change((list) => keepChanges(list, draft, full, at));
    forgetSheet(userId);
    setDone({ was: routine, now: next });
  };
  return (
    <View>
      <Muted style={styles.center}>{changesText(changes)}</Muted>
      <Button variant="ghost" label={keepLabel(changes, routine.name)} onPress={keep} />
    </View>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.bg },
  body: { flexGrow: 1, paddingHorizontal: space.xl, paddingTop: space.xxl, paddingBottom: space.xl, gap: space.lg, justifyContent: 'center' },
  moment: { flexGrow: 1, gap: space.lg },
  rest: { paddingHorizontal: space.xl, gap: space.lg },
  hero: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  eyebrow: { ...type.kicker, color: cartelColors.soft },
  poster: { ...type.poster, color: cartelColors.paper, marginTop: 2 },
  what: { ...type.callout, color: cartelColors.soft, marginTop: 3 },
  center: { textAlign: 'center' },
  row: { paddingVertical: space.md, paddingHorizontal: space.lg, gap: 2 },
  rowTitle: { ...type.body, color: color.text },
  rowMeta: { ...type.sub, color: color.muted },
}));
