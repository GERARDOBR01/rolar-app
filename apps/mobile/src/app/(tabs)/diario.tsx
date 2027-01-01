// Diario: lo que hiciste y cómo vas, en tres vistas (decisión 0015; antes eran Historial y Progreso).
//   Sesiones    el mes en sellos y tus sesiones, gym y jiu jitsu. Tocar una la abre para verla o corregirla: las de voz en
//               Revisar, las guiadas o escritas en Entreno, el jiu jitsu en su pantalla.
//   Tu cuerpo   cómo estás: una barra por parte del cuerpo, de verde a rojo, siempre con su palabra y nunca con números (son
//               una estimación, decisiones 0010 y 0043), tu fuerza, el cuerpo y lo que te ha dolido: lo que se repite y cada dolor con cuánto duró (decisión 0018).
//   Ejercicios  tus semanas y la mejor marca de cada ejercicio, que se abre para ver su historia.
// Lo que aún espera en el buzón se ve igual, marcado como «por subir». Funciona sin señal.
import {
  dayMonth,
  activityTitle,
  badges as earnedBadges,
  BJJ_KIND_NAME,
  capitalize,
  exerciseHistory,
  exerciseList,
  exerciseName,
  gymBalance,
  fatigueAt,
  JOINT,
  localDate,
  markOf,
  monthStamps,
  monthTitle,
  PAIN_LEVEL_NAME,
  painHistory,
  painPatterns,
  painTriggers,
  patternLine,
  recordsOf,
  sessionFocus,
  sessionTitle,
  shiftMonth,
  shortDay,
  weeklyCounts,
  weekStreak,
  zoneState,
  ZONES,
  type DayStamp as Day,
  type Badge,
  type GymActivity,
  type WeekStreak,
} from '@rolar/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Balance } from '@/components/Balance';
import { Bars } from '@/components/Bars';
import { BodyMap } from '@/components/BodyMap';
import { BodyPanel } from '@/components/BodyPanel';
import { DayStamp, StampDisc } from '@/components/DayStamp';
import { BadgeGrid, StreakCard } from '@/components/Rewards';
import { Icon } from '@/components/Icon';
import { useTabRoom } from '@/components/TabBar';
import { ask, Button, Choice, Group, GroupBox, LinkRow, Muted, StatusBand, Title, useLargeText } from '@/components/ui';
import { useOnAwake } from '@/lib/awake';
import { readCache, useCached } from '@/lib/cache';
import { dayKey, historyKey } from '@/lib/draft';
import {
  activitiesOf,
  exercisesOf,
  fetchHistory,
  historyItems,
  historyWithPending,
  painsWithPending,
  sessionMeta,
  withPending,
  type DayData,
  type HistoryItem,
  type PainRow,
} from '@/lib/history';
import { endDay, putPain } from '@/lib/pains';
import { scheduleSundayLetter } from '@/lib/notify';
import { useComebacks } from '@/lib/comebacks';
import { useOutbox } from '@/lib/outbox';
import { usePrefs } from '@/lib/prefs';
import { useSession } from '@/lib/session';
import { hairline, makeStyles, radius, space, type, useTheme } from '@/theme';

type View3 = 'sessions' | 'body' | 'exercises';
const VIEWS: { value: View3; label: string }[] = [
  { value: 'sessions', label: 'Sesiones' },
  { value: 'body', label: 'Tu cuerpo' },
  { value: 'exercises', label: 'Ejercicios' },
];

const times = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function open(item: HistoryItem) {
  if (item.type === 'bjj') {
    const b = item.bjj;
    router.push({
      pathname: '/jiu-jitsu',
      params: { modo: 'anotar', id: b.id, kind: b.kind, at: b.performed_at, minutes: String(b.duration_min ?? ''), rpe: String(b.rpe ?? ''), note: b.note ?? '' },
    });
  } else if (item.gym.parse_id) router.push({ pathname: '/confirmar/[id]', params: { id: item.gym.parse_id } });
  else router.push({ pathname: '/entreno', params: { sesion: item.gym.id } });
}

