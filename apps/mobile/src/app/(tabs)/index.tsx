// Hoy: qué toca hoy y un botón para empezar. Nada más compite con eso (decisiones 0014 y 0015): arriba la semana en sellos,
// lo pendiente solo si hay algo, la persona del día y su botón. Deslizarla recorre las otras opciones.
// Dos botones más (decisión 0050): «Me duele», que saca de la rutina lo que carga esa zona al momento (0017), y «Cambiar el
// día» (app/entrenador.tsx): cómo llegas, cuánto tiempo tienes, o que lo que propuso no tocaba. El detalle de los dolores y el próximo jiu jitsu viven en Tú.
// Las reglas deciden (packages/core): aquí solo se pintan. Funciona sin señal con lo último guardado y lo del buzón.
import type { Joint } from '@rolar/catalog';
import {
  athleteLook,
  catDay,
  draftTitle,
  activityTitle,
  bjjDefaults,
  bjjToConfirm,
  bodyParts,
  bodyShort,
  BJJ_KIND_NAME,
  capitalize,
  closingLine,
  comebackDue,
  comebackSteps,
  dateOf,
  daysAhead,
  exerciseList,
  foodPlan,
  healthNotice,
  isLeftOpen,
  dayMonth,
  JOINT,
  localDate,
  longDate,
  intentionIdeas,
  matIntention,
  parseBjjNote,
  painToRecheck,
  progressOf,
  relativeDay,
  sickPhase,
  sceneKind,
  rulesetOf,
  sessionFocus,
  techniqueOfWeek,
  thousands,
  matToday,
  trainingToday,
  trainsYoung,
  weekStamps,
  tomorrowShort,
  dayLabel,
  sheetSummary,
  weighInLines,
  weighInsOf,
  weightTrend,
  type Activity,
  type AthleteLook,
  type Belt,
  type DayOption,
  type DayStamp as Day,
  type Draft,
  painSign,
  YOUNG_LINE,
} from '@rolar/core';
import { randomUUID } from 'expo-crypto';
import { router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaFrame, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Ahead } from '@/components/Ahead';
import { Cartel } from '@/components/Cartel';
import { DayStamp } from '@/components/DayStamp';
import { Disc } from '@/components/Disc';
import { Icon } from '@/components/Icon';
import { Persona } from '@/components/Persona';
import { SceneHero } from '@/components/Scene';
import { useTabRoom } from '@/components/TabBar';
import { BottomSheet, Button, Card, Choice, Field, Group, LinkRow, Muted, StatusBand, Toggles, ask, useLargeText } from '@/components/ui';
import { FIGURE_BOX, type Pose } from '@/figures';
import { SCENE_BOX } from '@/figures/scenes';
import { scheduleGymReminders } from '@/lib/notify';
import { endDay, putPain, withCheck } from '@/lib/pains';
import { useAthleteDays } from '@/lib/athlete';
import { useOnAwake } from '@/lib/awake';
import { useBodyEnergy } from '@/lib/body-energy';
import { useCached } from '@/lib/cache';
import { useComebacks } from '@/lib/comebacks';
import { clearDraft, dayKey, readDraft } from '@/lib/draft';
import { contextOf, optionsOf } from '@/lib/day-plan';
import { sheetOnPhone } from '@/lib/day-sheet';
import { sessionParams } from '@/lib/sheet-params';
import { fetchDay, toLogged, withPending, type PainRow, type PendingParse } from '@/lib/history';
import { useIntention } from '@/lib/intention';
import { useMisses } from '@/lib/misses';
import { useTimeToday } from '@/lib/time-today';
import { useDayPart, usePlaceOfToday } from '@/lib/place';
import { useOutbox } from '@/lib/outbox';
import { outboxName, type OutboxKind } from '@/lib/outbox-steps';
import { useKeepsakes, useKeepsakesFrom } from '@/lib/keepsakes';
import { readPrefs, useLook, usePrefs, WELCOME_VERSION } from '@/lib/prefs';
import { sceneFor } from '@/lib/scenes';
import { useSession } from '@/lib/session';
import { useTemplates } from '@/lib/templates';
import { describe, type Upload } from '@/lib/upload-steps';
import { useUploads } from '@/lib/uploads';
import { cartelColors, font, kindTone, makeStyles, posterSize, radius, sceneColors, space, type, useTheme, type Tone } from '@/theme';

/** La hora de un día local como ISO, para anotar algo de ayer sin hora. */
function atLocal(date: string, hour: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d, hour).toISOString();
}

