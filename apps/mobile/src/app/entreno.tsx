// Entreno: la rutina del día que se va marcando en el gym, o una sesión escrita a mano. También corrige una sesión
// guiada o escrita que ya se guardó. Cada cambio se guarda en el teléfono (lib/draft.ts): cerrar la app no pierde nada.
// Al terminar, la sesión va al buzón de salida y sube cuando haya señal (docs/decisions/0010).
//   /entreno?focus=push&suave=0   la rutina que toca hoy; los demás parámetros, en lib/sheet-params.ts
//   /entreno?modo=manual          escribirla a mano
//   /entreno?sesion=<id>          corregir una ya guardada
//   /entreno                      seguir la que está en curso
import {
  barPlates,
  begin,
  isLeftOpen,
  isUnderway,
  isUntouched,
  relativeDay,
  sessionTime,
  sheetSummary,
  hintOf,
  draftTitle,
  applySpoken,
  avoidedJoints,
  clock,
  corrected,
  draftAddExercise,
  draftAddPlanned,
  draftAddSet,
  draftApplyHint,
  draftFromRoutine,
  draftFromSession,
  draftMove,
  draftRemoveExercise,
  draftRemoveSet,
  draftReplaceExercise,
  draftSwap,
  draftSwapOut,
  draftSetFeel,
  draftToggleSuperset,
  draftToLog,
  draftUpdateSession,
  emptyDraft,
  excludedIds,
  exerciseName,
  feelOf,
  canFeel,
  intensityOf,
  JOINT,
  jointsOf,
  linkedToNext,
  localDate,
  lockScreen,
  FULL_LIST,
  keepSession,
  markAllDone,
  marksSets,
  nextPending,
  nextSet,
  parseSpokenSet,
  painStops,
  planWith,
  recentExercises,
  progressionVerb,
  progressOf,
  rampFor,
  replacementFor,
  restsAfter,
  restSeconds,
  sessionClock,
  sessionFocus,
  sessionTitle,
  setPerSide,
  setUnit,
  summarizeSets,
  swapsText,
  hasStarted,
  reopened,
  draftFillWeight,
  draftTypeSet,
  lackingWeight,
  spareSet,
  MIN_TIMED_MINUTES,
  startCorrecting,
  stopCorrecting,
  tiredNote,
  toggleDone,
  trainsYoung,
  FRESH,
  wrapsOf,
  YOUNG_LINE,
  type Draft,
  type Filling,
  type FullSets,
  type Swap,
  type GymActivity,
} from '@rolar/core';
import type { Joint } from '@rolar/catalog';
import { randomUUID } from 'expo-crypto';
import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ScrollView, Text, View, type LayoutRectangle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Begin } from '@/components/Begin';
import { Cartel } from '@/components/Cartel';
import { ExerciseActions, type Arrange, type ExerciseAction } from '@/components/ExerciseActions';
import { ExercisePicker } from '@/components/ExercisePicker';
import { FocusSet } from '@/components/FocusSet';
import { FromToday } from '@/components/FromToday';
import type { Anchor } from '@/components/Menu';
import { Persona } from '@/components/Persona';
import { Plates } from '@/components/PlateBar';
import { NumberSheet, type NumberAsk } from '@/components/NumberSheet';
import { MAX_WEIGHT, WEIGHT_HELP, WeightAsk, weightUnit } from '@/components/WeightAsk';
import { Sheet, SheetRow } from '@/components/Sheet';
import { ExerciseLine, SessionFields } from '@/components/LogEditor';
import { ask, askDelete, Button, Group, LinkRow, Muted, RoundButton, Rule, SectionTitle, useLargeText } from '@/components/ui';
import { readCache } from '@/lib/cache';
import { sheetOnPhone } from '@/lib/day-sheet';
import { useDictation } from '@/lib/dictation';
import { optionOf, type SheetParams } from '@/lib/sheet-params';
import { gymOnPhone } from '@/lib/day-plan';
import { clearDraft, dayKey, historyKey, readDraft, saveDraft } from '@/lib/draft';
import { logOf, painsOf, withPending, type DayData, type HistoryData, type OutboxEntry, type PainRow } from '@/lib/history';
import { rememberSheet } from '@/lib/keep';
import { useExerciseNotes } from '@/lib/exercise-notes';
import { useExercisePrefs } from '@/lib/exercise-prefs';
import { hideWorkout, showWorkout } from '@/lib/notify';
import { readMisses } from '@/lib/misses';
import { useOutbox } from '@/lib/outbox';
import { putPain } from '@/lib/pains';
import { readPrefs, routineProfile, usePrefs } from '@/lib/prefs';
import { useRestTimer } from '@/lib/rest-timer';
import { useSession } from '@/lib/session';
import { useStatusBar } from '@/lib/status-bar';
import { markTemplateUsed, readTemplates, useTemplates } from '@/lib/templates';
import { cartelColors, GymLight, makeStyles, radius, space, type, useTheme } from '@/theme';

type Picking = { kind: 'add' } | { kind: 'replace'; exercise: number } | null;

/** Palabras que ayudan al dictado a acertar. Fuera del componente: si cambiara en cada render, la escucha se reiniciaría. */
const SET_WORDS = ['kilos', 'libras', 'repeticiones', 'segundos', 'al fallo', 'igual', 'saltar', 'deshacer', 'con', 'por'];

type Params = SheetParams & { modo?: string; sesion?: string; desde?: string };