export default function Diario() {
  const styles = useStyles();
  const { color } = useTheme();
  const insets = useSafeAreaInsets();
  const room = useTabRoom();
  const userId = useSession().session?.user.id;
  const outbox = useOutbox();
  const [prefs] = usePrefs();
  const history = useCached(userId ? historyKey(userId) : null, fetchHistory);
  const { data, reload: load } = history;
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  // Desde Hoy, «Cómo estás» llega directo a Tu cuerpo. `ver` trae la hora: tocarlo otra vez vuelve a abrirlo.
  const { ver } = useLocalSearchParams<{ ver?: string }>();
  const [view, setView] = useState<View3>(ver ? 'body' : 'sessions');
  const [seen, setSeen] = useState(ver);
  if (ver !== seen) {
    setSeen(ver);
    if (ver) setView('body');
  }
  const today = localDate(new Date(now));
  const [month, setMonth] = useState(today.slice(0, 7));

  useOnAwake(
    useCallback(() => {
      setNow(Date.now());
      if (outbox.delivered >= 0) load();
    }, [load, outbox.delivered]),
  );
  // La carta del domingo se escondió (decisión 0014): si una versión anterior dejó el aviso programado, se quita.
  useEffect(() => {
    scheduleSundayLetter(false);
  }, []);

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  const items = useMemo(() => (data ? historyItems(data, outbox.entries) : null), [data, outbox.entries]);
  const list = view === 'sessions' && items ? items : [];
  const count = list.length;
  const activities = useMemo(() => (data ? activitiesOf(historyWithPending(data, outbox.entries)) : null), [data, outbox.entries]);
  // El jiu jitsu que viene: tus días fijos y el que marcaste (lo último que leyó Hoy, con el buzón encima).
  const schedule = prefs.bjj;
  const plan = useMemo(() => {
    const day = userId ? readCache<DayData>(dayKey(userId))?.value : null;
    return { nextBjj: day ? withPending(day, outbox.entries).nextBjj : null, schedule };
  }, [userId, outbox.entries, schedule]);
  const stamps = useMemo(() => monthStamps(activities ?? [], plan, today, month), [activities, plan, today, month]);
  // Con lo que viene también: así el sello de la lista y el del mes llevan el mismo color.
  const weeks = useMemo(() => (activities ? weeklyCounts(activities, today, 8) : null), [activities, today]);
  // Todos tus dolores, también los cerrados, con lo del buzón encima.
  // Los abiertos, con el último día en que dijiste que siguen: así no cuentan días que no se saben.
  const pains = useMemo(
    () => painsWithPending(data?.pains ?? [], outbox.entries).map((p) => (p.ended_on ? p : { ...p, checked_on: prefs.painChecks[p.id] ?? null })),
    [data, outbox.entries, prefs.painChecks],
  );
  const { lowered } = useComebacks();
  const endPain = (row: PainRow) =>
    ask(`¿Ya no te duele ${JOINT[row.joint].the}?`, 'Vuelve a entrar en tu rutina lo que lo carga.', 'Ya no duele', () => {
      lowered(row, 0, today);
      putPain(outbox.put, row, row.joint, 0, today, endDay(row, prefs.painChecks, today));
    });
  const thisWeek = weeks?.at(-1);
  // Tu racha y tus insignias (decisión 0022): del mismo historial, nada se guarda aparte.
  const streak = useMemo(() => (activities ? weekStreak(activities, today) : null), [activities, today]);
  const badgeList = useMemo(() => (activities ? earnedBadges(activities, today, pains) : null), [activities, today, pains]);

  const header = (
    <View>
      <Title style={styles.title}>Diario</Title>
      <Choice label="Qué ver" fill options={VIEWS} value={view} onChange={setView} />
      {history.error ? (
        <View>
          <Text style={styles.error}>{history.error}</Text>
          <Button variant="secondary" label="Reintentar" onPress={() => void load()} style={styles.retry} />
        </View>
      ) : history.offline ? (
        <Muted style={styles.offline}>Sin conexión: ves lo último que se guardó.</Muted>
      ) : null}
      {!items ? (
        !history.error && <ActivityIndicator color={color.accent} style={styles.wait} />
      ) : view === 'sessions' ? (
        <>
          <Month
            days={stamps}
            title={monthTitle(month, today)}
            week={thisWeek ? weekLine(thisWeek.gym, thisWeek.bjj) : ''}
            onPrev={() => setMonth((m) => shiftMonth(m, -1))}
            onNext={month < today.slice(0, 7) ? () => setMonth((m) => shiftMonth(m, 1)) : null}
          />
          {activities?.some((a) => a.type === 'bjj') && (
            <Group style={styles.rolls}>
              <LinkRow label="Tus rolas" value="Qué te sale y qué te hacen" onPress={() => router.push('/rolas')} />
            </Group>
          )}
          {items.length === 0 && <Muted style={styles.empty}>Aquí aparecerán tus sesiones cuando guardes la primera.</Muted>}
        </>
      ) : view === 'body' ? (
        <Cuerpo activities={activities ?? []} now={now} today={today} pains={pains} onEndPain={endPain} />
      ) : (
        <Ejercicios today={today} activities={activities!} weeks={weeks!} streak={streak!} badges={badgeList!} />
      )}
    </View>
  );

  return (
    <View style={styles.screen}>
      <FlatList
        contentContainerStyle={[styles.content, { paddingTop: insets.top + space.lg, paddingBottom: room }]}
        data={list}
        keyExtractor={(i) => (i.type === 'gym' ? i.gym.id : i.bjj.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={color.accent} colors={[color.accent]} progressViewOffset={insets.top} />}
        ListHeaderComponent={header}
        renderItem={({ item, index }) => (
          <Session item={item} today={today} first={index === 0} last={index === count - 1} />
        )}
      />
      <StatusBand color={color.grouped} />
    </View>
  );
}

const weekLine = (gym: number, bjj: number) =>
  gym || bjj ? `Esta semana: ${times(gym, 'sesión de gym', 'sesiones de gym')}${bjj ? ` y ${bjj} de jiu jitsu` : ''}.` : 'Esta semana aún no entrenas.';

/** El mes en sellos. */
function Month({ days, title, week, onPrev, onNext }: { days: (Day | null)[]; title: string; week: string; onPrev: () => void; onNext: (() => void) | null }) {
  const styles = useStyles();
  const { color } = useTheme();
  const done = days.filter((d) => d?.done).length;
  // En un teléfono angosto el sello se encoge: a 40 se encimaba con el del día siguiente.
  const { width } = useWindowDimensions();
  const stamp = Math.min(40, Math.floor((width - 2 * (space.lg + space.md)) / 7) - 2);
  return (
    <View style={styles.month}>
      <View style={styles.monthHead}>
        <View style={styles.grow}>
          <Text accessibilityRole="header" style={styles.monthTitle}>
            {title}
          </Text>
          {week ? <Muted>{week}</Muted> : null}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Mes anterior" hitSlop={4} onPress={onPrev} style={styles.arrow}>
          <Icon name="left" color={color.accent} size={22} width={2.4} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Mes siguiente" accessibilityState={{ disabled: !onNext }} disabled={!onNext} hitSlop={4} onPress={onNext ?? undefined} style={styles.arrow}>
          <Icon name="right" color={onNext ? color.accent : color.faint} size={22} width={2.4} />
        </Pressable>
      </View>
      <View style={styles.grid} accessible accessibilityLabel={`${title}: ${times(done, 'día entrenado', 'días entrenados')}`}>
        {days.map((d, k) => (
          <View key={d?.date ?? `hueco-${k}`} style={styles.cell}>
            {d && <DayStamp day={d} size={stamp} number />}
          </View>
        ))}
      </View>
    </View>
  );
}

/** Una sesión de la lista: su sello, qué fue y cuándo. */
function Session({ item, today, first, last }: { item: HistoryItem; today: string; first: boolean; last: boolean }) {
  const styles = useStyles();
  const { color } = useTheme();
  const bjj = item.type === 'bjj';
  const exercises = bjj ? [] : exercisesOf(item.gym);
  const pending = bjj ? item.bjj.pending : item.gym.pending;
  const meta = sessionMeta(bjj ? { duration_min: item.bjj.duration_min, session_rpe: item.bjj.rpe } : item.gym);
  const title = bjj ? `Jiu jitsu · ${BJJ_KIND_NAME[item.bjj.kind]}` : (sessionTitle(exercises) ?? activityTitle({ type: 'gym', at: item.at, exercises }));
  // La nota va corrida: con sus renglones, el corte caía después del punto («Con kimono.…»).
  const detail = bjj ? item.bjj.note?.replace(/\s*\n\s*/g, ' ') : exerciseList(exercises.map((e) => e.exercise_id), 4);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => open(item)}
      style={({ pressed }) => [styles.session, first && styles.sessionFirst, last && styles.sessionLast, pressed && styles.sessionPressed]}
    >
      <StampDisc pose={bjj ? 'bjj' : (sessionFocus(exercises) ?? 'push')} size={46} />
      <View style={styles.grow}>
        <Text style={styles.sessionTitle}>{title}</Text>
        <Text style={styles.sessionMeta}>{[shortDay(localDate(new Date(item.at)), today), meta, pending && 'por subir'].filter(Boolean).join(' · ')}</Text>
        {detail ? (
          <Text style={styles.sessionMeta} numberOfLines={2}>
            {detail}
          </Text>
        ) : null}
      </View>
      <Icon name="right" color={color.faint} size={17} width={2.4} />
      {!last && <View style={styles.sessionLine} />}
    </Pressable>
  );
}