export default function Hoy() {
  const styles = useStyles();
  const { color, scheme, tone } = useTheme();
  const insets = useSafeAreaInsets();
  const room = useTabRoom();
  const { fontScale } = useWindowDimensions();
  const screen = useScreen();
  // En los lugares (decisión 0029), la escena del día va arriba a todo lo ancho y el monito vive en ella.
  const lugares = useLook() === 'lugares';
  const user = useSession().session?.user;
  const userId = user?.id;
  const since = user?.created_at;
  const { pending: queue, finished, retryNow, retry, discard } = useUploads();
  const outbox = useOutbox();
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pick, setPick] = useState(0);
  const routines = useTemplates();
  // Tus preferencias se leen al volver: la bienvenida o Tú las pudieron cambiar.
  const [prefs, change] = usePrefs();
  const [mine, setMine] = useState(prefs);

  // Lo último que se supo se pinta al instante, aunque no haya señal; lo nuevo llega por detrás.
  const day = useCached(userId ? dayKey(userId) : null, fetchDay);
  const load = day.reload;
  const uploading = queue.filter((u) => u.failed_at === null);
  const stuck = queue.filter((u) => u.failed_at !== null);

  // Al volver a esta pantalla o a la app, cuando un audio termina de procesarse o cuando algo del buzón llega a la nube.
  useOnAwake(
    useCallback(() => {
      setNow(Date.now());
      if (userId) setDraft(readDraft(userId));
      if (userId) {
        const p = readPrefs(userId);
        setMine(p);
        // La primera vez, o si la bienvenida cambió desde la que viste: para saber cómo entrenas.
        if (!p.onboarded || p.welcome < WELCOME_VERSION) router.push('/bienvenida');
      }
      if (finished >= 0 && outbox.delivered >= 0) load();
    }, [load, finished, outbox.delivered, userId]),
  );
  // Para que «reintento en 30 s» avance solo.
  useEffect(() => {
    if (!uploading.length) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [uploading.length]);

  async function refresh() {
    setRefreshing(true);
    retryNow();
    await load();
    setRefreshing(false);
  }

  function discardFailed(item: { id: string; kind: OutboxKind }) {
    ask('¿Descartarlo?', `Se borra de este teléfono ${outboxName(item.kind)}. No se puede deshacer.`, 'Descartar', () => outbox.discard(item.id));
  }

  const today = localDate(new Date(now));
  // Tu sueño y tu pulso (Health Connect), si lo conectaste en Tú: llenan «Cómo llegas» si no lo dijiste tú.
  const body = useBodyEnergy(today, !!mine.health);
  const data = useMemo(() => (day.data ? withPending(day.data, outbox.entries) : null), [day.data, outbox.entries]);
  // Tus días fijos de jiu jitsu cuentan como el próximo, salvo que marques otro a mano.
  const ctx = useMemo(() => {
    if (!data) return null;
    // Y tus días de gym (bienvenida o Tú): un día que no es de gym va a descanso.
    return contextOf(data, new Date(now), mine, since, body?.energy ?? null);
  }, [data, now, mine, since, body]);
  // Enfermo no hay clase, ni días que planear, ni intención: solo recuperarte (decisión 0061).
  const ill = !!ctx && sickPhase(mine.sick, ctx.activities, today)?.phase === 'sick';
  const bodySays = body && !data?.energy[today] ? body : null;
  // Si tienes rutinas en tu plan, la que sigue toma el lugar del gym (decisión 0018).
  // Y encima, lo que dijiste hoy con «No me tocaba» (decisión 0044).
  const { misses } = useMisses();
  const { minutes } = useTimeToday(today);
  const options = useMemo(() => {
    if (!ctx || !userId) return [];
    return optionsOf(userId, mine, ctx, { templates: routines.templates, misses, minutes });
  }, [ctx, userId, mine, routines.templates, misses, minutes]);
  // Una señal de alarma o dolor en demasiadas zonas: hoy ni gym ni clase, y nada que distraiga (decisión 0085).
  const stop = !!options[0]?.stop;
  const alarmed = mine.alarm?.day === today && mine.alarm.level === 'now';
  // Si cambia algo de tu día (también desde «Cambiar el día»), se vuelve a lo primero que propone. «Era mucho» o «Muy largo»
  // acomodan la opción que estabas viendo: esa se queda a la vista.
  const dayKeyNow = JSON.stringify([
    ill,
    stop,
    data?.energy[today] ?? null,
    minutes,
    data?.pains.filter((p) => p.level >= 2).map((p) => p.joint) ?? [],
    misses.filter((m) => m.day === today && m.kind === 'other_day').length,
  ]);
  const [seenDay, setSeenDay] = useState(dayKeyNow);
  if (seenDay !== dayKeyNow) {
    setSeenDay(dayKeyNow);
    setPick(0);
  }
  const parts = useMemo(() => (ctx?.activities.length ? bodyParts(ctx.activities, now, ctx.pains) : null), [ctx, now]);
  // Los próximos días, con las mismas reglas (core/ahead.ts).
  const [aheadOpen, setAheadOpen] = useState(false);
  const firstOption = options[0] ?? null;
  const ahead = useMemo(
    () => (ctx && !ill && !stop ? daysAhead({ ctx, marked: data?.nextBjj ?? null, schedule: mine.bjj, todayOption: firstOption, templates: routines.templates }) : []),
    [ctx, ill, stop, data?.nextBjj, mine.bjj, firstOption, routines.templates],
  );
  const notice = ctx && !ill && !stop ? healthNotice({ activities: ctx.activities, pains: ctx.pains, today }) : null;
  const askBjj = ctx && !ill && !stop ? bjjToConfirm(ctx.askBjj ?? null, ctx.activities, today) : null;
  const doneToday = ctx?.activities.filter((a) => dateOf(a) === today) ?? [];
  // Ya fuiste a jiu jitsu y quieres gym también: solo las opciones de gym (vienen suaves, ver recommend).
  const [alsoGym, setAlsoGym] = useState(false);
  const gymOptions = options.filter((o) => o.focus);
  const shownOptions = alsoGym ? gymOptions : options;
  const shown = shownOptions.length ? shownOptions[pick % shownOptions.length]! : null;
  // Lo que te espera en la hoja, antes de abrirla: la arma la misma función que la abre (decisión 0086).
  // Sin useMemo: React Compiler ya la recuerda, y con él se saltaba la pantalla entera.
  const template = shown?.template ? routines.templates.find((t) => t.id === shown.template) : undefined;
  const preview = userId && data && !draft && shown?.focus ? sheetOnPhone({ userId, prefs: mine, misses, data, option: shown, template, now }) : null;
  const summary = preview?.exercises.length ? sheetSummary(preview) : null;
  const matDay = !!ctx && matToday(ctx, options);
  const toReview = data?.toReview ?? [];
  // Lo que toca comer hoy (decisión 0030): la misma cuenta que Comida, con lo que te toca entrenar. Sin peso, nada.
  const athlete = useAthleteDays();
  const weights = useMemo(() => weightTrend(weighInsOf(athlete.days), today), [athlete.days, today]);
  const food = useMemo(() => {
    if (!ctx) return null;
    const training = trainingToday(ctx, options, mine.minutes);
    return foodPlan({ profile: mine.athlete, trend: weights, today, training, tournamentOn: data?.tournamentOn ?? null });
  }, [ctx, options, today, mine.minutes, mine.athlete, weights, data?.tournamentOn]);
  // En campamento, la primera línea del plan del pesaje va bajo la comida.
  const campLine =
    food?.camp && data?.tournamentOn
      ? (weighInLines(food.camp, { unit: mine.unit, tournamentOn: data.tournamentOn, today, ruleset: rulesetOf(mine.athlete) })[0] ?? null)
      : null;

  const plan = { nextBjj: ctx?.nextBjj ?? null, schedule: mine.bjj };
  // Tu intención en el tapete, el día de tu clase y el día antes (core/intention.ts).
  const { chosen, choose } = useIntention();
  const reminder = ctx && !ill && !stop ? matIntention(ctx.activities, plan, mine.belt, today, chosen, mine.techLevels) : null;

  function answerBjj(went: boolean) {
    if (!askBjj) return;
    if (went) {
      const d = bjjDefaults(askBjj.kind);
      const id = randomUUID();
      outbox.put('bjj_session', `bjj:${id}`, {
        id,
        performed_at: atLocal(askBjj.date, 20),
        kind: askBjj.kind,
        duration_min: d.minutes,
        rpe: d.rpe,
        note: null,
      });
    }
    // Si era el que marcaste a mano, se borra; uno que marcaste para después se queda.
    if (data?.nextBjj?.date === askBjj.date) outbox.put('next_bjj', 'next_bjj', { next_bjj_on: null, next_bjj_kind: null });
    // Si era de tus días fijos, ya no se vuelve a preguntar.
    change({ bjjAnswered: askBjj.date });
    setMine((p) => ({ ...p, bjjAnswered: askBjj.date }));
  }

  // Un dolor que anotaste hace días y no has vuelto a confirmar: se pregunta si sigue (el más viejo primero).
  const unsurePain = data ? painToRecheck(data.pains, mine.painChecks, today) : null;

  // Si uno ya bajó, sus ejercicios para volver (decisión 0048). Uno a la vez, y después de lo que haya que contestar.
  const { comebacks, lowered, answer: answerComeback } = useComebacks();
  const back = ctx && !ill && !unsurePain && !askBjj ? comebackDue(comebacks, ctx.pains, today) : null;
  const backSteps = back && ctx ? comebackSteps(back.joint, ctx.pains).length : 0;

  /** Te enfermaste, o ya estás bien. Los avisos de gym callan mientras tanto. */
  function setSick(on: boolean) {
    // El mismo día es que lo tocaste por error (o no era nada): no deja sesiones suaves.
    const sick = on ? { since: today, until: null } : mine.sick && mine.sick.since < today ? { ...mine.sick, until: today } : null;
    change({ sick });
    setMine((p) => ({ ...p, sick }));
    scheduleGymReminders(on ? null : mine.gymDays, on ? null : mine.reminder);
    setPick(0);
  }

  function answerPain(say: 'same' | 'less' | 'gone') {
    if (!unsurePain || !data) return;
    if (say !== 'same') lowered(unsurePain, say === 'less' ? 1 : 0, today);
    if (say === 'less') putPain(outbox.put, unsurePain, unsurePain.joint, 1, today);
    if (say !== 'gone') {
      const painChecks = withCheck(mine.painChecks, unsurePain.id, today, data.pains.map((p) => p.id));
      change({ painChecks });
      setMine((p) => ({ ...p, painChecks }));
    } else {
      // Se quitó en algún momento desde la última vez que se supo: se cierra ese día, sin inventar días de dolor.
      putPain(outbox.put, unsurePain, unsurePain.joint, 0, today, endDay(unsurePain, mine.painChecks, today));
    }
    setPick(0);
  }

  // Con una señal de alarma manda el aviso, aunque ya hayas entrenado (la orina oscura sale después) o haya una sesión abierta.
  const finishedToday = !alarmed && !draft && doneToday.length > 0 && !!data && !alsoGym;

  // El monito de la escena: el del entreno en curso, el de lo que ya hiciste o el de cada opción del día.
  // Hiciste el gym y falta la clase: el día todavía no está listo (decisión 0059).
  const allDone = finishedToday && !matDay;
  const mat = matDay && !alsoGym;
  const gymDone = doneToday.find((a) => a.type === 'gym');
  // Hoy no se entrena (señal de alarma, demasiado dolor, enfermo): descansa, aunque haya una hoja abierta o ya hayas entrenado.
  const resting = ill || stop || alarmed;
  const heroPoses: Pose[] = resting
    ? ['rest']
    : draft
      ? [draft.focus ?? 'push']
      : finishedToday
        ? [gymDone?.type === 'gym' ? (sessionFocus(gymDone.exercises) ?? 'push') : 'bjj']
        : shownOptions.map((o) => poseOf(o, mat));
  const heroAt = resting || draft || finishedToday || !shownOptions.length ? 0 : pick % shownOptions.length;
  // Cómo viene en cada opción: fresco, cargado o con venda (core/look.ts, decisión 0087).
  const started = !!draft || finishedToday;
  const bearings: AthleteLook[] = resting || started ? [athleteLook({ ctx, option: null, resting, started })] : shownOptions.map((o) => athleteLook({ ctx, option: o }));
  const firstPose: Pose | undefined = heroPoses[0];
  // Cuando ya se sabe qué toca: pedirla hace avanzar la vuelta de ese tipo de lugar.
  const place = firstPose ? sceneFor(sceneKind({ mat: !resting && (finishedToday ? !gymDone : mat), gym: firstPose !== 'rest' && firstPose !== 'bjj' }), today) : null;
  const keepsakes = useKeepsakes(userId);
  useKeepsakesFrom(userId, ctx?.activities, today);
  const part = useDayPart();
  usePlaceOfToday(place?.id ?? null);
  const scene = lugares ? place : null;
  const light = scene?.at[part];
  // Entera si cabe; si no, se recorta el cielo para que el botón no quede tan abajo (nunca menos que la fecha y el monito).
  const fullScene = (screen.width * SCENE_BOX.height) / SCENE_BOX.width;
  // Con una pregunta arriba, la escena le hace lugar: si no, el botón principal quedaba detrás de la barra.
  const asks = ill || unsurePain || askBjj || backSteps > 0 ? ASK_ROOM : 0;
  // Lo que va entre la escena y el cartel; sin nada que decir, quedan pegados.
  const hasStatus = Boolean(
    !day.data || day.offline || day.error || stuck.length || outbox.failed.length || toReview.length || uploading.length || ill || unsurePain || askBjj || backSteps > 0,
  );
  const heroHeight = Math.round(Math.min(fullScene, Math.max(screen.height - room - (BELOW_SCENE + (asks || (reminder ? NOTE_ROOM : 0))) * fontScale, insets.top + MIN_SCENE)));
  // Sobre la escena, la hora va del color que más se lee en ella (`dark`, medido al generarla), también en
  // modo oscuro. Al salir, como siempre.
  const onDark = Boolean(lugares && light?.dark);
  useFocusEffect(
    useCallback(() => {
      if (!lugares) return;
      setStatusBarStyle(onDark ? 'light' : 'dark');
      return () => setStatusBarStyle('auto');
    }, [lugares, onDark]),
  );
  // La técnica de BJJ de la semana, de las que tu cinta ya abre en el mapa.
  const week = techniqueOfWeek(mine.belt, today);

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: lugares ? 0 : insets.top + space.lg, paddingBottom: room }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={color.accent} colors={[color.accent]} progressViewOffset={insets.top} />}
      >
        {lugares ? (
          <SceneHero
            scene={scene}
            keepsakes={keepsakes}
            cat={!resting && catDay(today)}
            poses={heroPoses}
            bearings={bearings}
            at={heroAt}
            onAt={setPick}
            belt={mine.belt}
            width={screen.width}
            height={heroHeight}
            clear={insets.top + space.md + 34 * fontScale}
            header={
              <View style={[styles.head, { paddingTop: insets.top + space.md }]}>
                {/* Solo la fecha, en una etiqueta de papel: se lee sobre cualquier escena y no tapa lo que hay en la pared. */}
                <View style={styles.chip}>
                  <Text accessibilityRole="header" accessibilityLabel={`${allDone ? 'Listo' : 'Hoy'}, ${longDate(today)}`} maxFontSizeMultiplier={1.15} style={styles.chipText}>
                    {capitalize(longDate(today))}
                  </Text>
                </View>
              </View>
            }
          />
        ) : (
          <View style={styles.head}>
            <Text style={styles.date}>{capitalize(longDate(today))}</Text>
            <Text accessibilityRole="header" style={styles.large}>
              {allDone ? 'Listo' : 'Hoy'}
            </Text>
            <Week days={weekStamps(ctx?.activities ?? [], plan, today)} onPress={() => setAheadOpen(ahead.length > 0)} />
          </View>
        )}

        {hasStatus && (
          <View style={styles.status}>
            {day.offline && <Muted>Sin conexión: ves lo último que se guardó.</Muted>}
            {day.error && (
              <Card>
                <Text style={styles.cardTitle}>No pude traer tu día</Text>
                <Muted>{day.error}</Muted>
                <Button variant="secondary" label="Reintentar" onPress={refresh} style={styles.small} />
              </Card>
            )}
            {/* La primera vez en este teléfono, con poca señal: antes la pantalla salía vacía. */}
            {!day.data && !day.error && <Muted>Preparando tu día.</Muted>}
            {stuck.length > 0 && <Stuck item={stuck[0]!} more={stuck.length - 1} now={now} onRetry={retry} onDiscard={discard} />}
            {outbox.failed.length > 0 && (
              <Card>
                <Text style={styles.cardTitle}>No se pudo guardar algo</Text>
                <Muted>{capitalize(outboxName(outbox.failed[0]!.kind))} sigue en este teléfono, pero la nube no lo aceptó.</Muted>
                <View style={styles.actions}>
                  <Button label="Reintentar" onPress={() => outbox.retry(outbox.failed[0]!.id)} style={styles.small} />
                  <Button variant="secondary" label="Descartar" onPress={() => discardFailed(outbox.failed[0]!)} style={styles.small} />
                </View>
              </Card>
            )}
            {toReview.length > 0 ? (
              <Review items={toReview} alsoUploading={uploading.length > 0} />
            ) : uploading.length > 0 ? (
              <Card>
                <Text style={styles.cardTitle}>{uploading[0]!.step === 'parse' ? 'Escuchando tu nota' : 'Guardando tu nota'}</Text>
                <Muted>{uploading[0]!.last_error ? describe(uploading[0]!, now) : 'Puedes cerrar la app: el audio ya está guardado en el teléfono.'}</Muted>
                {uploading[0]!.last_error && <Button variant="secondary" label="Reintentar ahora" onPress={retryNow} style={styles.small} />}
              </Card>
            ) : null}
            {ill && (
              <Card>
                <Text style={styles.cardTitle}>¿Ya te sientes bien?</Text>
                <Muted>Cuando estés bien, avísame y volvemos suave.</Muted>
                <View style={styles.actions}>
                  <Button label="Ya estoy bien" onPress={() => setSick(false)} style={styles.small} />
                </View>
              </Card>
            )}
            {!ill && unsurePain && (
              <Card>
                <Text style={styles.cardTitle}>¿Te sigue doliendo {JOINT[unsurePain.joint].the}?</Text>
                <Muted>
                  Lo anotaste el {dayMonth(unsurePain.started_on)}.
                  {unsurePain.level >= 2 ? ` Mientras no digas, la rutina sigue sin lo que ${JOINT[unsurePain.joint].it} carga.` : ''}
                </Muted>
                <View style={styles.actions}>
                  <Button label="Sigue" onPress={() => answerPain('same')} style={styles.small} />
                  {unsurePain.level >= 2 && <Button variant="secondary" label="Ya bajó" onPress={() => answerPain('less')} style={styles.small} />}
                  <Button variant="secondary" label="Ya no" onPress={() => answerPain('gone')} style={styles.small} />
                </View>
              </Card>
            )}
            {back && backSteps > 0 && (
              <Card>
                <Text style={styles.cardTitle}>Para que {JOINT[back.joint].the} vuelva bien</Text>
                <Muted>
                  {backSteps === 1 ? 'Un ejercicio suave' : `${backSteps} ejercicios suaves`}. Una molestia leve está bien; si sube, paras.
                </Muted>
                <View style={styles.actions}>
                  <Button label="Ver ejercicios" onPress={() => router.push({ pathname: '/guia/[tema]', params: { tema: 'volver', zona: back.joint } })} style={styles.small} />
                  <Button variant="secondary" label="Hoy no" onPress={() => answerComeback(back.joint, today, false)} style={styles.small} />
                </View>
              </Card>
            )}
            {askBjj && (
              <Card>
                <Text style={styles.cardTitle}>{capitalize(askBjj.question)}</Text>
                <Muted>{capitalize(BJJ_KIND_NAME[askBjj.kind])}. Se anota con lo típico; lo corriges en Diario.</Muted>
                <View style={styles.actions}>
                  <Button label="Sí" tone={kindTone('bjj', scheme)} onPress={() => answerBjj(true)} style={styles.small} />
                  <Button variant="secondary" label="No fui" onPress={() => answerBjj(false)} style={styles.small} />
                </View>
              </Card>
            )}
          </View>
        )}

        {draft && !alarmed ? (
          <InProgress
            draft={draft}
            pose={firstPose ?? 'push'}
            bearing={bearings[0]}
            tone={tone}
            hero={!lugares}
            left={isLeftOpen(draft, now) ? relativeDay(localDate(new Date(draft.started_at)), today) : null}
            onDrop={() => {
              if (userId) clearDraft(userId);
              setDraft(null);
            }}
          />
        ) : finishedToday ? (
          <Finished
            done={doneToday}
            pose={firstPose ?? 'push'}
            bearing={bearings[0]}
            closing={closingLine(data.gym.map(toLogged))}
            exercises={exerciseList(data.gym.filter((g) => localDate(new Date(g.performed_at)) === today).flatMap((g) => g.gym_exercises.map((e) => e.exercise_id)))}
            tone={tone}
            belt={mine.belt}
            hero={!lugares}
            reminder={reminder}
            // Hay quien hace técnica en la mañana y pesas en la tarde: el gym sigue a un toque, en suave.
            tomorrow={tomorrowShort(ahead)}
            classLeft={matDay}
            onGym={
              !doneToday.some((a) => a.type === 'gym') && gymOptions.length > 0
                ? () => {
                    setPick(0);
                    setAlsoGym(true);
                  }
                : null
            }
          />
        ) : shown ? (
          <Today
            options={shownOptions}
            bearings={bearings}
            at={pick % shownOptions.length}
            onAt={setPick}
            matDay={matDay && !alsoGym}
            belt={mine.belt}
            hero={!lugares}
            asking={asks > 0}
            notice={notice}
            summary={summary}
            // Una cosa a la vez: con una pregunta arriba, la intención espera.
            reminder={asks ? null : reminder}
            ideas={reminder && ctx ? intentionIdeas(ctx.activities, mine.belt, today, mine.techLevels) : []}
            onIntention={choose}
            sheet={mine.mode === 'sheet'}
            young={trainsYoung(mine.athlete.born_year, today)}
            help={alarmed}
            bodyNote={bodySays?.reason ?? null}
            pains={data?.pains ?? []}
            onSick={ill ? null : () => setSick(true)}
            onPain={(joint, on) => {
              // «Duele» aparta lo que carga esa zona; la recomendación se rehace con el buzón encima, al momento.
              const row = data?.pains.find((p) => p.joint === joint);
              lowered(row, on ? 2 : 0, today);
              putPain(outbox.put, row, joint, on ? 2 : 0, today, row ? endDay(row, mine.painChecks, today) : today);
            }}
          />
        ) : null}

        {/* En los lugares, la semana va después del cartel: así queda pegado a la escena (decisión 0067). */}
        {lugares && (
          <View style={styles.weekBelow}>
            <Week days={weekStamps(ctx?.activities ?? [], plan, today)} onPress={() => setAheadOpen(ahead.length > 0)} />
          </View>
        )}
        {!draft && (
          <View style={styles.routines}>
            <Group>
              {ahead.length > 0 && <LinkRow label="Mañana" value={tomorrowShort(ahead)} onPress={() => setAheadOpen(ahead.length > 0)} />}
              <LinkRow label="Técnica de la semana" value={week.technique.name} onPress={() => router.push({ pathname: '/tecnica/[id]', params: { id: week.technique.id } })} />
              {parts && <LinkRow label="Cómo estás" value={bodyShort(parts)} onPress={() => router.push({ pathname: '/diario', params: { ver: String(Date.now()) } })} />}
              <LinkRow
                label="Tus rutinas"
                value={routineCount(routines.templates.filter((t) => t.in_plan).length, routines.templates.length)}
                onPress={() => router.push('/rutinas')}
              />
              {/* Solo si ya te pesaste: la comida es ayuda, no se le pide a quien no la usa (decisión 0030). */}
              {food && (
                <LinkRow label="Comida de hoy" value={`${thousands(food.targets.kcal)} kcal`} onPress={() => router.push('/comida')} />
              )}
            </Group>
            {campLine && <Muted style={styles.campLine}>{campLine}</Muted>}
          </View>
        )}
      </ScrollView>
      <Ahead
        visible={aheadOpen}
        days={ahead}
        activities={ctx?.activities ?? []}
        plan={plan}
        today={today}
        noGymDays={!mine.gymDays?.length}
        onGymDays={() => {
          setAheadOpen(false);
          router.push('/tu');
        }}
        onClose={() => setAheadOpen(false)}
      />
      <StatusBand color={lugares ? (light?.top ?? sceneColors.paper) : color.bg} />
    </View>
  );
}

