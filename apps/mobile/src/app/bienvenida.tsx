// La bienvenida (decisión 0017): qué es Rolar en una pantalla, ocho preguntas que cambian algo de verdad y, al final,
// «Tu plan»: tu semana, qué toca cada día y por qué. Un minuto. Todo se puede saltar y se cambia después en Tú.
// Se guarda en el teléfono (lib/prefs.ts), salvo los dolores, que van por el buzón como siempre. «Tu cuerpo» (decisión
// 0030) es opcional: con tu peso Rolar calcula lo que toca comer; sin él, nada cambia.
// Sale una vez, la primera vez que abres Hoy.
import type { Joint } from '@rolar/catalog';
import { capitalize, JOINT, LIMITS, localDate, planSummary, toKg, validWeight, type Sex } from '@rolar/core';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Persona } from '@/components/Persona';
import { Button, Choice, Field, Muted, parseNum, SelectList, Title, Toggles } from '@/components/ui';
import { WeekPlan } from '@/components/WeekPlan';
import { useAthleteDays } from '@/lib/athlete';
import { readCache } from '@/lib/cache';
import { dayKey } from '@/lib/draft';
import { scheduleGymReminders } from '@/lib/notify';
import { withPending, type DayData } from '@/lib/history';
import { useOutbox } from '@/lib/outbox';
import { putPain } from '@/lib/pains';
import { usePrefs, WELCOME_VERSION, type Prefs } from '@/lib/prefs';
import { BJJ_KINDS, EXPERIENCE_OPTIONS, GOAL_OPTIONS, MINUTES, PLACE_OPTIONS, REMINDER_QUICK } from '@/lib/profile-options';
import { useSession } from '@/lib/session';
import { hairline, makeStyles, radius, space, toneOf, type, useTheme } from '@/theme';