/** Cómo estás: el cuerpo, el panel de barras (components/BodyPanel.tsx) y lo que te ha dolido. */
function Cuerpo({
  activities,
  now,
  today,
  pains,
  onEndPain,
}: {
  activities: ReturnType<typeof activitiesOf>;
  now: number;
  today: string;
  pains: PainRow[];
  onEndPain: (row: PainRow) => void;
}) {
  const styles = useStyles();
  const open = useMemo(() => pains.filter((p) => !p.ended_on), [pains]);
  const zones = useMemo(() => {
    const fatigue = fatigueAt(activities, now);
    return ZONES.map((z) => ({ z, state: zoneState(fatigue[z]) }));
  }, [activities, now]);
  if (!activities.length)
    return (
      <>
        <Muted style={styles.empty}>Aquí verás cómo está cada zona cuando guardes la primera sesión.</Muted>
        <Dolores activities={activities} pains={pains} today={today} onEnd={onEndPain} />
      </>
    );
  return (
    <>
      <Group style={styles.block} note="Es una estimación con lo que anotas, gym y jiu jitsu. Tu cuerpo manda.">
        <BodyMap zones={zones} width={132} />
      </Group>
      <BodyPanel activities={activities} now={now} today={today} pains={open} />
      <Dolores activities={activities} pains={pains} today={today} onEnd={onEndPain} />
    </>
  );
}

