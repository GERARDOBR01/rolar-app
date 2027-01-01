// Atleta (decisión 0030): tu peso con su tendencia, tus medidas, tus datos y tu categoría. Un número grande arriba (tu
// tendencia) y lo demás a un toque, como Oura. Con esto Rolar calcula lo que comes (/comida) y, si compites, cómo llegar
// a tu peso. Lo de cada día va en lib/athlete.ts (teléfono primero, luego la nube); tus datos, con tus preferencias.
import {
  asksBornYear,
  bodyLimitOf,
  capitalize,
  currentTrend,
  dayMonth,
  divisionNow,
  divisionsFor,
  foodPlan,
  kgIn,
  latestMeasures,
  LIMITS,
  cutCheck,
  FRESH_DAYS,
  lastWeighDay,
  weighAge,
  MEASURE_NAME,
  MEASURES,
  navyBodyFat,
  oddWeight,
  RULESET_NAME,
  rulesetOf,
  splitWeighIns,
  toKg,
  validWeight,
  weekday,
  dayName,
  weeklyRate,
  WEIGHT_GOAL_NAME,
  WEIGHT_GOALS,
  weighInLines,
  lastBornYear,
  weighInsOf,
  weightTrend,
  type AthleteProfile,
  type Measure,
  type Ruleset,
  type Sex,
} from '@rolar/core';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NumberSheet, type NumberAsk } from '@/components/NumberSheet';
import { Button, Choice, Group, GroupBox, LinkRow, Muted, SelectRow } from '@/components/ui';
import { WeightChart } from '@/components/WeightChart';
import { useAthleteDays, WEIGHT_GOAL_HELP } from '@/lib/athlete';
import { useToday } from '@/lib/awake';
import { useCached } from '@/lib/cache';
import { dayKey } from '@/lib/draft';
import { fetchDay, withPending } from '@/lib/history';
import { useOutbox } from '@/lib/outbox';
import { usePrefs } from '@/lib/prefs';
import { useSession } from '@/lib/session';
import { makeStyles, radius, space, type } from '@/theme';

const SEXES: { value: Sex | 'none'; label: string }[] = [
  { value: 'male', label: 'Hombre' },
  { value: 'female', label: 'Mujer' },
  { value: 'none', label: 'Prefiero no decir' },
];
const RULESETS: { value: Ruleset | 'none'; label: string }[] = [
  { value: 'none', label: 'No compito' },
  { value: 'gi', label: RULESET_NAME.gi },
  { value: 'nogi', label: RULESET_NAME.nogi },
  { value: 'mma', label: RULESET_NAME.mma },
];
const SPANS = [
  { value: 30, label: '30 días' },
  { value: 90, label: '90 días' },
  { value: 365, label: 'Un año' },
];