/**
 * El tamaño de la pantalla. Al abrir, useWindowDimensions a veces da la altura sin las barras del sistema y la escena salía
 * recortada (lo encontró el recorrido, 24-dic); la medida de react-native-safe-area-context puede llegar en cero (en la web,
 * una pestaña que no se había abierto). Ninguna se pasa: vale la mayor.
 */
function useScreen() {
  const { width, height } = useWindowDimensions();
  const frame = useSafeAreaFrame();
  return { width, height: Math.max(height, frame.height) };
}

/** El ancho de la persona: lo que dé la pantalla sin que el botón principal se vaya debajo de la barra. */
function useHero(extra = 0) {
  const { width, height } = useScreen();
  const insets = useSafeAreaInsets();
  // Lo demás de Hoy: encabezado y semana, textos, botones y barra (`extra`: lo del tapete, si sale).
  const room = height - insets.top - insets.bottom - 564 - extra;
  const tall = Math.max(190, Math.min((width * FIGURE_BOX.height) / FIGURE_BOX.width, room));
  return { page: width, tall, wide: (tall * FIGURE_BOX.width) / FIGURE_BOX.height };
}

const JOINTS = Object.keys(JOINT) as Joint[];

/** «27/11». */
/** Lo que va debajo de la escena de los lugares (semana, título, por qué y botones), para que el botón no se esconda. */
const BELOW_SCENE = 402;
/** Lo que se achica la escena cuando hay una tarjeta que contestar. */
const ASK_ROOM = 76;
/** Lo que ocupa la intención de la clase. */
const NOTE_ROOM = 52;
/** Lo mínimo de escena debajo de la barra de estado: el «Hoy» y el monito. */
const MIN_SCENE = 150;