/** El entreno con que abre la pantalla. Null si se pidió corregir una sesión que no está en el teléfono, o si no queda ningún ejercicio. */
function initialDraft(userId: string, params: Params, entries: OutboxEntry[]): Draft | null {
  const day = readCache<DayData>(dayKey(userId))?.value;
  const merged = day ? withPending(day, entries) : null;
  if (params.sesion) {
    for (const e of entries) {
      if (e.kind === 'gym_session' && e.payload.p_id === params.sesion) {
        const { intensity, ...log } = e.payload.p_log;
        return draftFromSession({ id: e.payload.p_id, performed_at: e.payload.p_performed_at, source: e.payload.p_source, log, intensity });
      }
    }
    const hist = readCache<HistoryData>(historyKey(userId))?.value;
    const row = [...(merged?.gym ?? []), ...(hist?.gym ?? [])].find((r) => r.id === params.sesion);
    return row ? draftFromSession({ id: row.id, performed_at: row.performed_at, source: row.source === 'guided' ? 'guided' : 'manual', log: logOf(row), intensity: row.intensity }) : null;
  }
  const was = readDraft(userId);
  const option = optionOf(params);
  const asked = !!option || params.modo === 'manual';
  // La hoja que solo miraste no estorba: se arma con lo de ahora (otro día, un dolor, menos tiempo), o se deja por una a mano.
  const looked = was && asked && !hasStarted(was, Date.now()) ? was : null;
  if (was && !looked) return was;
  let d: Draft | null = null;
  const template = option?.template ? readTemplates(userId).find((t) => t.id === option.template) : undefined;
  if (option && (template || option.focus)) {
    const routine = sheetOnPhone({ userId, prefs: readPrefs(userId), misses: readMisses(userId), data: merged, option, template, now: Date.now() });
    // Con lo que duele no quedó nada: se dice, en vez de abrir una hoja vacía (decisión 0085).
    if (!routine?.exercises.length) {
      if (looked) clearDraft(userId);
      return null;
    }
    // Recuerda de qué rutina salió: al guardar, tu plan sigue con la siguiente (si la descartas, no cuenta).
    d = { ...draftFromRoutine(routine, randomUUID(), new Date().toISOString()), ...(template ? { template: template.id } : {}) };
    if (looked) d = reopened(looked, d);
  }
  if (!d) d = emptyDraft(randomUUID(), new Date().toISOString());
  saveDraft(userId, d);
  return d;
}

/** La luz la sabe el entreno y la usa toda la pantalla, con sus menús: por eso va una capa arriba. */
export default function EntrenoScreen() {
  const [gym, setGym] = useState(false);
  return (
    <GymLight.Provider value={gym}>
      <Entreno onGym={setGym} />
    </GymLight.Provider>
  );
}