export default function Atleta() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const userId = useSession().session?.user.id;
  const outbox = useOutbox();
  const [prefs, change] = usePrefs();
  const a = prefs.athlete;
  const unit = prefs.unit;
  const athlete = useAthleteDays();
  const today = useToday();
  const [span, setSpan] = useState(30);
  const [asking, setAsking] = useState<NumberAsk | null>(null);
  // La categoría elegida en «Reglas» antes de elegir la categoría: así la lista ya es la de esas reglas.
  const [rules, setRules] = useState<Ruleset | 'none'>(() => rulesetOf(a) ?? 'none');

  const setAthlete = (patch: Partial<AthleteProfile>) => change({ athlete: { ...a, ...patch } });
  const show = (kg: number) => `${kgIn(kg, unit)} ${unit}`;

  const trend = useMemo(() => weightTrend(weighInsOf(athlete.days), today), [athlete.days, today]);
  const now = currentTrend(trend);
  const rate = weeklyRate(trend);
  const lastWeighed = lastWeighDay(trend);
  const todayEntry = athlete.days.find((d) => d.day === today);
  const measures = useMemo(() => latestMeasures(athlete.days), [athlete.days]);
  const navy = navyBodyFat(a.sex, { height_cm: a.height_cm, neck_cm: measures.neck_cm?.value, waist_cm: measures.waist_cm?.value, hips_cm: measures.hips_cm?.value });
  const limit = bodyLimitOf(a);

  // Tu torneo (Tú > Tu plan) y lo que dice el campamento de tu peso.
  const day = useCached(userId ? dayKey(userId) : null, fetchDay);
  // Si se abrió sin pasar por Hoy no hay nada guardado: se lee, para saber de tu torneo.
  const { reload } = day;
  const missing = day.data === null;
  useEffect(() => {
    if (missing) void reload();
  }, [missing, reload]);
  const tournamentOn = useMemo(() => (day.data ? withPending(day.data, outbox.entries).tournamentOn : null), [day.data, outbox.entries]);
  const campLines = useMemo(() => {
    if (now === null || !tournamentOn) return [];
    const plan = foodPlan({ profile: a, trend, tournamentOn, today, training: [] })?.camp;
    return plan ? weighInLines(plan, { unit, tournamentOn, today, ruleset: rulesetOf(a) }) : [];
  }, [now, tournamentOn, a, today, trend, unit]);

  // Un peso que se sale de lo normal se pregunta antes de guardarlo (decisión 0084).
  const round = (n: number) => Math.round(toKg(n, unit) * 100) / 100;
  const odd = (n: number, on: string) => oddWeight(round(n), on, weighInsOf(athlete.days));
  const askWeight = (dayKey_: string, current: number | undefined) =>
    setAsking({
      title: dayKey_ === today ? 'Tu peso de hoy' : `Tu peso del ${dayMonth(dayKey_)}`,
      unit,
      value: current === undefined ? (now !== null ? kgIn(now, unit) : undefined) : kgIn(current, unit),
      min: Math.round(kgIn(LIMITS.weight_kg[0], unit)),
      max: Math.round(kgIn(LIMITS.weight_kg[1], unit)),
      help: 'En ayunas y después del baño, para que cada día se parezca. Un día alto no mueve tu tendencia.',
      check: (n) => {
        const near = odd(n, dayKey_);
        return near && { title: `¿Seguro que ${n} ${unit}?`, message: `El ${dayMonth(near.day)} pesaste ${show(near.kg)}. Si fue el dedo, corrígelo.`, yes: 'Sí, guardar' };
      },
      onSave: (n) => {
        const kg = round(n);
        if (validWeight(kg)) athlete.putBody(dayKey_, { weight_kg: kg, weight_sure: odd(n, dayKey_) ? 1 : undefined });
      },
      onRemove: () => athlete.putBody(dayKey_, { weight_kg: undefined, weight_sure: undefined }),
    });

  const askMeasure = (m: Measure) =>
    setAsking({
      title: MEASURE_NAME[m],
      unit: 'cm',
      value: measures[m]?.day === today ? measures[m]?.value : undefined,
      min: LIMITS.measure_cm[0],
      max: LIMITS.measure_cm[1],
      help: MEASURE_HELP[m],
      onSave: (n) => athlete.putBody(today, { [m]: n }),
      onRemove: () => athlete.putBody(today, { [m]: undefined }),
    });

  const shown = trend.slice(-span);
  const weighIns = weighInsOf(athlete.days).slice(-8).reverse();
  // Los que se salen de lo normal y no confirmaste: no cuentan para tu tendencia.
  const unsure = new Set(splitWeighIns(weighInsOf(athlete.days)).odd.map((w) => w.day));
  // Con tu tendencia de hoy, en tus reglas (si tu categoría es de la lista).
  const fallsIn = divisionNow(a, now);
  const divisionOptions =
    rules === 'none'
      ? []
      : [
          ...divisionsFor(a.sex, rules).map((d) => ({ value: d.id, label: `${d.name}${a.sex === null && d.sex ? (d.sex === 'male' ? ' (hombres)' : ' (mujeres)') : ''} · ${d.limit_kg === null ? 'sin límite' : `hasta ${show(d.limit_kg)}`}` })),
          { value: 'custom', label: 'Otro límite' },
        ];

  return (
    <>
      <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}>
        <View style={styles.head}>
          <Text style={styles.kicker}>Tu tendencia</Text>
          <Text style={styles.big} accessibilityLabel={now === null ? 'Sin pesajes' : `Tu tendencia: ${show(now)}`}>
            {now === null ? '—' : `${kgIn(now, unit)}`}
            <Text style={styles.bigUnit}> {unit}</Text>
          </Text>
          <Muted>{lastWeighed && weighAge(trend, today) > FRESH_DAYS ? `Tu último peso es del ${dayMonth(lastWeighed)}. Anota el de hoy.` : rateText(rate, unit, now === null)}</Muted>
        </View>

        {shown.length >= 2 && (
          <GroupBox style={styles.chartBox}>
            <WeightChart points={shown} limit={limit} label={show} />
            <Choice label="Cuánto se ve" fill options={SPANS} value={span} onChange={setSpan} />
          </GroupBox>
        )}

        <Button
          label={todayEntry?.body.weight_kg !== undefined ? `Hoy: ${show(todayEntry.body.weight_kg)}` : 'Anotar tu peso de hoy'}
          variant={todayEntry?.body.weight_kg !== undefined ? 'secondary' : 'primary'}
          onPress={() => askWeight(today, todayEntry?.body.weight_kg)}
        />

        {campLines.length > 0 && (
          <Group title="Tu torneo">
            <GroupBox>
              {campLines.map((l, i) => (
                <Text key={i} style={i === 0 ? styles.lead : styles.line}>
                  {l}
                </Text>
              ))}
            </GroupBox>
          </Group>
        )}

        <Group title="Lo que comes" note="Cuánto toca hoy según lo que entrenas y lo que quieres con tu peso.">
          <LinkRow label="Comida de hoy" value="Porciones y agua" onPress={() => router.push('/comida')} />
        </Group>

        <Group title="Tus datos" note="Con esto se calcula lo que gastas y lo que toca comer. Nada de esto se comparte.">
          <LinkRow
            label="Altura"
            value={a.height_cm ? `${a.height_cm} cm` : 'Sin decir'}
            onPress={() =>
              setAsking({
                title: 'Tu altura',
                unit: 'cm',
                value: a.height_cm ?? undefined,
                min: LIMITS.height_cm[0],
                max: LIMITS.height_cm[1],
                int: true,
                onSave: (n) => setAthlete({ height_cm: n }),
              })
            }
          />
          <LinkRow
            label="Año en que naciste"
            value={a.born_year ? String(a.born_year) : 'Sin decir'}
            onPress={() =>
              setAsking({
                title: 'Año en que naciste',
                unit: '',
                value: a.born_year ?? undefined,
                min: Number(today.slice(0, 4)) - 90,
                max: lastBornYear(today),
                int: true,
                check: (n) =>
                  asksBornYear(a.born_year, n, today)
                    ? { title: `¿Naciste en ${n}?`, message: 'Con ese año Rolar te trata como mayor de edad, y cambian tu comida y tu plan de peso. Ponlo solo si es el tuyo.', yes: 'Sí, es mi año' }
                    : null,
                onSave: (n) => setAthlete({ born_year: n }),
              })
            }
          />
          <SelectRow label="Sexo" options={SEXES} value={a.sex ?? 'none'} onChange={(v) => setAthlete({ sex: v === 'none' ? null : v })} help="Cambia la fórmula de lo que gastas en reposo y tus categorías." />
          <SelectRow label="Con tu peso" options={WEIGHT_GOALS.map((g) => ({ value: g, label: WEIGHT_GOAL_NAME[g] }))} value={a.weight_goal} onChange={(weight_goal) => setAthlete({ weight_goal })} help={WEIGHT_GOAL_HELP[cutCheck(a, today, trend)]} />
        </Group>

        <Group title="Si compites" note="Los límites son los de IBJJF (adultos) y las reglas unificadas de MMA. Revisa el reglamento de tu torneo: cada uno puede cambiarlos.">
          <SelectRow
            label="Reglas"
            options={RULESETS}
            value={rules}
            onChange={(v) => {
              setRules(v);
              if (v === 'none') setAthlete({ division: null });
            }}
          />
          {rules !== 'none' && (
            <SelectRow
              label="Categoría"
              options={divisionOptions}
              value={a.division}
              empty="Elegir"
              onChange={(id) => {
                if (id !== 'custom') return setAthlete({ division: id, custom_ruleset: null });
                setAsking({
                  title: 'Tu límite',
                  unit,
                  value: a.custom_limit_kg !== null ? kgIn(a.custom_limit_kg, unit) : undefined,
                  min: Math.round(kgIn(LIMITS.weight_kg[0], unit)),
                  max: Math.round(kgIn(LIMITS.weight_kg[1], unit)),
                  help: rules === 'gi' ? 'El peso máximo de tu categoría en tu torneo, con el kimono puesto.' : 'El peso máximo de tu categoría en tu torneo, como lo pesan ahí.',
                  onSave: (n) => setAthlete({ division: 'custom', custom_limit_kg: Math.round(toKg(n, unit) * 10) / 10, custom_ruleset: rules }),
                });
              }}
            />
          )}
          {fallsIn && (
            <Muted style={styles.note}>
              {fallsIn.id === a.division ? `Con tu tendencia de hoy das ${fallsIn.name.toLowerCase()}.` : `Con tu tendencia de hoy caes en ${fallsIn.name.toLowerCase()}.`}
            </Muted>
          )}
          {rulesetOf(a) === 'gi' && <Muted style={styles.note}>Con kimono te pesan con él puesto, justo antes de tu primera lucha: tu cuerpo tiene que dar unos 2 kg menos.</Muted>}
        </Group>

        <Group title="Tus medidas" note="Una vez a la semana basta, con cinta y en el mismo lugar. Lo que mides hoy se guarda en hoy.">
          {MEASURES.filter((m) => m !== 'hips_cm' || a.sex !== 'male').map((m) => (
            <LinkRow key={m} label={MEASURE_NAME[m]} value={measures[m] ? `${measures[m]!.value} cm · ${dayMonth(measures[m]!.day)}` : 'Medir'} onPress={() => askMeasure(m)} />
          ))}
          <LinkRow
            label="Grasa"
            value={measures.fat_pct ? `${measures.fat_pct.value} % · ${dayMonth(measures.fat_pct.day)}` : navy !== null ? `Unos ${Math.round(navy)} % por tus medidas` : 'Sin decir'}
            onPress={() =>
              setAsking({
                title: 'Tu grasa',
                unit: '%',
                value: measures.fat_pct?.day === today ? measures.fat_pct.value : navy ?? undefined,
                min: LIMITS.fat_pct[0],
                max: LIMITS.fat_pct[1],
                help:
                  navy !== null
                    ? `Por tu cuello, tu cintura${a.sex === 'female' ? ', tu cadera' : ''} y tu altura salen unos ${Math.round(navy)} %. Es una estimación: sirve para ver si sube o baja.`
                    : 'De tu báscula o tu plicómetro. Con tu altura, tu cuello y tu cintura también se estima.',
                onSave: (n) => athlete.putBody(today, { fat_pct: n }),
                onRemove: () => athlete.putBody(today, { fat_pct: undefined }),
              })
            }
          />
        </Group>

        {weighIns.length > 0 && (
          <Group title="Tus pesajes" note={`Toca uno para corregirlo o quitarlo.${weighIns.some((w) => unsure.has(w.day)) ? ' Los que están sin confirmar no mueven tu tendencia: tócalo y guárdalo si es de verdad.' : ''}`}>
            {weighIns.map((w) => (
              <LinkRow
                key={w.day}
                label={w.day === today ? 'Hoy' : `${capitalize(dayName(weekday(w.day))).slice(0, 3)} ${dayMonth(w.day)}`}
                value={unsure.has(w.day) ? `${show(w.kg)} · sin confirmar` : show(w.kg)}
                onPress={() => askWeight(w.day, w.kg)}
              />
            ))}
          </Group>
        )}
      </ScrollView>
      <NumberSheet ask={asking} onClose={() => setAsking(null)} />
    </>
  );
}