/** «3 en tu plan», «2 guardadas» o «Arma la tuya». */
const routineCount = (inPlan: number, all: number) =>
  inPlan ? `${inPlan} en tu plan` : all ? `${all} ${all === 1 ? 'guardada' : 'guardadas'}` : 'Arma la tuya';

/** La pose de una opción. En día de jiu jitsu, el «descanso» son los dos agarrados. */
const poseOf = (o: DayOption, matDay: boolean): Pose => o.focus ?? (matDay ? 'bjj' : 'rest');

/**
 * Lo que toca hoy: la persona, el título, por qué, y el botón para empezar. Deslizar (o tocar los puntos) recorre las
 * demás opciones. El aviso de salud (si hay) va como una razón más.
 */
function Today({
  options,
  bearings,
  at,
  onAt,
  matDay,
  belt,
  hero,
  asking,
  summary,
  notice,
  reminder,
  ideas,
  onIntention,
  bodyNote,
  sheet,
  young,
  help,
  pains,
  onPain,
  onSick,
}: {
  options: DayOption[];
  /** Cómo viene tu Atleta en cada una. */
  bearings: AthleteLook[];
  at: number;
  onAt: (n: number) => void;
  matDay: boolean;
  belt: Belt;
  /** El monito y su disco van aquí; en los lugares, la escena de arriba ya lo trae y el título va en letra de póster. */
  hero: boolean;
  /** Hay una pregunta arriba: el disco le hace lugar. */
  asking: boolean;
  notice: string | null;
  /** «5 ejercicios, unos 35 min», de la hoja de esta opción. */
  summary: string | null;
  /** Lo de la próxima en el tapete, hoy o mañana. */
  reminder: Reminder | null;
  /** De qué escoger la intención de la clase. */
  ideas: string[];
  onIntention: (text: string) => void;
  /** Lo que dice tu cuerpo (Health Connect), si no dijiste cómo llegas. */
  bodyNote: string | null;
  sheet: boolean;
  /** Menor de edad: con quién entrenar. */
  young: boolean;
  /** Contaste una señal de alarma: a quién llamar queda a un toque. */
  help: boolean;
  /** Lo que duele ahora (con el buzón encima). */
  pains: PainRow[];
  onPain: (joint: Joint, on: boolean) => void;
  /** «Me enfermé». Null si ya lo dijiste. */
  onSick: (() => void) | null;
}) {
  const styles = useStyles();
  const { tone } = useTheme();
  const { width } = useScreen();
  const size = useHero((reminder ? 52 : 0) + (bodyNote ? 52 : 0) + (asking ? 150 : 0));
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  const [hurting, setHurting] = useState(false);
  const large = useLargeText();
  const [aiming, setAiming] = useState(false);
  // Solo «Duele» o «Fuerte» apartan ejercicios; una molestia se ve en Dolores.
  const hurt = pains.filter((p) => p.level >= 2).map((p) => p.joint);
  // Sin `hurt[0]!`: el compilador de React puede evaluarlo antes de la condición (ya tumbó Diario una vez).
  const firstHurt: Joint | undefined = hurt[0];
  const hurtLabel = hurt.length > 1 ? `${hurt.length} zonas` : firstHurt ? capitalize(JOINT[firstHurt].name) : 'Me duele';
  const option = options[at]!;
  const pose = poseOf(option, matDay);
  const label = dayLabel(option);
  const title = pose === 'bjj' ? 'Jiu jitsu' : option.title;

  // Si cambia lo que toca (cómo llegas, algo nuevo anotado), la persona vuelve a la primera.
  useEffect(() => {
    pager.current?.scrollTo({ x: at * size.page, animated: true });
  }, [at, size.page]);

  return (
    <View>
      {hero && (
        <ScrollView
          ref={pager}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEnabled={options.length > 1}
          onMomentumScrollEnd={(e) => onAt(Math.max(0, Math.min(options.length - 1, Math.round(e.nativeEvent.contentOffset.x / size.page))))}
        >
          {options.map((o, k) => (
            <View key={o.template ?? (o.whole ? 'todo' : o.focus) ?? 'descanso'} style={[styles.page, { width: size.page }]}>
              <Persona moving={k === at} bearing={bearings[k]} pose={poseOf(o, matDay)} tone={tone} width={size.wide} belt={belt} />
            </View>
          ))}
        </ScrollView>
      )}

      <Cartel tone={tone} style={hero && styles.cartelLoose}>
        <View style={styles.labelRow}>
          <Text style={styles.kicker}>{label}</Text>
          {options.length > 1 && (
            <Pressable accessibilityRole="button" accessibilityLabel="Otra opción" hitSlop={20} onPress={() => onAt((at + 1) % options.length)} style={styles.dots}>
              {options.map((o, k) => (
                <View key={o.template ?? (o.whole ? 'todo' : o.focus) ?? 'descanso'} style={[styles.dot, k === at && styles.dotOn]} />
              ))}
            </Pressable>
          )}
        </View>
        <Text
          accessibilityRole="header"
          // Ya es enorme: con letra grande no crece más, para que el botón siga a la vista en un teléfono chico.
          maxFontSizeMultiplier={1}
          style={[styles.poster, posterSize(title, width - space.xl * 2)]}
        >
          {title}
        </Text>
        {option.reasons.length > 0 && <Text style={styles.reason}>{option.reasons.join(' ')}</Text>}
        {summary && option.focus && <Text style={styles.summary}>{summary}</Text>}
        {young && option.focus && <Text style={styles.reason}>{YOUNG_LINE}</Text>}
        {notice && <Text style={styles.notice}>{notice}</Text>}
        {bodyNote && <MatNote label="Según Health Connect" text={bodyNote} />}
        {reminder && (
          <MatNote label={reminder.when === 'today' ? 'Tu intención de hoy' : 'Mañana en el tapete'} text={reminder.text} onPress={() => setAiming(true)} />
        )}

        <View style={styles.todayActions}>
          {option.focus ? (
            <Button
              cartel
              label={sheet ? 'Ver la hoja' : 'Empezar entreno'}
              tone={tone}
              onPress={() =>
                router.push({
                  pathname: '/entreno',
                  params: sessionParams(option),
                })
              }
            />
          ) : help ? (
            <Button cartel label="A quién llamar" tone={tone} onPress={() => router.push('/entrenador')} />
          ) : pose === 'bjj' ? (
            <Button cartel label="Anotar jiu jitsu" tone={tone} onPress={() => router.push({ pathname: '/jiu-jitsu', params: { modo: 'anotar' } })} />
          ) : null}
          <View style={[styles.pills, large && styles.stack]}>
            {/* Me duele: un toque y lo que carga esa zona sale de la rutina. Lo que define a Rolar. */}
            <Button
              cartel
              variant="secondary"
              icon="hurt"
              label={hurtLabel}
              onPress={() => setHurting(true)}
              style={[styles.pill, large && styles.pillFull]}
            />
            <Button
              cartel
              variant="secondary"
              icon="updown"
              label="Cambiar el día"
              onPress={() => router.push({ pathname: '/entrenador', params: { propuso: JSON.stringify(option) } })}
              style={[styles.pill, large ? styles.pillFull : styles.pillWide]}
            />
          </View>
        </View>
      </Cartel>

      {reminder && <Aim visible={aiming} text={reminder.text} ideas={ideas} onChoose={onIntention} onClose={() => setAiming(false)} />}
      <BottomSheet visible={hurting} title="Qué te duele" onClose={() => setHurting(false)}>
        <Toggles
          label="Lo que te duele"
          options={JOINTS.map((j) => ({ value: j, label: capitalize(JOINT[j].name) }))}
          value={hurt}
          onChange={(next) => {
            for (const j of JOINTS) if (next.includes(j) !== hurt.includes(j)) onPain(j, next.includes(j));
          }}
        />
        {[...new Set(hurt.map(painSign))].map((sign) => sign && <Muted key={sign} style={styles.hurtSign}>{sign}</Muted>)}
        <Muted style={styles.hurtNote}>
          Lo que marques sale de la rutina hasta que lo quites. {hurt.some(painSign) ? 'Rolar no diagnostica.' : 'Rolar no diagnostica: si duele fuerte o dura más de una semana, que lo vea un profesional.'}
        </Muted>
        <Button label="Listo" onPress={() => setHurting(false)} />
        {onSick && (
          <Button
            variant="secondary"
            label="Me enfermé"
            onPress={() => {
              setHurting(false);
              onSick();
            }}
          />
        )}
      </BottomSheet>
    </View>
  );
}

