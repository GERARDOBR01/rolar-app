// Un ejercicio: la viñeta fija del Cartel afinado (tu monito en el piso, con la flecha del movimiento), cómo se hace (el libro), tus mejores marcas, cómo ha ido sesión a sesión y lo que hiciste cada vez.
// La tendencia es el 1RM estimado de cada sesión (o reps, o segundos, si no lleva peso).
import {
  currentTrend,
  dayMonth,
  capitalize,
  exerciseHistory,
  exerciseSheet,
  exerciseName,
  localDate,
  longDate,
  recordsOf,
  relativeStrength,
  sessionFocus,
  summarizeSets,
  trendOf,
  weighInsOf,
  weightTrend,
  type GymActivity,
} from '@rolar/core';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { Bars } from '@/components/Bars';
import { Group, GroupBox, Muted } from '@/components/ui';
import { Vignette } from '@/components/Vignette';
import { useAthleteDays } from '@/lib/athlete';
import { useCached } from '@/lib/cache';
import { historyKey } from '@/lib/draft';
import { usePrefs } from '@/lib/prefs';
import { activitiesOf, fetchHistory, historyWithPending } from '@/lib/history';
import { useOutbox } from '@/lib/outbox';
import { useSession } from '@/lib/session';
import { makeStyles, radius, space, type, useTheme } from '@/theme';

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export default function Ejercicio() {
  const styles = useStyles();
  const { color } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useSession().session!.user.id;
  const [prefs] = usePrefs();
  // El monito del grupo que más trabaja (empuje, jalón o pierna). Lo que no cae en ninguno (la plancha) va sin viñeta: un
  // monito con mancuernas ahí enseñaría otra cosa.
  const pose = sessionFocus([{ exercise_id: id, sets: [{}] }]);
  const timed = exerciseSheet(id)?.timed ?? false;
  const outbox = useOutbox();
  // Lo guardado (Hoy y Diario lo tienen al día); si no hay nada, se pide (abajo).
  const history = useCached(historyKey(userId), fetchHistory);
  const today = localDate(new Date());

  const view = useMemo(() => {
    if (!history.data) return null;
    const gym = activitiesOf(historyWithPending(history.data, outbox.entries)).filter((a): a is GymActivity => a.type === 'gym');
    const h = exerciseHistory(gym, id);
    return { history: h, records: recordsOf(h), trend: trendOf(h).slice(-12) };
  }, [history.data, outbox.entries, id]);

  // Si nada lo había leído (se llega desde la hoja sin pasar por Diario), se pide. Sin señal, lo dice abajo.
  const { reload } = history;
  const missing = history.data === null;
  useEffect(() => {
    if (missing) void reload();
  }, [missing, reload]);

  // Sin aserciones `!` en el JSX: el compilador de React puede evaluarlas antes de la condición.
  const done = view && view.history.length > 0 ? view : null;
  const r = done?.records ?? null;
  const unitOfTrend = r?.best1rm != null ? 'kg' : r?.maxReps != null ? 'reps' : 's';
  const heaviest = r?.heaviest ?? null;
  // Tu récord contra tu peso (decisión 0030), si te has pesado.
  const athlete = useAthleteDays();
  const bodyKg = useMemo(() => currentTrend(weightTrend(weighInsOf(athlete.days), today)), [athlete.days, today]);
  const perBody = relativeStrength(r?.best1rm ?? null, bodyKg);

  return (
    <>
      <Stack.Screen options={{ title: exerciseName(id) }} />
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        {pose && <Vignette pose={pose} belt={prefs.belt} height={260} arrow={timed ? undefined : 'updown'} />}
        {done && r && (
          <>
            <View style={styles.marks}>
              {heaviest && heaviest.weight !== undefined && (
                <Mark label="Más peso" value={`${fmt(heaviest.weight)} ${heaviest.unit}${heaviest.reps ? ` × ${heaviest.reps}` : ''}`} />
              )}
              {r.best1rm !== null && <Mark label="1RM estimado" value={`${fmt(r.best1rm)} kg`} />}
              {perBody !== null && <Mark label="Por tu peso" value={`${fmt(perBody)}×`} />}
              {r.maxReps !== null && <Mark label="Más reps" value={String(r.maxReps)} />}
              {r.maxSeconds !== null && <Mark label="Más tiempo" value={`${fmt(r.maxSeconds)} s`} />}
              <Mark label="Veces" value={String(r.sessions)} />
            </View>

            {done.trend.length >= 2 && (
              <Group
                title="Sesión a sesión"
                note={unitOfTrend === 'kg' ? 'El 1RM estimado de cada vez: lo que podrías levantar una sola vez.' : `Lo mejor de cada vez, en ${unitOfTrend}.`}
              >
                <GroupBox>
                  <Bars
                    bars={done.trend.map((t) => ({ label: dayMonth(t.date), value: t.value }))}
                    accessibilityLabel={`Lo mejor de cada sesión, en ${unitOfTrend}: ${done.trend.map((t) => fmt(t.value)).join(', ')}`}
                  />
                </GroupBox>
              </Group>
            )}
          </>
        )}

        {/* La ficha no depende de tu historial: sale al momento, con o sin señal. */}
        <Ficha id={id} />

        {done ? (
          <Group title="Cada vez">
            {done.history.map((h, k) => (
              <View key={h.at + k} style={styles.session}>
                <Text style={styles.date}>{capitalize(longDate(h.date, today))}</Text>
                <Text style={styles.sets}>{summarizeSets(h.sets, id)}</Text>
              </View>
            ))}
          </Group>
        ) : view ? (
          <Muted style={styles.first}>Todavía no lo has hecho. Cuando lo guardes, aquí verás tus marcas.</Muted>
        ) : history.error ? (
          <Muted style={styles.first}>Tus marcas se ven cuando haya señal.</Muted>
        ) : (
          <ActivityIndicator color={color.accent} />
        )}
      </ScrollView>
    </>
  );
}