const UNITS: { value: Prefs['unit']; label: string }[] = [
  { value: 'kg', label: 'Kilos' },
  { value: 'lb', label: 'Libras' },
];
const JOINTS = Object.keys(JOINT) as Joint[];
const SEXES: { value: Sex; label: string }[] = [
  { value: 'male', label: 'Hombre' },
  { value: 'female', label: 'Mujer' },
];
/** Lo de siempre si no tocas nada: tres días de gym, lunes, miércoles y viernes. */
const DEFAULT_GYM = [1, 3, 5];
/** Lo que espera una opción tocada antes de pasar a la siguiente pregunta: que se vea la palomita. */
const ADVANCE_MS = 260;
/** A Hoy: de donde viniste o, si se abrió sola, a la primera pestaña. */
const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function Bienvenida() {
  const styles = useStyles();
  const { scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const [prefs, change] = usePrefs();
  const outbox = useOutbox();
  const userId = useSession().session?.user.id;
  const [step, setStep] = useState(0);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const today = localDate(new Date());
  const bjj = prefs.bjj ?? { days: [], kind: 'mixed' as const };
  const athlete = useAthleteDays();
  // Tu cuerpo: se escribe aquí y se guarda al seguir (lo que no sea un número razonable se ignora).
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState(() => (prefs.athlete.height_cm ? String(prefs.athlete.height_cm) : ''));
  const [born, setBorn] = useState(() => (prefs.athlete.born_year ? String(prefs.athlete.born_year) : ''));
  const gymDays = prefs.gymDays ?? DEFAULT_GYM;

  // Lo que ya duele (si vienes de otra versión), y lo que marques aquí.
  const [cached] = useState(() => (userId ? (readCache<DayData>(dayKey(userId))?.value ?? null) : null));
  const pains = cached ? withPending(cached, outbox.entries).pains : outbox.entries.flatMap((e) => (e.kind === 'pain' && !e.payload.ended_on ? [e.payload] : []));
  const [hurt, setHurt] = useState<Joint[]>(() => pains.filter((p) => p.level >= 2).map((p) => p.joint));

  // Sale una sola vez: si te vas a medias (atrás), no vuelve a abrirse. Lo demás se cambia en Tú.
  useEffect(() => {
    change({ onboarded: true, welcome: WELCOME_VERSION });
  }, [change]);
  // Cada pregunta empieza arriba.
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [step]);

  function toggleHurt(next: Joint[]) {
    for (const j of JOINTS) {
      if (next.includes(j) === hurt.includes(j)) continue;
      putPain(outbox.put, pains.find((p) => p.joint === j), j, next.includes(j) ? 2 : 0, today);
    }
    setHurt(next);
  }

  const advance = () => setTimeout(() => setStep((s) => s + 1), ADVANCE_MS);
  const plan = planSummary({
    goal: prefs.goal,
    gymDays,
    bjjDays: bjj.days,
    experience: prefs.experience,
    place: prefs.place,
    minutes: prefs.minutes,
    pains: hurt,
  });

  const steps: { title: string; help?: string; hero?: boolean; body: ReactNode }[] = [
    {
      title: 'Tu coach de gym, acomodado a tu tapete',
      hero: true,
      body: (
        <View style={styles.intro}>
          <Text style={styles.point}>Cada día te digo qué entrenar: según tu semana, cómo llegas y cuándo ruedas.</Text>
          <Text style={styles.point}>Si algo te duele, lo cambio por un ejercicio que no lo cargue.</Text>
          <Text style={styles.point}>Tú entrenas y anotas. Yo me acuerdo de tus pesos, tus marcas y tu cuerpo.</Text>
          <Muted>Ocho preguntas, un minuto.</Muted>
        </View>
      ),
    },
    {
      title: 'Para qué entrenas',
      help: 'Con esto decido las repeticiones y qué tan duro va cada serie.',
      body: (
        <SelectList
          options={GOAL_OPTIONS}
          value={prefs.goal}
          onChange={(goal) => {
            change({ goal });
            advance();
          }}
        />
      ),
    },
    {
      title: 'Tu semana',
      help: 'Marca lo que haces cada día. Los de gym te digo qué toca; el día antes de rolar, nada pesado de pierna ni de agarre.',
      body: (
        <>
          <WeekPlan gymDays={gymDays} bjjDays={bjj.days} bjjKind={bjj.kind} onChange={(gym, days) => change({ gymDays: gym, bjj: days.length ? { ...bjj, days } : null })} />
          {bjj.days.length > 0 && (
            <>
              <Text style={styles.ask}>Qué haces en jiu jitsu</Text>
              <Choice label="Qué haces en jiu jitsu" options={BJJ_KINDS} value={bjj.kind} onChange={(kind) => change({ bjj: { ...bjj, kind } })} />
            </>
          )}
        </>
      ),
    },
    {
      title: 'Cuánto llevas entrenando',
      help: 'Para no proponerte algo que pide más técnica de la que tienes.',
      body: (
        <SelectList
          options={EXPERIENCE_OPTIONS}
          value={prefs.experience}
          onChange={(experience) => {
            change({ experience });
            advance();
          }}
        />
      ),
    },
    {
      title: 'Dónde entrenas',
      help: 'Solo te salen ejercicios que puedes hacer ahí.',
      body: (
        <SelectList
          options={PLACE_OPTIONS}
          value={prefs.place}
          onChange={(place) => {
            change({ place });
            advance();
          }}
        />
      ),
    },
    {
      title: 'Cuánto tiempo tienes',
      help: 'Lo normal, por sesión. Si un día tienes menos, se lo dices al entrenador.',
      body: <Choice label="Tiempo por sesión" fill options={MINUTES} value={prefs.minutes} onChange={(minutes) => change({ minutes })} />,
    },
    {
      title: 'Algo te duele',
      help: 'Lo que marques no entra en tu rutina hasta que lo quites. Si nada te duele, sigue.',
      body: (
        <>
          <Toggles label="Lo que te duele" options={JOINTS.map((j) => ({ value: j, label: capitalize(JOINT[j].name) }))} value={hurt} onChange={toggleHurt} />
          <Muted>Rolar no diagnostica: si duele fuerte o dura más de una semana, que lo vea un profesional.</Muted>
        </>
      ),
    },
    {
      title: 'Kilos o libras',
      help: 'El peso nuevo empieza en esta unidad. Cada ejercicio puede ir en la otra.',
      body: <Choice label="Unidad del peso" fill options={UNITS} value={prefs.unit} onChange={(unit) => change({ unit })} />,
    },
    {
      title: 'Tu cuerpo',
      help: 'Opcional. Con tu peso te digo cuánto comer cada día según lo que entrenas, y si compites, cómo llegar a tu categoría.',
      body: (
        <>
          <Text style={styles.ask}>Tu peso ({prefs.unit})</Text>
          <Field value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder={prefs.unit === 'kg' ? '75' : '165'} accessibilityLabel={`Tu peso en ${prefs.unit}`} />
          <Text style={styles.ask}>Tu altura (cm)</Text>
          <Field value={height} onChangeText={setHeight} keyboardType="number-pad" placeholder="175" accessibilityLabel="Tu altura en centímetros" />
          <Text style={styles.ask}>Año en que naciste</Text>
          <Field value={born} onChangeText={setBorn} keyboardType="number-pad" placeholder="1998" accessibilityLabel="Año en que naciste" />
          <Text style={styles.ask}>Sexo</Text>
          <Choice label="Sexo" fill options={SEXES} value={prefs.athlete.sex} onChange={(sex) => change({ athlete: { ...prefs.athlete, sex } })} />
          <Muted>Se queda en tu cuenta y no se comparte. Lo cambias en Tú &gt; Atleta.</Muted>
        </>
      ),
    },
    {
      title: plan.title,
      help: 'Lo cambias cuando quieras en Tú.',
      body: (
        // Sobre el fondo de la bienvenida, una tarjeta con relleno: en claro, una blanca no se distingue del fondo.
        <>
          <View style={styles.plan}>
            {plan.lines.map((line, k) => (
              <View key={line}>
                {k > 0 && <View style={styles.planRule} />}
                <Text style={styles.planLine}>{line}</Text>
              </View>
            ))}
          </View>
          {/* Se ofrece una vez, aquí; apagado si no eliges hora. Se cambia en Tú. */}
          <Text style={styles.ask}>Aviso los días de gym</Text>
          <Choice label="Aviso de los días de gym" fill options={REMINDER_QUICK} value={prefs.reminder ?? 0} onChange={(h) => change({ reminder: h || null })} />
        </>
      ),
    },
  ];

  const QUESTIONS = steps.length - 2;
  const last = step === steps.length - 1;
  const now = steps[step]!;
  // Solo la primera lleva persona: las preguntas y el plan caben sin desplazar.
  const near = step === 0 ? 1 : last ? 0.6 : Math.min(1, step / QUESTIONS);
  const pose = 'bjj';
  const wide = Math.min(win.width - 40, Math.max(180, (win.height - insets.top - insets.bottom - 520) * 1.17));

  /** Guarda lo que escribiste en «Tu cuerpo»: solo lo que sea un número razonable. */
  function saveBody() {
    const year = Number(today.slice(0, 4));
    const h = parseNum(height, { int: true });
    const b = parseNum(born, { int: true });
    const w = parseNum(weight);
    change({
      athlete: {
        ...prefs.athlete,
        height_cm: h !== undefined && h >= LIMITS.height_cm[0] && h <= LIMITS.height_cm[1] ? h : prefs.athlete.height_cm,
        born_year: b !== undefined && b >= year - 90 && b <= year - 12 ? b : prefs.athlete.born_year,
      },
    });
    const kg = w === undefined ? null : Math.round(toKg(w, prefs.unit) * 100) / 100;
    if (kg !== null && validWeight(kg)) athlete.putBody(today, { weight_kg: kg });
  }

  function next() {
    if (step === steps.length - 2) saveBody();
    // La semana de siempre cuenta como contestada si pasas por ella sin tocarla: es la que dice tu plan.
    if (step === 2 && !prefs.gymDays) change({ gymDays: DEFAULT_GYM });
    if (!last) return setStep(step + 1);
    // Con hora, pide el permiso y programa el aviso de tus días; sin hora, quita el que hubiera.
    scheduleGymReminders(prefs.gymDays, prefs.reminder);
    leave();
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView ref={scroll} contentContainerStyle={styles.content}>
        {now.hero ? <Persona moving pose={pose} tone={toneOf(near, scheme)} width={wide} belt={prefs.belt} style={styles.hero} /> : null}
        {step > 0 && !last ? (
          <Text style={[styles.count, { color: toneOf(near, scheme).text }]}>
            {step} de {QUESTIONS}
          </Text>
        ) : last ? (
          <Text style={[styles.count, { color: toneOf(near, scheme).text }]}>Tu plan</Text>
        ) : null}
        <Title style={styles.title}>{now.title}</Title>
        {now.help ? <Muted>{now.help}</Muted> : null}
        <View style={styles.body}>{now.body}</View>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.lg) }]}>
        <Button label={step === 0 ? 'Empezar' : last ? 'Listo' : step === steps.length - 2 ? 'Ver mi plan' : 'Siguiente'} tone={toneOf(near, scheme)} onPress={next} />
        <View style={styles.row}>
          {step > 0 && <Button variant="ghost" label="Atrás" onPress={() => setStep(step - 1)} style={styles.half} />}
          {!last && <Button variant="ghost" label="Lo hago después" onPress={() => leave()} style={styles.half} />}
        </View>
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.bg },
  content: { paddingHorizontal: space.xl, paddingTop: space.lg, paddingBottom: space.xl, gap: space.xs },
  hero: { alignSelf: 'center', marginBottom: space.lg },
  count: { ...type.label, paddingTop: space.md },
  title: { ...type.title },
  body: { gap: space.md, paddingTop: space.lg },
  intro: { gap: space.md },
  point: { ...type.body, color: color.text },
  ask: { ...type.label, color: color.text, paddingTop: space.sm },
  plan: { backgroundColor: color.fill, borderRadius: radius.xl, overflow: 'hidden' },
  planRule: { height: hairline, backgroundColor: color.line, marginLeft: space.lg + 2 },
  planLine: { ...type.body, color: color.text, paddingVertical: space.md, paddingHorizontal: space.lg + 2 },
  footer: { paddingHorizontal: space.xl, paddingTop: space.sm, gap: space.xs },
  row: { flexDirection: 'row', gap: space.sm },
  half: { flex: 1, minHeight: 46, paddingHorizontal: space.xs },
}));