/** Un entreno empezado y sin guardar. «Seguir» va en la barra (components/TabBar.tsx), en cualquier pestaña. */
function InProgress({ draft, pose, bearing, tone, hero, left, onDrop }: { draft: Draft; /** La del monito: descansa si hoy no se entrena. */ pose: Pose; bearing?: AthleteLook; tone: Tone; hero: boolean; /** «ayer», si se quedó abierto de otro día. */ left: string | null; onDrop: () => void }) {
  const styles = useStyles();
  const size = useHero();
  const p = progressOf(draft);
  return (
    <View>
      {hero && (
        <View style={styles.page}>
          <Persona pose={pose} bearing={bearing} tone={tone} moving width={size.wide} />
        </View>
      )}
      <Cartel tone={tone} style={hero && styles.cartelLoose}>
        <Text style={styles.kicker}>{left ? 'Se quedó sin guardar' : draft.source === 'manual' ? 'Sesión escrita a mano' : 'Entreno en curso'}</Text>
        <Text accessibilityRole="header" style={styles.title}>
          {draftTitle(draft) ?? (exerciseList(draft.log.exercises.map((e) => e.exercise_id)) || 'Sin ejercicios aún')}
        </Text>
        {left ? (
          <>
            <Text style={styles.reason}>¿Lo hiciste {left}? Si sí, revísalo y guárdalo: queda en ese día.</Text>
            <View style={styles.todayActions}>
              <Button cartel label="Sí, revisarlo" tone={tone} onPress={() => router.push('/entreno')} />
              <Button cartel variant="secondary" label={p.done > 0 || draft.source === 'manual' ? 'Descartarlo' : 'No lo hice'} onPress={p.done > 0 || draft.source === 'manual' ? () => ask('¿Descartar este entreno?', 'Se borra lo que marcaste.', 'Descartar', onDrop) : onDrop} />
            </View>
          </>
        ) : draft.source === 'guided' ? (
          <Text style={styles.reason}>
            {p.done} de {p.total} series.
          </Text>
        ) : null}
      </Cartel>
    </View>
  );
}