function Entreno({ onGym }: { onGym: (gym: boolean) => void }) {
  const styles = useStyles();
  const { tone } = useTheme();
  const insets = useSafeAreaInsets();
  const large = useLargeText();
  const params = useLocalSearchParams<Params>();
  // Con letra grande, la escena se encoge para dejarle lugar al título.
  const userId = useSession().session!.user.id;
  const outbox = useOutbox();
  // La escena se encoge a la hoja una vez, al abrirla desde Hoy. Seguir un entreno no trae `desde`.
  const still = useReducedMotion();
  const [fromToday, setFromToday] = useState(() => params.desde === 'hoy' && readPrefs(userId).look === 'lugares');
  const [thumb, setThumb] = useState<LayoutRectangle | null>(null);
  // Se arma una vez, al abrir. Lo de la nube viene de lo último que leyeron Hoy y Diario, con el buzón encima:
  // así funciona sin señal. Lo que cambie después en el buzón no rehace el entreno.
  const [draft, setDraft] = useState<Draft | null>(() => initialDraft(userId, params, outbox.entries));
  const [open, setOpen] = useState<number | null>(() => (draft && marksSets(draft) && !draft.correcting ? nextPending(draft) : null));
  const [picking, setPicking] = useState<Picking>(null);
  // En foco (una serie a la vez) o en lista. La rutina guiada abre en foco; lo demás, en lista.
  const [focused, setFocused] = useState(() => !!draft && marksSets(draft) && !draft.correcting);
  // Con la hoja (Tú > Cómo entrenas): el día entero de un vistazo, sin marcar series. «Cambió algo» pasa a la lista, y ahí se queda
  // aunque cierres la app: volver a la hoja marcaría otra vez lo que desmarcaste.
  const [onSheet, setOnSheet] = useState(() => !!draft && marksSets(draft) && !draft.correcting && readPrefs(userId).mode === 'sheet');
  // «Terminar y guardar» sale donde estaba el lápiz: el segundo toque de un doble toque guardaba un entreno que no hiciste.
  const penciled = useRef(0);
  // Se cuenta desde que la lista ya se ve, no desde el toque: en un teléfono lento pintarla tarda más que la espera.
  // Abrir directo en la lista no cuenta.
  const wasSheet = useRef(onSheet);
  useEffect(() => {
    if (wasSheet.current && !onSheet) penciled.current = Date.now();
    wasSheet.current = onSheet;
  }, [onSheet]);
  // El reloj del entreno: avanza solo, cada medio minuto.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const [problems, setProblems] = useState<string[]>([]);
  const [prefs] = usePrefs();
  const rest = useRestTimer(userId);
  // Lo último que se quitó o se marcó, para deshacerlo. Cualquier otro cambio lo olvida: así deshacer nunca se lleva algo más.
  const [undo, setUndo] = useState<{ text: string; back: Draft; marked?: boolean } | null>(null);
  // «Poner peso» en la hoja. Y «¿Con cuánto?» al guardar: a cuáles les falta.
  const [weighing, setWeighing] = useState<NumberAsk | null>(null);
  const [asking, setAsking] = useState<number[] | null>(null);
  /** Las series que se llenan con la que escribes, mientras sea la misma. */
  const filling = useRef<Filling | null>(null);
  // Lo que quedó anotado sin cambiar nada de la lista («Me duele» cuando ya terminaste).
  const [noted, setNoted] = useState<string | null>(null);
  const routines = useTemplates();
  const { notes, setNote } = useExerciseNotes();
  const [savedAs, setSavedAs] = useState<string | null>(null);
  // Tocar un ejercicio de la rutina de hoy: cuál, y dónde está su fila en la hoja (components/ExerciseActions.tsx).
  const [acting, setActing] = useState<{ i: number; anchor: Anchor | null } | null>(null);
  const exercisePrefs = useExercisePrefs();
  // La hoja lleva el cartel hasta arriba: ahí la hora va clara. Al salir, como siempre.
  const onCartel = onSheet && !!draft && marksSets(draft);
  // Modo gym (decisión 0093): con la hoja, desde «Iniciar entreno»; serie por serie, desde que abre. Escribir o corregir no es entrenar.
  const [curtain, setCurtain] = useState<'closing' | 'opening' | null>(null);
  const gym = !!draft && marksSets(draft) && !draft.editing && curtain !== 'closing' && !isLeftOpen(draft, now) && (onSheet ? isUnderway(draft) : !draft.correcting || !!draft.begun_at);
  useLayoutEffect(() => onGym(gym), [gym, onGym]);
  useStatusBar(onCartel || gym ? 'light' : null);
  // Sin telón (movimiento reducido), el segundo toque de un doble toque puede caer en «Salió como en la hoja» o en «Deshacer».
  const startedNow = useRef(0);
  // En el gym la pantalla no se apaga mientras estás aquí, salvo con la hoja: ahí no hace falta mirarla.
  // Si no se puede (o se sale antes de que se active), no pasa nada.
  useEffect(() => {
    if (onSheet) return;
    activateKeepAwakeAsync('entreno').catch(() => {});
    return () => {
      deactivateKeepAwake('entreno').catch(() => {});
    };
  }, [onSheet]);

  // Con el teléfono bloqueado: una notificación fija con la serie que sigue y el fin del descanso. Se quita al salir.
  const showLock = !!draft && marksSets(draft) && !draft.correcting && prefs.lockScreen && !onSheet;
  useEffect(() => {
    if (showLock) showWorkout(lockScreen(draft!, rest.endsAt, Date.now()));
    else hideWorkout();
  }, [showLock, draft, rest.endsAt]);
  useEffect(() => () => void hideWorkout(), []);

  // Dictar series: «ocho con ochenta» marca la próxima serie y arranca el descanso (packages/core/src/spoken.ts).
  const [heard, setHeard] = useState<string | null>(null);
  const dictation = useDictation(
    (text) => {
      if (!draft) return;
      const spoken = parseSpokenSet(text);
      if (!spoken) return setHeard(`No entendí «${text}». Di, por ejemplo, «ocho con ochenta».`);
      if (spoken.kind === 'skip') {
        rest.skip();
        return setHeard('Descanso saltado.');
      }
      const { draft: next, marked } = applySpoken(draft, spoken);
      if (next === draft) return setHeard(spoken.kind === 'undo' ? 'No hay serie que deshacer.' : 'Ya no quedan series por marcar.');
      edit(next);
      if (!marked) return setHeard('Deshecha la última serie.');
      const [i, j] = marked;
      const ex = next.log.exercises[i]!;
      setHeard(`${exerciseName(ex.exercise_id)}, serie ${j + 1}: ${summarizeSets([ex.sets[j]!], ex.exercise_id)}.`);
      // Corrigiendo ya no hay descanso que contar.
      if (!draft.correcting) afterMark(next, i, j);
    },
    { hints: SET_WORDS },
  );

  const edit = (change: Draft) => {
    filling.current = null;
    const next = draft ? corrected(draft, change) : change;
    setUndo(null);
    setNoted(null);
    setDraft(next);
    setProblems([]);
    if (!next.editing) saveDraft(userId, next);
  };

  /** Un cambio que se puede deshacer con un toque: en vez de preguntar «¿seguro?» con las manos sudadas. */
  const editWithUndo = (next: Draft, text: string, marked = false) => {
    edit(next);
    setUndo({ text, back: draft!, marked });
  };

  /**
   * Después de marcar la serie j del ejercicio i: se abre el ejercicio que sigue y empieza el descanso (con la última de
   * todas, ya no). En una superserie se pasa a la pareja sin descanso; el descanso llega al cerrar la vuelta.
   */
  function afterMark(next: Draft, i: number, j: number) {
    const at = nextSet(next);
    if (at && at[0] !== i) setOpen(at[0]);
    else if (next.done[i]!.every(Boolean)) setOpen(nextPending(next));
    if (next.done.flat().every(Boolean) || !restsAfter(next, i, j)) return rest.skip();
    // «Cuando lo pida» (Tú): marcar no arranca el reloj; queda «Descansar» a un toque.
    if (prefs.restStart === 'manual') return;
    startRest(next, i);
  }

  /** El descanso tras una serie del ejercicio i: lo que elegiste en Tú o lo que pide el ejercicio. */
  function startRest(d: Draft, i: number) {
    rest.start(prefs.rest === 'auto' ? restSeconds(d.log.exercises[i]!.exercise_id, !!d.light) : prefs.rest);
  }

  /** «Descansar» a mano: el reloj del último ejercicio que marcaste, o del que sigue si aún no marcas nada. */
  function restNow() {
    const at = nextSet(draft!);
    const lastDone = draft!.done.map((sets) => sets.some(Boolean)).lastIndexOf(true);
    const i = lastDone >= 0 ? lastDone : at ? at[0] : 0;
    if (draft!.log.exercises[i]) startRest(draft!, i);
  }
  const manualRest = prefs.restStart === 'manual';

  if (!draft) {
    return (
      <View style={[styles.screen, styles.centered]}>
        {params.sesion ? (
          <Muted>No encontré esa sesión en el teléfono. Abre Diario con señal y vuelve a intentarlo.</Muted>
        ) : (
          <>
            <Text accessibilityRole="header" style={styles.nothing}>
              Hoy no queda qué entrenar
            </Text>
            <Muted>Con lo que te duele o lo que tienes para entrenar no sale ningún ejercicio. Descansa. Si no mejora en dos días, que te vea alguien de salud.</Muted>
            <Button label="Volver" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          </>
        )}
      </View>
    );
  }

  const marks = marksSets(draft);
  const p = progressOf(draft);
  const sheet = marks && onSheet;
  const inFocus = marks && focused && !sheet;
  const clockLine = draft.editing || draft.untimed ? '' : sessionClock(draft.started_at, now);
  // En la hoja sin iniciar no corre ningún reloj: dice cuánto tarda, como Hoy.
  const left = isLeftOpen(draft, now);
  const begun = isUnderway(draft) && !left;
  const time = begun ? sessionTime(draft.started_at, now) : null;
  const size = sheetSummary({ intensity: draft.light ? 'light' : 'train', exercises: draft.log.exercises });
  // Si lo vuelves a agregar, ya entró.
  const cut = (draft.cut ?? []).filter((id) => !draft.log.exercises.some((e) => e.exercise_id === id));
  const title = draft.editing ? 'Corregir sesión' : draftTitle(draft) ? draftTitle(draft)! : marks ? 'Tu rutina' : 'Sesión a mano';

  const sheetTitle = draft.focus ? title : (sessionTitle(draft.log.exercises) ?? title);

  const unitOf = (i: number) => draft.log.exercises[i]?.sets.find((s) => s.unit)?.unit ?? prefs.unit;

  /** Cambia una serie; si escribes su peso, las vacías de ese ejercicio la siguen (core/draft-weight.ts). */
  function changeSet(i: number, j: number, patch: Parameters<typeof draftTypeSet>[3]) {
    const r = draftTypeSet(draft!, i, j, patch, filling.current);
    edit(r.draft);
    filling.current = r.filling;
  }

  /** «Poner peso»: uno para todas sus series. */
  function putWeight(i: number) {
    const id = draft!.log.exercises[i]!.exercise_id;
    const unit = unitOf(i);
    setWeighing({
      title: exerciseName(id),
      unit: weightUnit(id, unit),
      value: undefined,
      min: 0.5,
      max: MAX_WEIGHT,
      help: WEIGHT_HELP,
      onSave: (weight) => editWithUndo(draftFillWeight(draft!, i, weight, unit), `${exerciseName(id)}, con ${weight} ${unit}.`),
    });
  }

  /** «Iniciar entreno»: se guarda al tocarlo; el telón solo es lo que se ve. */
  function start() {
    const at = Date.now();
    setNow(at);
    startedNow.current = at;
    editWithUndo(begin(draft!, at), 'Entreno iniciado.');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    if (!still) setCurtain('closing');
  }

  /** «Salió como en la hoja». Si a algo le falta peso se pregunta una vez, sin obligar. */
  function asInSheet() {
    if (Date.now() - startedNow.current < 600) return;
    const lacking = lackingWeight(draft!);
    if (lacking.length) setAsking(lacking);
    else save(markAllDone(draft!));
  }

  function toggle(i: number, j: number) {
    const marking = !draft!.done[i]![j];
    const next = toggleDone(draft!, i, j);
    // En la lista se corrige tocándola otra vez; en foco ya no está a la vista.
    if (marking && inFocus) editWithUndo(next, `Serie ${j + 1} marcada.`, true);
    else edit(next);
    if (marking) {
      // Un golpe corto al marcar: se siente sin mirar la pantalla.
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      // Corrigiendo ya no hay descanso que contar.
      if (!draft!.correcting) afterMark(next, i, j);
    }
  }

  function undoLast() {
    if (!undo || Date.now() - startedNow.current < 600) return;
    edit(undo.back);
    // Si era una serie marcada sin querer, el descanso que arrancó con ella tampoco va.
    if (undo.marked) rest.skip();
  }

  function pick(exerciseId: string) {
    if (!picking) return;
    if (picking.kind === 'add') {
      // En tu rutina llega con lo de tu última vez. A mano, vacío: ahí toda serie escrita cuenta como hecha.
      edit(marks ? draftAddPlanned(draft!, planFor(draft!)(exerciseId)) : draftAddExercise(draft!, exerciseId));
      setOpen(draft!.log.exercises.length);
    } else {
      const was = exerciseName(draft!.log.exercises[picking.exercise]!.exercise_id);
      const next = marks ? draftSwap(draft!, picking.exercise, planFor(draft!)(exerciseId)) : draftReplaceExercise(draft!, picking.exercise, exerciseId);
      editWithUndo(next, `Cambiaste ${was}.`);
      // Su fila abierta: el peso de ese ejercicio es lo que hay que revisar.
      setOpen(picking.exercise);
    }
    setPicking(null);
  }

  function save(d: Draft = draft!) {
    const r = draftToLog(d, Date.now());
    if (!r.ok) return setProblems(r.problems);
    const intensity = intensityOf(d);
    outbox.put('gym_session', d.id, { p_id: d.id, p_log: { ...r.log, ...(intensity ? { intensity } : {}) }, p_performed_at: d.started_at, p_source: d.source });
    if (d.template && !d.editing) markTemplateUsed(userId, d.template, d.started_at);
    if (marksSets(d)) rememberSheet(userId, d, fullSets(d));
    if (!d.editing) clearDraft(userId);
    // Un entreno nuevo se celebra (hecho.tsx); corregir uno viejo solo regresa.
    if (d.editing) router.back();
    else router.replace({ pathname: '/hecho', params: { at: d.started_at } });
  }

  /** «Acomodar»: se queda en el menú, y el menú sigue al ejercicio si cambia de lugar. */
  function onArrange(what: Arrange) {
    if (!acting || !draft) return;
    const { i } = acting;
    if (what === 'more') return edit(draftAddSet(draft, i));
    if (what === 'superset') return edit(draftToggleSuperset(draft, i));
    if (what === 'less') {
      const j = spareSet(draft, i);
      if (j !== null) editWithUndo(draftRemoveSet(draft, i, j), `Quitaste la serie ${j + 1}.`);
      return;
    }
    const { draft: next, at } = draftMove(draft, i, what === 'up' ? -1 : 1);
    edit(next);
    setActing({ ...acting, i: at });
    setOpen(null);
  }

  /** Los ejercicios de hoy que cargan esa articulación y de los que no has hecho ninguna serie. */
  function notStartedLoading(d: Draft, joint: Joint): number[] {
    return d.log.exercises.flatMap((e, k) => (jointsOf(e.exercise_id).includes(joint) && !(d.done[k] ?? []).some(Boolean) ? [k] : []));
  }

  /** Los dolores abiertos: lo de la nube con el buzón encima, como en Dolores. */
  function openPains(): PainRow[] {
    const day = readCache<DayData>(dayKey(userId))?.value;
    return day ? withPending(day, outbox.entries).pains : outbox.entries.flatMap((e) => (e.kind === 'pain' && !e.payload.ended_on ? [e.payload] : []));
  }

  /**
   * Lo que elegiste al tocar el ejercicio i. «Me duele» anota el dolor («Duele», o lo que ya tenía si era más) y cambia el
   * ejercicio por uno que no lo cargue; «No me gusta» lo cambia y no vuelve a salir. Si no hay parecido, se quita.
   */
  function onExerciseAction(action: ExerciseAction, joint?: Joint) {
    const i = acting?.i;
    setActing(null);
    if (i === undefined || !draft) return;
    const id = draft.log.exercises[i]?.exercise_id;
    if (!id) return;
    if (action === 'replace') return setPicking({ kind: 'replace', exercise: i });
    if (action === 'remove') {
      editWithUndo(draftRemoveExercise(draft, i), `Quitaste ${exerciseName(id)}.`);
      return setOpen(null);
    }
    const pains = openPains();
    const avoid = avoidedJoints(pains.map((p) => ({ joint: p.joint, level: p.level, since: p.started_on })));
    const exclude = excludedIds(exercisePrefs.prefs);
    if (action === 'dislike') {
      exercisePrefs.dislike(id);
      exclude.add(id);
    }
    if (action === 'hurt' && joint) {
      const open = pains.find((p) => p.joint === joint);
      if (!open || open.level < 2) putPain(outbox.put, open, joint, 2, localDate(new Date()));
      avoid.add(joint);
    }
    const { draft: next, swap } = swapOne(draft, i, avoid, exclude);
    // Por qué no hubo parecido: lo que acabas de decir que duele, o todo lo que duele.
    const why = joint ? (avoid.size > 1 ? 'pains' : joint) : null;
    // Ya terminaste: se anota para la próxima y lo que hiciste se queda como está.
    if (draft.correcting) {
      edit(next);
      return setNoted(action === 'hurt' && !joint ? 'Lo que hiciste se queda.' : 'Anotado para la próxima. Lo que hiciste se queda.');
    }
    // Nada cambia en silencio. Deshacer regresa el ejercicio; el dolor anotado se queda.
    editWithUndo(next, swapsText(swap ? [swap] : [], why));
    setOpen(null);
    // Lo demás de hoy que carga esa zona y aún no empiezas: se ofrece cambiarlo de una vez.
    if (action === 'hurt' && joint) {
      const others = notStartedLoading(next, joint);
      if (others.length) {
        const names = others.map((k) => exerciseName(next.log.exercises[k]!.exercise_id));
        const list = names.length <= 2 ? names.join(' y ') : `${names.slice(0, 2).join(', ')} y ${names.length - 2} más`;
        ask(`También cargan ${JOINT[joint].the}`, `${list}. Los cambio por parecidos que no ${JOINT[joint].it} carguen; si no hay, salen de hoy.`, 'Cambiarlos', () => {
          let d = next;
          const swaps = swap ? [swap] : [];
          // De atrás hacia adelante: quitar uno no mueve a los que faltan.
          for (const k of [...others].reverse()) {
            const r = swapOne(d, k, avoid, exclude);
            d = r.draft;
            if (r.swap) swaps.splice(1, 0, r.swap);
          }
          // Deshacer regresa también el primero: todo fue por el mismo dolor.
          editWithUndo(d, swapsText(swaps, why));
          setOpen(null);
        });
      }
    }
  }

  /** Cambia un ejercicio por un parecido que no cargue lo que se evita (con sus series de hoy), o lo quita si no hay. Lo que ya hiciste se queda. */
  function swapOne(d: Draft, k: number, avoid: Set<Joint>, exclude: Set<string>): { draft: Draft; swap: Swap | null } {
    const id = d.log.exercises[k]?.exercise_id;
    if (!id) return { draft: d, swap: null };
    const other = replacementFor(id, { avoid, exclude, inRoutine: d.log.exercises.map((e) => e.exercise_id), fit: routineProfile(prefs, gymHistory()).fit });
    return { draft: draftSwapOut(d, k, other ? planFor(d)(other) : null), swap: { was: id, to: other, started: !!d.done[k]?.some(Boolean) } };
  }

  /** Planea un ejercicio que entra a la rutina: lo de su última vez o unas series de partida, con la intensidad de hoy. */
  function planFor(d: Draft) {
    const day = readCache<DayData>(dayKey(userId))?.value;
    const merged = day ? withPending(day, outbox.entries) : null;
    return planWith({
      history: gymHistory(),
      intensity: d.light ? 'light' : 'train',
      grow: params.sube === '1',
      ...(params.quita === 'tercio' ? { trim: 'third' as const } : {}),
      // Lo que entra también se cuida: antes «Cambiar» metía otro de la parte cargada con todas sus series.
      ...(d.care ? { care: d.care } : {}),
      pains: merged ? painsOf(merged) : [],
      today: localDate(new Date()),
      ...routineProfile(prefs, gymHistory()),
    });
  }

  /** Las series completas de cada ejercicio, como en un día fuerte: a tu rutina no entran las recortadas de hoy (core/keep.ts). */
  function fullSets(d: Draft): FullSets {
    const plan = planWith({ history: gymHistory(), intensity: 'train', pains: [], today: localDate(new Date()), ...routineProfile(prefs, gymHistory()) });
    return Object.fromEntries(d.log.exercises.map((e) => [e.exercise_id, plan(e.exercise_id).sets]));
  }

  /** Tus sesiones de gym que están en el teléfono, con lo que aún no sube. */
  const gymHistory = (): GymActivity[] => gymOnPhone(userId, outbox.entries);

  /** La hoja: cambió algo. Todo queda hecho y se corrige solo lo distinto, en la lista. */
  function changeSomething() {
    edit(startCorrecting(draft!));
    setOnSheet(false);
    setFocused(false);
    setOpen(null);
  }

  /** La tocaste sin querer, o aún no entrenas: la hoja, sin marcas, como estaba. */
  function backToSheet() {
    const sheet = stopCorrecting(draft!);
    if (!sheet) return;
    edit(sheet);
    setOnSheet(prefs.mode === 'sheet');
    setFocused(true);
    setOpen(nextPending(sheet));
  }

  /** La hoja: mejor contarlo con la voz, como cualquier sesión. La hoja se cierra cuando el audio ya quedó en el teléfono (lib/told.ts). */
  function tellIt() {
    router.push({ pathname: '/grabar', params: { hoja: draft!.id } });
  }

  /** Guarda los ejercicios de esta sesión (con sus series y superseries) para repetirla desde Hoy. */
  function saveRoutine() {
    const d = draft!;
    const full = fullSets(d);
    const opts = { id: randomUUID(), savedAt: new Date().toISOString() };
    const r = keepSession(routines.templates, d, full, opts);
    if (!r) return setProblems(['Agrega al menos un ejercicio con una serie para guardarlo como rutina.']);
    if (r.full) return setSavedAs(FULL_LIST);
    routines.change((list) => keepSession(list, d, full, opts)?.list ?? list);
    const had = d.source === 'manual' ? `Ya la tenías como «${r.saved.name}»: quedó con estas series.` : `Ya la tienes como «${r.saved.name}».`;
    setSavedAs(r.had ? had : `Guardada como «${r.saved.name}». La encuentras en Tus rutinas.`);
  }

  function discard() {
    ask(draft!.editing ? '¿Salir sin guardar los cambios?' : '¿Descartar este entreno?', 'Lo que marcaste no se guarda.', 'Descartar', () => {
      if (!draft!.editing) clearDraft(userId);
      router.back();
    });
  }

  // Calentar: lo del día y cómo subir hasta el peso del primer básico (core/guide.ts).
  const ramp = sheet ? rampFor(draft.log.exercises) : null;
  const openWarmup = () =>
    router.push({
      pathname: '/guia/[tema]',
      params: {
        tema: 'calentar',
        dia: draft.focus ?? sessionFocus(draft.log.exercises) ?? 'push',
        ...(ramp && { ejercicio: ramp.exercise_id, series: ramp.sets.map((s) => `${s.reps} con ${s.weight} ${ramp.unit}`).join(', ') + '.' }),
      },
    });
  // En la hoja nunca va cargado: ya estás entrenando. Lo que duele sí se ve, salvo en un día de alarma o enfermo (decisión 0087).
  const sore = sheet ? openPains().map((x) => ({ joint: x.joint, level: x.level, since: x.started_on })) : [];
  const resting = prefs.alarm?.day === localDate(new Date(now)) || (!!prefs.sick && !prefs.sick.until) || painStops(sore);
  const wraps = resting ? [] : wrapsOf(sore);
  const bearing = wraps.length ? { loaded: false, wraps } : FRESH;
  const touched = acting ? draft.log.exercises[acting.i] : undefined;
  // Los de la serie que sigue; con la hoja, que no marca series, los de la primera.
  const touchedPlates = touched && marks ? barPlates(touched.sets.find((_, j) => !draft.done[acting!.i]?.[j]) ?? touched.sets[0], touched.exercise_id, prefs.gear) : null;

  return (
    <View style={styles.screen}>
      {sheet ? (
        <Cartel tone={tone} style={[styles.sheetHead, { paddingTop: insets.top + space.md }]}>
          <View
            // Hasta saber dónde quedó no se pinta: si no, sale chica, luego grande y otra vez chica.
            style={fromToday && !still && !thumb && { opacity: 0 }}
            onLayout={(e) => {
              const at = e.nativeEvent.layout;
              setThumb((t) => t ?? at);
            }}
          >
            <Persona pose={draft.focus ?? 'push'} bearing={bearing} tone={tone} moving={begun && !curtain && !still} width={104} />
          </View>
          {fromToday && !still && thumb ? <FromToday to={thumb} pose={draft.focus ?? 'push'} bearing={bearing} tone={tone} onDone={() => setFromToday(false)} /> : null}
          <View style={styles.sheetTitles}>
            {begun ? <Text maxFontSizeMultiplier={1.15} style={styles.sheetKicker}>Entrenando</Text> : null}
            <Text accessibilityRole="header" maxFontSizeMultiplier={1.15} style={styles.sheetTitle}>
              {sheetTitle}
            </Text>
            {time && time.mins > 0 ? <Text maxFontSizeMultiplier={1.15} style={styles.sheetTook}>{time.took}</Text> : null}
            {left ? <Text style={styles.sheetClock}>Se quedó sin guardar {relativeDay(localDate(new Date(draft.started_at)), localDate(new Date(now)))}</Text> : begun ? time && <Text style={styles.sheetClock}>{time.from}</Text> : draft.log.exercises.length ? <Text style={styles.sheetClock}>{size}</Text> : null}
          </View>
          <RoundButton icon="down" label="Volver a Hoy" onPress={() => router.back()} style={styles.sheetClose} />
        </Cartel>
      ) : !inFocus ? (
        <View style={[styles.head, { paddingTop: insets.top + space.sm }]}>
          <RoundButton icon="down" label="Volver" onPress={() => router.back()} />
          <View style={styles.headText}>
            <Text accessibilityRole="header" style={styles.headTitle} numberOfLines={2}>
              {title}
            </Text>
            {clockLine ? <Text style={styles.clock}>{clockLine}</Text> : null}
          </View>
          {marks && !draft.correcting ? <RoundButton icon="hoy" label="En foco" onPress={() => setFocused(true)} /> : <View style={styles.headSpace} />}
        </View>
      ) : null}
      {sheet ? (
        <ScrollView contentContainerStyle={styles.content}>
          <Group>
            <LinkRow label="Calentar" value={ramp ? 'Hasta tu primer peso' : 'Antes de empezar'} onPress={openWarmup} />
          </Group>
          {cut.length ? <Muted style={styles.help}>Va en corto. Hoy no entran: {cut.map(exerciseName).join(', ')}.</Muted> : null}
          {trainsYoung(prefs.athlete.born_year, localDate(new Date())) && !draft.editing ? <Muted style={styles.help}>{YOUNG_LINE} Deja siempre un par de repeticiones sin hacer.</Muted> : null}
          <Sheet draft={draft} notes={notes} onApplyHint={(i) => edit(draftApplyHint(draft, i))} onExercise={(i, anchor) => setActing({ i, anchor })} onWeight={putWeight} />
          <Button variant="ghost" label="+ Agregar ejercicio" onPress={() => setPicking({ kind: 'add' })} />
          {begun || left ? null : (
            <Muted style={styles.help}>
              Mírala con calma: el tiempo corre desde «Iniciar entreno». Sin iniciarla también se guarda, sin duración. Toca un ejercicio para cambiarlo, acomodarlo, si te duele o para decir cómo se sintió. Al terminar, si salió como estaba, un toque lo guarda; si cambió algo, corriges solo eso.
            </Muted>
          )}
          {isUntouched(draft) ? null : <Button variant="danger" label="Descartar entreno" onPress={discard} />}
        </ScrollView>
      ) : inFocus ? (
        <FocusSet
          draft={draft}
          at={nextSet(draft)}
          rest={rest}
          tone={tone}
          onChangeSet={changeSet}
          onDone={toggle}
          onApplyHint={(i) => edit(draftApplyHint(draft, i))}
          onFeel={(i, feel) => edit(draftSetFeel(draft, i, feel))}
          onReplace={(i) => setPicking({ kind: 'replace', exercise: i })}
          onPerSide={(i, v) => edit({ ...draft, log: setPerSide(draft.log, i, v) })}
          notes={notes}
          {...(manualRest ? { onRest: restNow } : {})}
          onActions={(i) => setActing({ i, anchor: null })}
          onBack={() => router.back()}
          onList={() => setFocused(false)}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {marks && (
            <Text style={styles.progress}>
              {draft.correcting ? 'Corrige lo que cambió, y toca el número de una serie si no la hiciste.' : `${p.done} de ${p.total} series. Toca el número de cada serie al terminarla.`}
            </Text>
          )}

          <View style={styles.block}>
            {draft.log.exercises.length === 0 && <Muted>Agrega lo que hiciste, ejercicio por ejercicio.</Muted>}
            {draft.log.exercises.map((ex, i) => (
              <View key={i}>
                {i > 0 &&
                  (linkedToNext(draft.log.exercises, i - 1) ? (
                    <Text style={styles.superset}>Superserie: alterna una serie de cada uno y descansa al terminar la vuelta.</Text>
                  ) : (
                    <Rule />
                  ))}
                <ExerciseLine
                  ex={ex}
                  open={open === i}
                  onToggle={() => setOpen(open === i ? null : i)}
                  onChangeSet={(j, patch) => changeSet(i, j, patch)}
                  onRemoveSet={(j) => editWithUndo(draftRemoveSet(draft, i, j), `Quitaste la serie ${j + 1}.`)}
                  onAddSet={() => edit(draftAddSet(draft, i))}
                  onReplace={() => setPicking({ kind: 'replace', exercise: i })}
                  onRemove={() => {
                    editWithUndo(draftRemoveExercise(draft, i), `Quitaste ${exerciseName(ex.exercise_id)}.`);
                    setOpen(null);
                  }}
                  onUnit={(u) => edit({ ...draft, log: setUnit(draft.log, i, u) })}
                  onPerSide={(v) => edit({ ...draft, log: setPerSide(draft.log, i, v) })}
                  tired={tiredNote(draft, ex.exercise_id)}
                  note={notes[ex.exercise_id]}
                  onNote={(t) => setNote(ex.exercise_id, t)}
                  {...(marks && !draft.editing ? { onActions: () => setActing({ i, anchor: null }) } : {})}
                  {...(i < draft.log.exercises.length - 1
                    ? { superset: linkedToNext(draft.log.exercises, i) ? 'linked' : 'single', onSuperset: () => edit(draftToggleSuperset(draft, i)) }
                    : {})}
                  {...(marks ? { done: draft.done[i] ?? [], onToggleDone: (j: number) => toggle(i, j) } : {})}
                  last={draft.last[i] ?? null}
                  {...(marks && hintOf(draft, i) ? { hint: hintOf(draft, i)!.text, hintLabel: progressionVerb(hintOf(draft, i)), onApplyHint: () => edit(draftApplyHint(draft, i)) } : {})}
                />
              </View>
            ))}
            <Button variant="ghost" label="+ Agregar ejercicio" onPress={() => setPicking({ kind: 'add' })} style={styles.addExercise} />
          </View>

          <View style={styles.block}>
            <SectionTitle>Al terminar</SectionTitle>
            <Muted>{draft.editing ? 'Duración y esfuerzo de la sesión.' : draft.untimed ? 'No iniciaste la hoja: si quieres que cuente cuánto tardaste, ponlo tú.' : 'Sin duración, se cuenta desde que empezaste. Si lo anotas después de entrenar, ponla tú.'}</Muted>
            <SessionFields
              duration={draft.log.duration_min}
              rpe={draft.log.session_rpe}
              onChange={(patch) => edit(draftUpdateSession(draft, { duration_min: patch.duration_min || undefined, session_rpe: patch.session_rpe }))}
            />
            {!marks && draft.log.exercises.length > 0 && (
              <>
                <Button variant="ghost" label="Guardar como rutina" onPress={saveRoutine} />
                {savedAs && <Muted>{savedAs}</Muted>}
              </>
            )}
          </View>

          {draft.editing ? (
            <View style={styles.block}>
              <Button variant="ghost" label="Salir sin guardar" onPress={discard} />
              <Button
                variant="danger"
                label="Borrar esta sesión"
                onPress={() =>
                  askDelete(() => {
                    outbox.put('delete', `delete:${draft.id}`, { type: 'gym', id: draft.id, parse_id: null });
                    router.back();
                  })
                }
              />
            </View>
          ) : (
            <Button variant="danger" label="Descartar entreno" onPress={discard} />
          )}
        </ScrollView>
      )}

      <View style={[styles.footer, inFocus && styles.footerFocus, { paddingBottom: Math.max(insets.bottom, space.lg) }]}>
        {draft.before && (
          <View style={styles.dictation}>
            <Text style={styles.heard} accessibilityLiveRegion="polite">
              {now - Date.parse(draft.started_at) < MIN_TIMED_MINUTES * 60_000 ? 'Todo quedó como hecho. ¿Aún no entrenas? Deshazlo.' : 'Todo quedó como hecho.'}
            </Text>
            <Button variant="ghost" label="Deshacer" onPress={backToSheet} style={styles.restButton} />
          </View>
        )}
        {/* «Entreno iniciado» se ofrece deshacer un momento: no estorba todo el entreno. */}
        {undo && !(draft.begun_at && !undo.back.begun_at && now - Date.parse(draft.begun_at) >= 30_000) && (
          // Con letra grande, el botón va debajo: al lado, la línea quedaba en una columna de diez renglones.
          <View style={[styles.dictation, large && styles.stacked]}>
            <Text style={[styles.heard, large && styles.whole]} accessibilityLiveRegion="polite">
              {undo.text}
            </Text>
            <Button variant="ghost" label="Deshacer" onPress={undoLast} style={[styles.restButton, large && styles.under]} />
          </View>
        )}
        {noted && <Muted>{noted}</Muted>}
        {rest.running && !inFocus && !draft.editing && (
          <View style={styles.rest}>
            <View style={styles.restTrack}>
              <View style={[styles.restFill, { width: `${Math.round((rest.left / Math.max(1, rest.total)) * 100)}%`, backgroundColor: tone.solid }]} />
            </View>
            <View style={styles.restRow}>
              <View style={styles.restText}>
                <Text style={styles.restLabel} numberOfLines={1}>
                  Descanso
                </Text>
                <Text style={styles.restClock} accessibilityLiveRegion="polite">
                  {clock(rest.left)}
                </Text>
              </View>
              <Button variant="ghost" repeat label="−15" onPress={() => rest.add(-15)} style={styles.restButton} />
              <Button variant="ghost" repeat label="+15" onPress={() => rest.add(15)} style={styles.restButton} />
              <Button variant="secondary" label="Saltar" onPress={rest.skip} style={styles.restButton} />
            </View>
          </View>
        )}
        {marks && !draft.correcting && !sheet && !inFocus && manualRest && !rest.running && nextSet(draft) && (
          <Button variant="ghost" label="Descansar" onPress={restNow} style={styles.restButton} />
        )}
        {marks && !sheet && dictation.available && (
          <View style={styles.dictation}>
            <Button
              variant={dictation.listening ? 'secondary' : 'ghost'}
              label={dictation.listening ? 'Oyendo. Toca para parar' : 'Dictar series'}
              onPress={dictation.listening ? dictation.stop : dictation.start}
              style={styles.restButton}
            />
            <Text style={styles.heard} numberOfLines={2} accessibilityLiveRegion="polite">
              {dictation.error ?? (dictation.partial || heard || (dictation.listening ? 'Di la serie al terminarla: «ocho con ochenta».' : ''))}
            </Text>
          </View>
        )}
        {problems.map((m, k) => (
          <Text key={k} style={styles.error}>
            {m}
          </Text>
        ))}
        {sheet ? (
          <>
            {begun || left ? null : <Button label="Iniciar entreno" tone={tone} onPress={start} style={styles.begin} />}
            {/* Sin iniciar también se puede: hay quien lo anota después. */}
            <View style={styles.sheetRow}>
              <RoundButton icon="pencil" size={54} label="Cambió algo" onPress={changeSomething} />
              <Button variant={begun || left ? 'primary' : 'secondary'} label="Salió como en la hoja" tone={tone} onPress={asInSheet} style={styles.sheetButton} />
              <RoundButton icon="mic" size={54} label="Contarlo con la voz" onPress={tellIt} />
            </View>
          </>
        ) : (
          // En foco, el botón principal es «Serie hecha»: este espera su turno hasta la última serie.
          <Button
            variant={inFocus && nextSet(draft) ? 'secondary' : 'primary'}
            label={draft.editing ? 'Guardar cambios' : 'Terminar y guardar'}
            onPress={() => Date.now() - penciled.current > 600 && save()}
            tone={tone}
          />
        )}
      </View>

      {dictation.notice}
      <NumberSheet ask={weighing} onClose={() => setWeighing(null)} />
      <WeightAsk
        draft={draft}
        at={asking}
        unitOf={unitOf}
        onClose={() => setAsking(null)}
        onSave={(weights) => {
          setAsking(null);
          save(markAllDone([...weights].reduce((d, [i, kg]) => draftFillWeight(d, i, kg, unitOf(i)), draft)));
        }}
      />
      <ExercisePicker
        visible={picking !== null}
        title={picking?.kind === 'replace' ? 'Cambiar ejercicio' : 'Elige el ejercicio'}
        similarTo={picking?.kind === 'replace' ? draft.log.exercises[picking.exercise]?.exercise_id : undefined}
        exclude={excludedIds(exercisePrefs.prefs)}
        recent={picking?.kind === 'add' ? recentExercises(gymHistory(), excludedIds(exercisePrefs.prefs)) : []}
        onPick={pick}
        onClose={() => setPicking(null)}
      />
      <ExerciseActions
        exerciseId={touched?.exercise_id ?? null}
        anchor={acting?.anchor ?? null}
        plates={touchedPlates ? <Plates {...touchedPlates} /> : null}
        preview={touched ? <SheetRow ex={touched} light={!!draft.light} note={notes[touched.exercise_id]} tired={tiredNote(draft, touched.exercise_id)} /> : null}
        {...(touched && marks && canFeel(touched) ? { feel: feelOf(touched.sets), onFeel: (feel) => edit(draftSetFeel(draft, acting!.i, feel)) } : {})}
        arrange={acting && touched ? { at: acting.i, of: draft.log.exercises.length, sets: touched.sets.length, less: spareSet(draft, acting.i) !== null, linked: linkedToNext(draft.log.exercises, acting.i) } : null}
        onArrange={onArrange}
        past={!!draft.correcting}
        onAction={onExerciseAction}
        onClose={() => setActing(null)}
      />
      {curtain ? <Begin title={sheetTitle} pose={draft.focus ?? 'push'} bearing={bearing} tone={tone} onCovered={() => setCurtain('opening')} onDone={() => setCurtain(null)} /> : null}
    </View>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.grouped },
  centered: { justifyContent: 'center', alignItems: 'center', padding: space.xl, gap: space.md },
  nothing: { ...type.title, color: color.text, textAlign: 'center' },
  sheetHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingBottom: space.lg, marginBottom: space.md, gap: space.md },
  sheetTitles: { flex: 1, gap: 2 },
  sheetTitle: { ...type.heading, color: cartelColors.paper },
  sheetClock: { ...type.small, color: cartelColors.soft },
  sheetKicker: { ...type.caption, color: cartelColors.soft },
  sheetTook: { ...type.title, color: cartelColors.paper, fontVariant: ['tabular-nums'] },
  sheetClose: { alignSelf: 'flex-start' },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingBottom: space.sm, gap: space.sm },
  headText: { flex: 1, alignItems: 'center' },
  headTitle: { ...type.headline, color: color.text },
  headSpace: { width: 44 },
  content: { paddingHorizontal: space.lg, paddingTop: space.xs, paddingBottom: space.xxl, gap: space.lg },
  help: { ...type.small, paddingHorizontal: space.lg },
  progress: { ...type.sub, color: color.muted, paddingHorizontal: space.xs },
  superset: { ...type.sub, color: color.accent, paddingVertical: space.sm },
  block: { backgroundColor: color.cell, borderRadius: radius.xl, paddingHorizontal: space.lg + 2, paddingVertical: space.md, gap: space.sm },
  addExercise: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  footer: { paddingHorizontal: space.xl, paddingTop: space.md, gap: space.sm, backgroundColor: color.grouped },
  footerFocus: { backgroundColor: color.bg },
  rest: { gap: space.sm, paddingBottom: space.xs },
  restTrack: { height: 5, borderRadius: 3, backgroundColor: color.fill, overflow: 'hidden' },
  restFill: { height: 5, borderRadius: 3 },
  restRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  restText: { flex: 1 },
  restLabel: { ...type.small, color: color.muted },
  restClock: { ...type.title, color: color.text, fontVariant: ['tabular-nums'] },
  restButton: { minHeight: 44, paddingHorizontal: space.lg },
  error: { ...type.sub, color: color.danger },
  dictation: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  stacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 0 },
  whole: { flex: 0 },
  under: { paddingHorizontal: 0 },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  begin: { minHeight: 54 },
  // Angosto: con letra muy grande, «Salió como en la hoja» apenas cabe en dos renglones.
  sheetButton: { flex: 1, minHeight: 54, paddingHorizontal: space.xs },
  clock: { ...type.small, color: color.muted },
  heard: { ...type.sub, color: color.muted, flex: 1 },
}));