const MEASURE_HELP: Record<Measure, string> = {
  waist_cm: 'A la altura del ombligo, sin meter la panza.',
  chest_cm: 'Por la parte más ancha, con los brazos abajo.',
  arm_cm: 'Lo más grueso del brazo, relajado.',
  thigh_cm: 'Lo más grueso del muslo, parado.',
  neck_cm: 'Abajo de la manzana de Adán.',
  hips_cm: 'Por lo más ancho de la cadera.',
};

function rateText(rate: number | null, unit: 'kg' | 'lb', empty: boolean): string {
  if (empty) return 'Pésate unos días: con eso se ve hacia dónde vas.';
  if (rate === null) return 'Unos días más y se ve hacia dónde vas.';
  const r = Math.abs(kgIn(rate, unit));
  if (r < 0.1) return 'Estable estas dos semanas.';
  return `${rate < 0 ? 'Bajando' : 'Subiendo'} ${r} ${unit} por semana.`;
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.grouped },
  content: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.lg },
  head: { paddingHorizontal: space.xs, gap: 2 },
  kicker: { ...type.kicker, color: color.muted },
  big: { ...type.poster, color: color.text, textTransform: 'none', fontVariant: ['tabular-nums'] },
  bigUnit: { ...type.heading, color: color.muted, letterSpacing: 0 },
  chartBox: { gap: space.md, borderRadius: radius.lg, backgroundColor: color.cell, paddingVertical: space.md },
  lead: { ...type.headline, color: color.text },
  line: { ...type.sub, color: color.muted, paddingTop: space.xs },
  note: { paddingHorizontal: space.lg + 2, paddingBottom: space.md },
}));
