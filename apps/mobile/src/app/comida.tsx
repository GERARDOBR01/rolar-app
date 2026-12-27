// Comida (decisión 0030): lo que toca comer hoy y lo que llevas, en porciones del SMAE. La meta cambia con el día, como
// el gym: más en día de jiu jitsu, menos en descanso. Un toque suma una porción, o buscas el alimento y Rolar lo vuelve
// porciones. No se cuentan calorías a mano. Si tienes torneo y categoría, manda el plan para llegar a tu peso (weigh-in.ts).
import {
  addDays,
  addPortions,
  capitalize,
  currentTrend,
  FOOD_GROUPS,
  foodDayName,
  foodPlan,
  thousands,
  isMatDay,
  learnedEnergy,
  localDate,
  macrosOf,
  mayLose,
  portionsFor,
  relativeDay,
  trainingFor,
  waterGlasses,
  weighInsOf,
  weightTrend,
  type FoodEntry,
  type FoodGroup,
  type GroupInfo,
} from '@rolar/core';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FoodSearch } from '@/components/FoodSearch';
import { BottomSheet, Button, Group, GroupBox, Muted, RoundButton } from '@/components/ui';
import { useAthleteDays, WEIGHT_GOAL_HELP } from '@/lib/athlete';
import { useToday } from '@/lib/awake';
import { useCached } from '@/lib/cache';
import { dayKey } from '@/lib/draft';
import { activitiesOf, dayContext, fetchDay, withPending } from '@/lib/history';
import { useOutbox } from '@/lib/outbox';
import { usePrefs } from '@/lib/prefs';
import { useSession } from '@/lib/session';
import { makeStyles, space, type, useTheme } from '@/theme';

/** Hasta cuántos días atrás se puede anotar. */
const BACK = 6;