/** Ya entrenaste: el disco se cierra con la persona adentro y queda una línea, no un reporte. */
function Finished({
  done,
  pose,
  bearing,
  closing,
  exercises,
  tone,
  belt,
  hero,
  reminder,
  tomorrow,
  classLeft,
  onGym,
}: {
  done: Activity[];
  pose: Pose;
  bearing?: AthleteLook;
  closing: string | null;
  exercises: string;
  tone: Tone;
  belt: Belt;
  /** Como en Today: en los lugares, el monito ya está en la escena de arriba. */
  hero: boolean;
  reminder: Reminder | null;
  /** Lo que viene mañana, en pocas palabras. */
  tomorrow: string;
  /** Hoy todavía falta el jiu jitsu. */
  classLeft: boolean;
  onGym: (() => void) | null;
}) {
  const styles = useStyles();
  const size = useHero();
  const gym = done.find((a) => a.type === 'gym');
  const mats = done.filter((a) => a.type === 'bjj');
  const look = useLook();
  // Lo que anotaste hoy para la próxima; si mañana hay clase, lo dice así.
  const next = reminder?.when === 'tomorrow' ? null : mats.map((a) => (a.type === 'bjj' ? parseBjjNote(a.note).next : '')).find(Boolean);
  const disc = size.tall * 0.94;
  const wide = disc * 0.85;
  return (
    <View>
      {hero && (
        <View style={styles.page}>
          {gym?.type === 'gym' && look === 'emblema' ? (
            // En emblema, el monito sellado en el disco; en atardecer, en su disco con el sol.
            <View style={[styles.sealed, { width: disc, height: disc }]}>
              <Disc size={disc} tone={tone} style={styles.sealedDisc} />
              <Persona pose={pose} bearing={bearing} tone={tone} width={wide} ghost />
            </View>
          ) : gym?.type === 'gym' ? (
            <Persona pose={pose} bearing={bearing} tone={tone} moving width={size.wide} />
          ) : (
            <Persona pose={pose} bearing={bearing} tone={tone} width={size.wide} belt={belt} />
          )}
        </View>
      )}
      <Cartel tone={tone} style={hero && styles.cartelLoose}>
        {!classLeft && <Text style={styles.kicker}>Listo</Text>}
        {gym ? <Text style={styles.closing}>{closing}</Text> : null}
        {gym && exercises ? <Text style={styles.reason}>{exercises}</Text> : null}
        {mats.map((a, k) => (
          <Text key={k} style={gym ? styles.label : styles.title}>
            {activityTitle(a)}
          </Text>
        ))}
        {reminder?.when === 'tomorrow' ? (
          <MatNote label="Mañana en el tapete" text={reminder.text} />
        ) : next ? (
          <MatNote label="Para la próxima" text={next} />
        ) : null}
        <Text style={styles.reason}>{classLeft ? 'Falta el jiu jitsu de hoy: come algo y llega fresco.' : tomorrow ? `Descansa bien. Mañana: ${tomorrow.charAt(0).toLowerCase()}${tomorrow.slice(1)}.` : 'Descansa bien.'}</Text>
        {onGym && <Button cartel variant="secondary" label="Entrenar gym también" onPress={onGym} style={styles.also} />}
      </Cartel>
    </View>
  );
}