/** Cuántos dolores se muestran: los más recientes. */
const PAIN_ROWS = 20;

/** Lo que te ha dolido: lo que se repite, y cada dolor con cuánto duró. Tocar uno abierto lo quita. */
function Dolores({ activities, pains, today, onEnd }: { activities: ReturnType<typeof activitiesOf>; pains: PainRow[]; today: string; onEnd: (row: PainRow) => void }) {
  const styles = useStyles();
  const { color } = useTheme();
  const history = useMemo(() => painHistory(pains, today).slice(0, PAIN_ROWS), [pains, today]);
  const patterns = useMemo(() => painPatterns(pains, today), [pains, today]);
  const triggers = useMemo(() => painTriggers(pains, activities, today), [pains, activities, today]);
  if (!pains.length)
    return (
      <Group title="Lo que te ha dolido" style={styles.block}>
        <GroupBox>
          <Muted>Aquí verás lo que te duela y cuánto dura. Lo marcas en Hoy, con «Me duele».</Muted>
        </GroupBox>
      </Group>
    );
  return (
    <>
      {triggers.length > 0 && (
        <Group title="Qué hubo antes" style={styles.block} note="Es una coincidencia, no la causa. Llévaselo a quien te vea, o baja eso unas semanas y mira si cambia.">
          <GroupBox>
            {triggers.map((t) => (
              <Text key={t.joint} style={styles.trigger}>
                {t.line}
              </Text>
            ))}
          </GroupBox>
        </Group>
      )}
      <Group
        title="Lo que te ha dolido"
        style={styles.block}
        note={[...patterns.map((g) => patternLine(g)), 'Rolar no diagnostica: si algo dura más de una semana, que lo vea un profesional.'].join(' ')}
      >
        {history.map((p) => {
          const when = p.unsure
            ? `Anotado el ${dayMonth(p.started_on)} · ¿sigue? Tócalo si ya no`
            : p.open
            ? `Desde el ${dayMonth(p.started_on)} · ${p.days} ${p.days === 1 ? 'día' : 'días'}`
            : `${p.started_on === p.ended_on ? `El ${dayMonth(p.started_on)}` : `Del ${dayMonth(p.started_on)} al ${dayMonth(p.ended_on ?? today)}`} · ${p.days} ${p.days === 1 ? 'día' : 'días'}`;
          return (
            <Pressable
              key={p.id}
              accessibilityRole={p.open ? 'button' : 'text'}
              accessibilityHint={p.open ? 'Quitarlo si ya no duele' : undefined}
              disabled={!p.open}
              onPress={() => onEnd(p)}
              style={({ pressed }) => [styles.zone, pressed && styles.sessionPressed]}
            >
              <View style={styles.zoneRow}>
                <View style={[styles.dot, p.open ? { backgroundColor: color.bodyFull } : { borderWidth: 1.5, borderColor: color.faint }]} />
                <View style={styles.grow}>
                  <Text style={styles.zoneName}>{capitalize(JOINT[p.joint].name)}</Text>
                  <Text style={styles.sessionMeta}>{when}</Text>
                </View>
                <Text style={styles.zoneState}>{p.open ? PAIN_LEVEL_NAME[p.level] : 'Se quitó'}</Text>
              </View>
            </Pressable>
          );
        })}
      </Group>
    </>
  );
}