export default function Comida() {
  const styles = useStyles();
  const { color } = useTheme();
  const insets = useSafeAreaInsets();
  const userId = useSession().session?.user.id;
  const outbox = useOutbox();
  const [prefs] = usePrefs();
  const a = prefs.athlete;
  const athlete = useAthleteDays();
  const today = useToday();
  const [day, setDay] = useState(today);
  // Se quedó abierta de ayer: lo que comas ahora es de hoy.
  const [opened, setOpened] = useState(today);
  if (opened !== today) {
    setOpened(today);
    setDay(today);
  }
  const [about, setAbout] = useState<GroupInfo | null>(null);
  const [searching, setSearching] = useState(false);

  const trend = useMemo(() => weightTrend(weighInsOf(athlete.days), today), [athlete.days, today]);
  const kg = currentTrend(trend);

  // Lo que entrenas ese día: lo anotado o, hoy, lo que te toca (lo mismo que lee Hoy).
  const cached = useCached(userId ? dayKey(userId) : null, fetchDay);
  const data = useMemo(() => (cached.data ? withPending(cached.data, outbox.entries) : null), [cached.data, outbox.entries]);
  const training = useMemo(() => {
    if (!data) return [];
    const ctx = dayContext(data, new Date(), { schedule: prefs.bjj, answered: prefs.bjjAnswered });
    const activities = activitiesOf(data);
    return trainingFor({
      activities,
      day,
      dateOf: (at) => localDate(new Date(at)),
      matDay: day === today && isMatDay(ctx.nextBjj, activities, today),
      gymDays: day === today ? prefs.gymDays : null,
      gymMinutes: prefs.minutes,
    });
  }, [data, day, today, prefs.bjj, prefs.bjjAnswered, prefs.gymDays, prefs.minutes]);

  const entry: FoodEntry = useMemo(() => {
    const f = athlete.days.find((d) => d.day === day)?.food;
    return { portions: (f?.portions ?? {}) as FoodEntry['portions'], ...(f?.water_glasses !== undefined ? { water_glasses: f.water_glasses } : {}) };
  }, [athlete.days, day]);

  // La meta del día (la misma cuenta que en Hoy): con torneo y categoría manda el plan del pesaje; si no, tu meta.
  const food = useMemo(() => foodPlan({ profile: a, trend, today, training, tournamentOn: data?.tournamentOn ?? null }), [a, trend, today, training, data?.tournamentOn]);
  const targets = food ? { ...food.targets, camp: !!food.camp && !['minor', 'age'].includes(food.camp.status) } : null;
  const portions = targets ? portionsFor(targets) : null;
  const eaten = macrosOf(entry.portions);
  const water = kg === null ? null : waterGlasses(kg, training);
  const learned = useMemo(() => learnedEnergy(athlete.days, trend, today), [athlete.days, trend, today]);

  function bump(group: FoodGroup, by: number) {
    const n = Math.max(0, Math.min(30, (entry.portions[group] ?? 0) + by));
    const next = { ...entry.portions, [group]: n };
    if (!n) delete next[group];
    athlete.putFood(day, { ...entry, portions: next });
  }
  function drink(by: number) {
    const n = Math.max(0, Math.min(30, (entry.water_glasses ?? 0) + by));
    athlete.putFood(day, { ...entry, water_glasses: n });
  }

  if (kg === null || !targets || !portions) {
    return (
      <View style={[styles.screen, styles.empty]}>
        <Text style={styles.emptyTitle}>Primero, tu peso</Text>
        <Muted style={styles.center}>Lo que toca comer sale de tu peso y de lo que entrenas. Anótalo una vez en Atleta.</Muted>
        <Button label="Ir a Atleta" onPress={() => router.replace('/atleta')} />
      </View>
    );
  }

  return (
    <>
      <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}>
        <View style={styles.days}>
          <RoundButton repeat icon="left" label="Día anterior" size={36} onPress={() => setDay(addDays(day, -1))} style={day <= addDays(today, -BACK) ? styles.hidden : undefined} />
          <Text style={styles.dayName}>{capitalize(relativeDay(day, today))}</Text>
          <RoundButton repeat icon="right" label="Día siguiente" size={36} onPress={() => setDay(addDays(day, 1))} style={day >= today ? styles.hidden : undefined} />
        </View>

        <View style={styles.head}>
          <Text style={styles.kicker}>{foodDayName(training)}{targets.camp ? ' · campamento' : ''}</Text>
          <Text style={styles.big}>
            {thousands(eaten.kcal)}
            <Text style={styles.of}> de {thousands(targets.kcal)} kcal</Text>
          </Text>
          <View style={styles.bars}>
            <Bar label="Proteína" now={eaten.protein} goal={targets.protein} color={color.accent} />
            <Bar label="Carbohidrato" now={eaten.carbs} goal={targets.carbs} color={color.faint} />
            <Bar label="Grasa" now={eaten.fat} goal={targets.fat} color={color.faint} />
          </View>
        </View>

        {(a.weight_goal === 'lose' || food?.camp) && !targets.camp && mayLose(a.born_year, today) !== 'yes' && <Muted>{WEIGHT_GOAL_HELP[mayLose(a.born_year, today)]}</Muted>}

        <Button label="Buscar alimento" variant="secondary" onPress={() => setSearching(true)} />

        <Group title="Porciones" note="Toca el nombre para ver qué es una porción. En día de jiu jitsu tocan más cereales: es la gasolina del tapete.">
          {FOOD_GROUPS.map((g) => {
            const goal = portions[g.id];
            const n = entry.portions[g.id] ?? 0;
            if (!goal && !n && g.id === 'azucares') return null;
            return (
              <View key={g.id} style={styles.row}>
                <Pressable accessibilityRole="button" accessibilityHint="Qué es una porción" hitSlop={{ top: 4, bottom: 4 }} onPress={() => setAbout(g)} style={styles.grow}>
                  <Text maxFontSizeMultiplier={1.3} style={styles.name}>{g.name}</Text>
                  <Text style={styles.example} numberOfLines={3}>
                    {g.examples[0]}
                  </Text>
                </Pressable>
                <Text style={[styles.count, n > goal && goal > 0 && styles.over]} accessibilityLabel={`${n} de ${goal} porciones de ${g.name}`}>
                  {n}
                  <Text style={styles.goal}>/{goal}</Text>
                </Text>
                <RoundButton repeat icon="minus" label={`Quitar una porción de ${g.name}`} size={36} onPress={() => bump(g.id, -1)} />
                <RoundButton repeat icon="plus" label={`Sumar una porción de ${g.name}`} size={36} onPress={() => bump(g.id, 1)} />
              </View>
            );
          })}
        </Group>

        <Group title="Agua" note="Vasos de 250 ml. Más los días que entrenas.">
          <View style={styles.row}>
            <View style={styles.grow}>
              <Text style={styles.name}>Vasos</Text>
            </View>
            <Text style={styles.count}>
              {entry.water_glasses ?? 0}
              <Text style={styles.goal}>/{water}</Text>
            </Text>
            <RoundButton repeat icon="minus" label="Quitar un vaso" size={36} onPress={() => drink(-1)} />
            <RoundButton repeat icon="plus" label="Sumar un vaso" size={36} onPress={() => drink(1)} />
          </View>
        </Group>

        <GroupBox style={styles.notes}>
          {learned !== null ? (
            <Muted>Con lo que anotaste estas 3 semanas y tu báscula, gastas unas {thousands(learned)} kcal al día.</Muted>
          ) : (
            <Muted>Anota tu comida y tu peso dos semanas y Rolar aprende cuánto gastas de verdad.</Muted>
          )}
          <Muted>Es una guía para entrenar, no un plan médico. Si tienes una condición de salud, sigue a tu nutriólogo.</Muted>
        </GroupBox>
      </ScrollView>

      <FoodSearch visible={searching} onClose={() => setSearching(false)} onAdd={(p) => athlete.putFood(day, { ...entry, portions: addPortions(entry.portions, p) })} />

      <BottomSheet visible={!!about} title={about ? `Una porción de ${about.name.toLowerCase()}` : ''} onClose={() => setAbout(null)}>
        {about && (
          <View style={styles.sheet}>
            {about.examples.map((e) => (
              <Text key={e} style={styles.sheetLine}>
                {e}
              </Text>
            ))}
            <Muted>
              {about.kcal} kcal · {about.protein} g de proteína · {about.carbs} g de carbohidrato · {about.fat} g de grasa
            </Muted>
          </View>
        )}
      </BottomSheet>
    </>
  );
}