/** Lo que dice el libro: de qué es, con qué se hace, cómo y qué evitar. Nada en los ejercicios propios. */
function Ficha({ id }: { id: string }) {
  const styles = useStyles();
  const sheet = exerciseSheet(id);
  if (!sheet) return null;
  const about = [sheet.muscle, sheet.equipment, sheet.level, sheet.perSide && 'Un lado a la vez', sheet.timed && 'Por tiempo'].filter(Boolean).join(' · ');
  return (
    <>
      <Group title="Cómo se hace" note={sheet.also.length ? `${about}. También trabaja ${sheet.also.join(', ')}.` : `${about}.`}>
        {sheet.cues.map((cue, k) => (
          <View key={cue} style={styles.step}>
            <Text style={styles.stepNumber}>{k + 1}</Text>
            <Text style={styles.stepText}>{cue}</Text>
          </View>
        ))}
      </Group>
      <Group title="Evita">
        {sheet.avoid.map((line) => (
          <View key={line} style={styles.step}>
            <Text style={styles.stepText}>{line}</Text>
          </View>
        ))}
      </Group>
    </>
  );
}

function Mark({ label, value }: { label: string; value: string }) {
  const styles = useStyles();
  return (
    <View style={styles.mark}>
      <Text style={styles.markValue}>{value}</Text>
      <Text style={styles.markLabel}>{label}</Text>
    </View>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.grouped },
  content: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.xxl, gap: 26 },
  marks: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  mark: { flexGrow: 1, flexBasis: '46%', backgroundColor: color.cell, borderRadius: radius.lg, padding: space.lg, gap: 2 },
  markValue: { ...type.heading, color: color.text },
  markLabel: { ...type.sub, color: color.muted },
  session: { paddingVertical: space.md, paddingHorizontal: space.lg + 2, gap: 2 },
  date: { ...type.headline, color: color.text },
  sets: { ...type.sub, color: color.muted, fontVariant: ['tabular-nums'] },
  first: { paddingHorizontal: space.xs },
  step: { flexDirection: 'row', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.lg + 2 },
  stepNumber: { ...type.headline, color: color.muted, minWidth: 14, fontVariant: ['tabular-nums'] },
  stepText: { ...type.body, color: color.text, flex: 1 },
}));