/** Tus semanas y tus ejercicios, los más recientes primero. */
function Ejercicios({
  activities,
  today,
  weeks,
  streak,
  badges,
}: {
  activities: ReturnType<typeof activitiesOf>;
  today: string;
  weeks: ReturnType<typeof weeklyCounts>;
  streak: WeekStreak;
  badges: Badge[];
}) {
  const large = useLargeText();
  const styles = useStyles();
  const { color } = useTheme();
  const exercises = useMemo(() => {
    const gym = activities.filter((a): a is GymActivity => a.type === 'gym').sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    const ids = [...new Set(gym.flatMap((s) => s.exercises.map((e) => e.exercise_id)))];
    return ids.map((id) => {
      const h = exerciseHistory(gym, id);
      return { id, mark: markOf(recordsOf(h)), sessions: h.length };
    });
  }, [activities]);
  const rewards = (
    <View style={[styles.block, styles.rewards]}>
      <Group>
        <LinkRow label="Guía" value="Calentar, estirar, recuperarte" onPress={() => router.push('/guia')} />
      </Group>
      <StreakCard streak={streak} />
      <BadgeGrid badges={badges} />
    </View>
  );
  if (!activities.length)
    return (
      <>
        {rewards}
        <Muted style={styles.empty}>Aquí verás tus semanas y tus mejores marcas cuando guardes la primera sesión.</Muted>
      </>
    );
  const balance = gymBalance(activities, today);
  const average = weeks.reduce((n, w) => n + w.gym + w.bjj, 0) / weeks.length;
  return (
    <>
      {rewards}
      <Group title="Tus semanas" style={styles.block} note={`Gym lleno, jiu jitsu claro. En promedio, ${average.toFixed(1).replace('.0', '')} por semana.`}>
        <GroupBox>
          <Bars
            bars={weeks.map((w) => ({ label: dayMonth(w.week), value: w.gym, secondary: w.bjj }))}
            accessibilityLabel={`Sesiones por semana, las últimas 8. En promedio, ${average.toFixed(1)} por semana.`}
          />
        </GroupBox>
      </Group>
      {balance && <Balance balance={balance} />}
      {exercises.length > 0 && (
        <Group title="Tus ejercicios" style={styles.block}>
          {exercises.map((e) => (
            <Pressable
              key={e.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/ejercicio/[id]', params: { id: e.id } })}
              style={({ pressed }) => [styles.exercise, pressed && styles.sessionPressed]}
            >
              <View style={styles.grow}>
                <Text style={styles.sessionTitle}>{exerciseName(e.id)}</Text>
                <Text style={styles.sessionMeta}>{times(e.sessions, 'vez', 'veces')}</Text>
                {/* Con letra grande la marca va abajo: al lado dejaba el nombre en una letra por renglón. */}
                {large && e.mark ? <Text style={styles.mark}>{e.mark}</Text> : null}
              </View>
              {!large && e.mark ? <Text style={styles.mark}>{e.mark}</Text> : null}
              <Icon name="right" color={color.faint} size={17} width={2.4} />
            </Pressable>
          ))}
        </Group>
      )}
    </>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.grouped },
  content: { paddingHorizontal: space.lg },
  title: { paddingHorizontal: space.xs, paddingBottom: space.md },
  error: { ...type.sub, color: color.danger, paddingTop: space.md, paddingHorizontal: space.xs },
  offline: { paddingTop: space.md, paddingHorizontal: space.xs },
  wait: { marginTop: space.xxl },
  retry: { marginTop: space.md },
  empty: { paddingTop: space.xl, paddingHorizontal: space.xs },
  block: { marginTop: space.xl },
  rewards: { gap: space.xl },
  grow: { flex: 1 },
  month: { backgroundColor: color.cell, borderRadius: radius.xl, padding: space.md, paddingTop: space.lg, marginTop: space.lg, marginBottom: space.lg },
  monthHead: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 6, paddingBottom: space.md },
  monthTitle: { ...type.heading, color: color.text },
  arrow: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 },
  cell: { width: `${100 / 7}%`, alignItems: 'center' },
  session: { backgroundColor: color.cell, flexDirection: 'row', alignItems: 'center', gap: space.md + 2, minHeight: 74, paddingVertical: space.md, paddingHorizontal: space.lg },
  sessionFirst: { borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl },
  sessionLast: { borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl },
  sessionPressed: { backgroundColor: color.fillPressed },
  sessionLine: { position: 'absolute', left: 76, right: 0, bottom: 0, height: hairline, backgroundColor: color.line },
  sessionTitle: { ...type.headline, color: color.text },
  sessionMeta: { ...type.sub, color: color.muted },
  zone: { paddingHorizontal: space.lg + 2 },
  zoneRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.md },
  rolls: { marginBottom: space.xl },
  dot: { width: 14, height: 14, borderRadius: 7 },
  trigger: { ...type.callout, color: color.text },
  zoneName: { ...type.body, color: color.text, flex: 1 },
  zoneState: { ...type.body, color: color.muted },
  zoneDetail: { gap: space.xs, paddingLeft: 26, paddingBottom: space.md },
  exercise: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, paddingLeft: space.lg + 2, paddingRight: space.lg },
  mark: { ...type.data, color: color.text },
}));