function Bar({ label, now, goal, color }: { label: string; now: number; goal: number; color: string }) {
  const styles = useStyles();
  const pct = goal > 0 ? Math.min(1, now / goal) : 0;
  return (
    <View style={styles.bar} accessible accessibilityLabel={`${label}: ${Math.round(now)} de ${goal} gramos`}>
      <View style={styles.barHead}>
        <Text style={styles.barLabel}>{label}</Text>
        <Text style={styles.barValue}>
          {Math.round(now)}/{goal} g
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fillBar, { width: `${pct * 100}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.grouped },
  content: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.lg },
  empty: { alignItems: 'stretch', justifyContent: 'center', padding: space.xl, gap: space.lg },
  emptyTitle: { ...type.title, color: color.text, textAlign: 'center' },
  center: { textAlign: 'center' },
  days: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dayName: { ...type.headline, color: color.text },
  hidden: { opacity: 0, pointerEvents: 'none' },
  head: { paddingHorizontal: space.xs, gap: space.sm },
  kicker: { ...type.kicker, color: color.muted },
  big: { ...type.title, color: color.text, fontVariant: ['tabular-nums'] },
  of: { ...type.headline, color: color.muted },
  bars: { gap: space.sm },
  bar: { gap: space.xs },
  barHead: { flexDirection: 'row', justifyContent: 'space-between' },
  barLabel: { ...type.small, color: color.text },
  barValue: { ...type.small, color: color.muted, fontVariant: ['tabular-nums'] },
  track: { height: 8, borderRadius: 4, backgroundColor: color.fill, overflow: 'hidden' },
  fillBar: { height: 8, borderRadius: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm, paddingLeft: space.lg + 2, paddingRight: space.md },
  grow: { flex: 1, gap: 1 },
  name: { ...type.headline, color: color.text },
  example: { ...type.small, color: color.muted },
  count: { ...type.data, color: color.text, minWidth: 44, textAlign: 'right' },
  goal: { ...type.small, color: color.muted },
  over: { color: color.warn },
  notes: { gap: space.sm, paddingVertical: space.md },
  sheet: { gap: space.sm, paddingBottom: space.md },
  sheetLine: { ...type.body, color: color.text },
}));