type Reminder = { when: 'today' | 'tomorrow'; text: string };

/** Cambiar la intención: una de las propuestas, a un toque, o con tus palabras. */
function Aim({ visible, text, ideas, onChoose, onClose }: { visible: boolean; text: string; ideas: string[]; onChoose: (text: string) => void; onClose: () => void }) {
  const styles = useStyles();
  const [own, setOwn] = useState('');
  const pick = (t: string) => {
    onChoose(t);
    setOwn('');
    onClose();
  };
  return (
    <BottomSheet visible={visible} title="Qué vas a trabajar" onClose={onClose}>
      <Choice label="Intención" options={ideas.map((t) => ({ value: t, label: capitalize(t) }))} value={text} onChange={pick} />
      <Field placeholder="O con tus palabras" value={own} onChangeText={setOwn} maxLength={120} accessibilityLabel="Tu intención" returnKeyType="done" style={styles.aimOwn} />
      <Muted style={styles.hurtNote}>Una sola por clase. Al anotarla dices si la trabajaste.</Muted>
      <Button label="Listo" onPress={() => (own.trim() ? pick(own) : onClose())} />
    </BottomSheet>
  );
}

/** Una nota corta: una etiqueta y tus palabras, sobre el cartel. Con `onPress`, se toca para cambiarla. */
function MatNote({ label, text, onPress }: { label: string; text: string; onPress?: () => void }) {
  const styles = useStyles();
  return (
    <Pressable
      style={styles.matNote}
      // Son dos renglones: solos no llegan a 44.
      hitSlop={{ top: space.xs, bottom: space.xs }}
      disabled={!onPress}
      onPress={onPress}
      accessible
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={`${label}: ${text}`}
      {...(onPress && { accessibilityHint: 'Toca para cambiarla' })}
    >
      <Text style={styles.matNoteLabel}>
        {label.toUpperCase()}
        {onPress ? ' · CAMBIAR' : ''}
      </Text>
      <Text style={styles.matNoteText}>
        {capitalize(text)}
        {/[.!?]$/.test(text) ? '' : '.'}
      </Text>
    </Pressable>
  );
}

