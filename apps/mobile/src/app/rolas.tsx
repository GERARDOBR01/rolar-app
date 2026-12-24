// Tus rolas: qué te sale, qué te hacen y qué has trabajado, contado de lo que anotas en cada clase (core/bjjlog.ts).
// Se abre desde Diario. Sin marcadores de ganar o perder: aquí se cuentan clases, no victorias (docs/ESENCIA.md).
import { capitalize, INSIGHT_CLASSES, localDate, rollInsight, rollStats } from '@rolar/core';
import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { Button, Choice, Group, GroupBox, Muted } from '@/components/ui';
import { readCache } from '@/lib/cache';
import { historyKey } from '@/lib/draft';
import { activitiesOf, historyWithPending, type HistoryData } from '@/lib/history';
import { useOutbox } from '@/lib/outbox';
import { useSession } from '@/lib/session';
import { makeStyles, space, toneOf, type, useTheme } from '@/theme';

const PERIODS = [
  { value: 56, label: '8 semanas' },
  { value: 182, label: '6 meses' },
  { value: 365, label: 'Un año' },
];

const classes = (n: number) => `${n} ${n === 1 ? 'clase' : 'clases'}`;

export default function Rolas() {
  const styles = useStyles();
  const { scheme } = useTheme();
  const userId = useSession().session?.user.id;
  const outbox = useOutbox();
  const today = localDate(new Date());
  const [days, setDays] = useState(56);
  const activities = useMemo(() => {
    const hist = userId ? readCache<HistoryData>(historyKey(userId))?.value : null;
    return hist ? activitiesOf(historyWithPending(hist, outbox.entries)) : [];
  }, [userId, outbox.entries]);
  const s = useMemo(() => rollStats(activities, today, days), [activities, today, days]);
  const insight = rollInsight(s);
  const left = INSIGHT_CLASSES - s.logged;
  const kimono = [s.gi && `${s.gi} con kimono`, s.noGi && `${s.noGi} sin kimono`].filter(Boolean).join(' y ');

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: 'Tus rolas' }} />
      <Choice label="Tiempo" fill options={PERIODS} value={days} onChange={setDays} />
      <Group>
        <GroupBox style={styles.head}>
          <Text style={styles.big}>{classes(s.classes)}</Text>
          {s.rolls > 0 && <Text style={styles.body}>{s.rolls === 1 ? '1 rola anotada.' : `${s.rolls} rolas anotadas.`}</Text>}
          {kimono ? <Muted>{capitalize(kimono)}.</Muted> : null}
        </GroupBox>
        {insight && (
          <GroupBox style={styles.head}>
            <Text style={styles.body}>{insight.text}</Text>
            {insight.work && <Muted>Para que deje de pasar, pide trabajar {insight.work} en clase.</Muted>}
          </GroupBox>
        )}
      </Group>
      {!insight && (
        <Muted style={styles.empty}>
          {left > 0
            ? `Anota con qué finalizas y con qué te finalizan en ${classes(left)} más y aquí verás qué se repite.`
            : 'Todavía no se repite nada: cada clase ha sido distinta.'}
        </Muted>
      )}
      <Counts title="Lo que te sale" rows={s.subs} />
      <Counts title="Lo que te hacen" rows={s.tapped} />
      <Counts title="Lo que has trabajado" rows={s.topics} />
      <Button label="Anotar jiu jitsu" tone={toneOf(1, scheme)} onPress={() => router.push({ pathname: '/jiu-jitsu', params: { modo: 'anotar' } })} />
    </ScrollView>
  );
}

/** Los seis que más salen, con una barra: cuántas clases cada uno. */
function Counts({ title, rows }: { title: string; rows: [string, number][] }) {
  const styles = useStyles();
  if (!rows.length) return null;
  const max = rows[0]![1];
  return (
    <Group title={title}>
      {rows.slice(0, 6).map(([name, n]) => (
        <View key={name} accessible accessibilityLabel={`${capitalize(name)}: ${classes(n)}`} style={styles.count}>
          <View style={styles.countText}>
            <Text style={styles.name}>{capitalize(name)}</Text>
            <Text style={styles.number}>{classes(n)}</Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${(n / max) * 100}%` }]} />
          </View>
        </View>
      ))}
    </Group>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.grouped },
  content: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.xxl, gap: 24 },
  head: { gap: space.xs },
  big: { ...type.title, color: color.text },
  body: { ...type.body, color: color.text },
  empty: { paddingHorizontal: space.xs },
  count: { paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.sm },
  countText: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: space.md },
  name: { ...type.body, color: color.text },
  number: { ...type.sub, color: color.muted },
  track: { height: 6, borderRadius: 3, backgroundColor: color.fill },
  fill: { height: 6, borderRadius: 3, backgroundColor: color.accentSolid },
}));
