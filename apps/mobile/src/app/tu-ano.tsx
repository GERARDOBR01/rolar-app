// «Tu año»: tus números del año, mes por mes, tu ejercicio favorito y tus récords (core/stats.ts). Se abre al tocar
// tus números en Tú. Como las estadísticas de Hevy, pero sin comparar con nadie y en palabras antes que en tablas.
import { exerciseName, kgLabel, localDate, yearStats, type YearStats } from '@rolar/core';
import { Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { Bars } from '@/components/Bars';
import { Choice, Group, GroupBox, Muted } from '@/components/ui';
import { useYear } from '@/lib/year';
import { makeStyles, space, type } from '@/theme';

const MONTH_LETTER = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

const hours = (minutes: number) => (minutes >= 60 ? `${Math.round(minutes / 60)} h` : `${minutes} min`);

export default function TuAno() {
  const styles = useStyles();
  const thisYear = Number(localDate(new Date()).slice(0, 4));

  const { activities: read, error } = useYear();
  const activities = useMemo(() => read ?? [], [read]);

  const years = useMemo(() => {
    const ys = new Set(activities.map((a) => Number(a.at.slice(0, 4))));
    ys.add(thisYear);
    return [...ys].sort((a, b) => b - a).slice(0, 3);
  }, [activities, thisYear]);
  const [year, setYear] = useState(thisYear);
  const y: YearStats = useMemo(() => yearStats(activities, year), [activities, year]);
  const empty = y.workouts + y.mats === 0;

  const big = [
    { value: String(y.workouts), label: y.workouts === 1 ? 'entreno de gym' : 'entrenos de gym' },
    { value: String(y.mats), label: y.mats === 1 ? 'clase de jiu jitsu' : 'clases de jiu jitsu' },
    { value: kgLabel(y.totalKg), label: 'movidos' },
    { value: y.minutes ? hours(y.minutes) : '—', label: 'entrenando' },
  ];

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: `Tu ${year}` }} />
      {years.length > 1 && (
        <Choice label="Año" options={years.map((v) => ({ value: v, label: String(v) }))} value={year} onChange={setYear} />
      )}
      {!read ? (
        <Muted style={styles.empty}>{error ?? 'Juntando tu año.'}</Muted>
      ) : empty ? (
        <Muted style={styles.empty}>Todavía no hay nada anotado en {year}. Tu año se arma solo con lo que entrenes.</Muted>
      ) : (
        <>
          <View style={styles.grid} accessible accessibilityLabel={big.map((b) => `${b.value} ${b.label}`).join(', ')}>
            {big.map((b) => (
              <View key={b.label} style={styles.cell}>
                <Text maxFontSizeMultiplier={1.15} style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
                  {b.value}
                </Text>
                <Text style={styles.label}>{b.label}</Text>
              </View>
            ))}
          </View>

          <Group title="Mes por mes" note="Gym lleno, jiu jitsu claro.">
            <GroupBox>
              <Bars
                bars={y.months.map((m) => ({ label: MONTH_LETTER[m.month - 1]!, value: m.workouts, secondary: m.mats }))}
                accessibilityLabel={y.months
                  .filter((m) => m.workouts + m.mats > 0)
                  .map((m) => `mes ${m.month}: ${m.workouts} de gym y ${m.mats} de jiu jitsu`)
                  .join('. ')}
              />
            </GroupBox>
          </Group>

          <Group title="Lo tuyo del año">
            {y.favorite ? (
              <View style={styles.row}>
                <Text style={styles.rowTitle}>{exerciseName(y.favorite.exercise_id)}</Text>
                <Text style={styles.rowMeta}>Tu ejercicio favorito: en {y.favorite.sessions} {y.favorite.sessions === 1 ? 'entreno' : 'entrenos'}.</Text>
              </View>
            ) : null}
            <View style={styles.row}>
              <Text style={styles.rowTitle}>{y.records === 1 ? '1 récord' : `${y.records} récords`}</Text>
              <Text style={styles.rowMeta}>Más peso que nunca en un ejercicio que ya hacías.</Text>
            </View>
          </Group>
        </>
      )}
    </ScrollView>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.grouped },
  content: { padding: space.lg, gap: 24, paddingBottom: space.xxl },
  empty: { textAlign: 'center', paddingHorizontal: space.xl, paddingTop: space.xl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.lg },
  cell: { width: '50%', paddingHorizontal: space.sm, gap: 2 },
  value: { ...type.large, color: color.text, fontVariant: ['tabular-nums'] },
  label: { ...type.sub, color: color.muted },
  row: { paddingVertical: space.md, paddingHorizontal: space.lg, gap: 2 },
  rowTitle: { ...type.body, color: color.text },
  rowMeta: { ...type.sub, color: color.muted },
}));