/** La semana de lunes a domingo en sellos. Al tocarla, lo que viene. */
function Week({ days, onPress }: { days: Day[]; onPress: () => void }) {
  const styles = useStyles();
  const { color, scheme } = useTheme();
  const gym = days.filter((d) => d.done === 'gym').length;
  const mats = days.filter((d) => d.done === 'bjj').length;
  const said = [gym && `${gym} de gym`, mats && `${mats} de jiu jitsu`].filter(Boolean).join(' y ');
  return (
    <Pressable
      style={styles.week}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={said ? `Esta semana: ${said}` : 'Esta semana aún no entrenas'}
      accessibilityHint="Ver lo que viene"
    >
      {days.map((d) => (
        <View key={d.date} style={styles.weekDay}>
          <Text style={[styles.letter, { color: d.today ? kindTone(d.planned ? 'bjj' : 'gym', scheme).text : color.muted }]}>{d.letter}</Text>
          <DayStamp day={d} size={40} />
        </View>
      ))}
    </Pressable>
  );
}

/** Un audio que se dejó de intentar: qué pasó y qué hacer. Nunca se borra sin preguntar. */
function Stuck({
  item,
  more,
  now,
  onRetry,
  onDiscard,
}: {
  item: Upload;
  more: number;
  now: number;
  onRetry: (id: string) => void;
  onDiscard: (id: string) => void;
}) {
  const styles = useStyles();
  function confirmDiscard() {
    ask('¿Descartar esta nota?', 'Se borra el audio del teléfono. Si quieres, anota la sesión a mano después.', 'Descartar', () => onDiscard(item.id));
  }
  return (
    <Card>
      <Text style={styles.cardTitle}>No se pudo enviar tu nota</Text>
      <Muted>{describe(item, now)}</Muted>
      {more > 0 && <Muted>Y {more === 1 ? 'otra más' : `${more} más`}.</Muted>}
      <View style={styles.actions}>
        <Button label="Reintentar" onPress={() => onRetry(item.id)} style={styles.small} />
        <Button variant="secondary" label="Descartar" onPress={confirmDiscard} style={styles.small} />
      </View>
    </Card>
  );
}

/** Lo que falta revisar: lleva al más reciente. */
function Review({ items, alsoUploading }: { items: PendingParse[]; alsoUploading: boolean }) {
  const styles = useStyles();
  const { color } = useTheme();
  const first = items[0]!;
  const n = first.log_json?.exercises.length ?? 0;
  const title = !first.log_json ? 'No te entendí esta vez' : items.length > 1 ? `Tienes ${items.length} sesiones por revisar` : 'Tu sesión está lista';
  const detail = !first.log_json
    ? 'Captúrala a mano; el audio quedó guardado.'
    : `${n} ${n === 1 ? 'ejercicio' : 'ejercicios'}. Revísala y guárdala.`;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/confirmar/[id]', params: { id: first.id } })}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Card style={styles.review}>
        <View style={styles.reviewText}>
          <Text style={styles.cardTitle}>{title}</Text>
          <Muted>{detail}</Muted>
          {alsoUploading && <Muted>Y otra nota en camino.</Muted>}
        </View>
        <Icon name="right" color={color.faint} size={18} width={2.4} />
      </Card>
    </Pressable>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.bg },
  content: { flexGrow: 1 },
  head: { paddingHorizontal: space.xl },
  date: { ...type.label, color: color.muted },
  large: { ...type.large, color: color.text },
  chip: { alignSelf: 'flex-start', marginLeft: -space.xs, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 6, backgroundColor: cartelColors.paper },
  chipText: { ...type.caption, fontSize: 13, lineHeight: 17, color: sceneColors.ink },
  kicker: { ...type.kicker, color: cartelColors.soft },
  poster: { ...type.poster, color: cartelColors.paper, marginTop: 2 },
  weekBelow: { paddingHorizontal: space.xl, paddingTop: space.sm },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.sm, marginHorizontal: -2 },
  weekDay: { alignItems: 'center', gap: 5 },
  letter: { ...type.caption },
  status: { paddingHorizontal: space.lg, gap: space.md, paddingVertical: space.lg },
  error: { ...type.sub, color: color.danger },
  cardTitle: { ...type.headline, color: color.text },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.xs },
  small: { minHeight: 44, paddingHorizontal: space.lg + 2 },
  pressed: { opacity: 0.7 },
  review: { flexDirection: 'row', alignItems: 'center' },
  reviewText: { flex: 1, gap: 2 },
  page: { alignItems: 'center', justifyContent: 'flex-end' },
  // Atardecer y Emblema: el monito va en su disco, y el cartel, un poco más abajo.
  cartelLoose: { marginTop: space.md },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 24 },
  label: { ...type.label, color: cartelColors.soft, marginTop: 3 },
  // El dedo necesita alto: el margen negativo lo da sin mover el renglón.
  dots: { paddingVertical: space.lg, marginVertical: -space.lg, flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: cartelColors.dot },
  dotOn: { width: 18, backgroundColor: cartelColors.paper },
  title: { ...type.title, color: cartelColors.paper },
  reason: { ...type.callout, color: cartelColors.soft, marginTop: 3 },
  summary: { ...type.sub, fontFamily: font.bold, color: cartelColors.paper, marginTop: space.sm },
  notice: { ...type.sub, fontFamily: font.bold, color: cartelColors.paper, marginTop: space.sm },
  matNote: { marginTop: space.md, gap: 2 },
  matNoteLabel: { ...type.caption, color: cartelColors.soft, letterSpacing: 1.2 },
  matNoteText: { ...type.callout, color: cartelColors.paper },
  todayActions: { gap: space.sm, marginTop: space.lg },
  pills: { flexDirection: 'row', gap: space.sm },
  aimOwn: { marginTop: space.md },
  hurtNote: { paddingTop: space.md, paddingBottom: space.md },
  hurtSign: { color: color.text },
  pill: { flex: 1, minHeight: 46, paddingHorizontal: space.md },
  // Su nombre es más largo: en un teléfono chico se partía en dos líneas.
  pillWide: { flex: 1.35, paddingHorizontal: space.sm },
  // Con letra grande, uno debajo del otro: lado a lado se partían en dos líneas.
  stack: { flexDirection: 'column' },
  pillFull: { flex: 0 },
  sealed: { alignItems: 'center', justifyContent: 'center', marginTop: space.md },
  sealedDisc: { position: 'absolute' },
  closing: { ...type.heading, color: cartelColors.paper, marginTop: space.sm },
  also: { marginTop: space.lg },
  routines: { paddingHorizontal: space.lg, paddingTop: space.xl + space.xs },
  campLine: { paddingHorizontal: space.lg, paddingTop: space.sm },
}));
