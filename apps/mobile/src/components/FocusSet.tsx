// El entreno en foco: una serie a la vez, con números grandes que se leen a un brazo de distancia. El disco es el botón:
// tocarlo marca la serie, y en el descanso se vuelve un aro que se vacía (decisión 0015). Lo que se usa poco (tipo de serie,
// esfuerzo, por lado, cambiar) vive en «más». Es otra vista del mismo borrador que la lista: aquí no se guarda nada.
import type { GymSet } from '@rolar/catalog';
import {
  hintOf,
  canSplitLoad,
  clock,
  exerciseName,
  FEEL_NAME,
  feelAt,
  feelOf,
  loadLabel,
  nextSetKind,
  nudge,
  partnersOf,
  barPlates,
  progressionVerb,
  SET_KIND_NAME,
  setKind,
  setKindPatch,
  stepFor,
  summarizeSets,
  totalLine,
  type Draft,
  type Feel,
  tiredNote,
} from '@rolar/core';
import { useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { useOnce } from '@/lib/once';
import { usePrefs } from '@/lib/prefs';
import type { RestTimer } from '@/lib/rest-timer';
import { makeStyles, radius, space, type, useTheme, type Tone } from '@/theme';

import { Disc } from './Disc';
import { FEELS } from './ExerciseActions';
import { Plates } from './PlateBar';
import { BottomSheet, Button, Choice, Group, GroupBox, LinkRow, Muted, RoundButton } from './ui';

type SetPatch = Partial<GymSet>;

const FEEL = FEELS.map((f) => ({ value: f, label: FEEL_NAME[f] }));
const EFFORT = [6, 7, 8, 9, 10].map((n) => ({ value: n, label: String(n) }));

export function FocusSet({
  draft,
  at,
  rest,
  tone,
  onChangeSet,
  onDone,
  onApplyHint,
  onFeel,
  onReplace,
  onPerSide,
  notes = {},
  onRest,
  onActions,
  onBack,
  onList,
}: {
  draft: Draft;
  /** La serie que toca: [ejercicio, serie]. Null si ya no queda ninguna. */
  at: [number, number] | null;
  rest: RestTimer;
  /** El color del día. */
  tone: Tone;
  onChangeSet: (i: number, j: number, patch: SetPatch) => void;
  onDone: (i: number, j: number) => void;
  onApplyHint: (i: number) => void;
  /** Cómo se sintió el ejercicio que acabas de terminar. */
  onFeel: (i: number, feel: Feel) => void;
  onReplace: (i: number) => void;
  /** En lo que se cuenta en total: si el peso del ejercicio es el total o lo de un lado. */
  onPerSide?: (i: number, perSide: boolean) => void;
  /** Tus notas fijas por ejercicio. */
  notes?: Record<string, string>;
  /** Con el descanso «cuando lo pida» (Tú): arranca el reloj a mano. Sin esto, arranca solo al marcar. */
  onRest?: () => void;
  /** Me duele, no me gusta o quitar hoy (components/ExerciseActions.tsx). */
  onActions?: (i: number) => void;
  onBack: () => void;
  /** Ver el entreno como lista. */
  onList: () => void;
}) {
  const styles = useStyles();
  const [prefs] = usePrefs();
  const [more, setMore] = useState(false);
  // Sin descanso en medio (superserie, o el reloj a mano) el disco sigue ahí: dos toques pegados marcaban dos series.
  const markSet = useOnce(() => at && onDone(at[0], at[1]));
  const win = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // El disco, tan grande como quepa con lo demás a la vista.
  const size = Math.max(220, Math.min(340, win.width - 48, win.height - insets.top - insets.bottom - 430));

  // Un toque opcional, en el descanso tras la última serie de un ejercicio: no se pregunta en cada serie.
  const felt = feelAt(draft);
  const feeling =
    felt === null ? null : (
      <View style={styles.feel}>
        <Text style={[styles.line, styles.lineMuted]}>¿Cómo se sintió {exerciseName(draft.log.exercises[felt]!.exercise_id)}?</Text>
        <Choice label="Cómo se sintió" fill options={FEEL} value={feelOf(draft.log.exercises[felt]!.sets)} onChange={(f) => onFeel(felt, f)} />
      </View>
    );

  if (!at) {
    return (
      <View style={styles.scroll}>
        <Head title="Todas las series, hechas" onBack={onBack} />
        <View style={styles.center}>
          <View>
            <Disc size={size} tone={tone} deep />
            <View style={styles.over}>
              <Text maxFontSizeMultiplier={1.15} style={styles.over1}>Listo</Text>
            </View>
          </View>
          {feeling}
          <Muted style={styles.centerText}>Pon la duración y el esfuerzo en la lista si quieres, y guarda.</Muted>
          <Button variant="secondary" label="Ver lista" onPress={onList} />
        </View>
      </View>
    );
  }
  const [i, j] = at;
  const ex = draft.log.exercises[i]!;
  const set = ex.sets[j]!;
  const done = draft.done[i] ?? [];
  const unit = set.unit ?? 'kg';
  const timed = set.duration_s != null && set.reps == null;
  const last = draft.last[i];
  // Por qué hoy son menos series.
  const tired = tiredNote(draft, ex.exercise_id);
  const hint = hintOf(draft, i);
  const kind = setKind(set);
  const partners = partnersOf(draft.log.exercises, i).map((k) => exerciseName(draft.log.exercises[k]!.exercise_id));
  // Con lo de un lado, el total; si no, los discos, solo para lo que va en barra.
  const total = timed ? '' : totalLine(set, ex.exercise_id);
  const plates = total ? null : barPlates(set, ex.exercise_id, prefs.gear);
  const load = loadLabel(set, ex.exercise_id);
  const canSide = !timed && onPerSide && canSplitLoad(ex.exercise_id);
  // El número grande: el peso; sin peso, las reps; y en lo de aguantar, los segundos.
  const weighted = !timed && set.weight != null;
  const big = timed ? (set.duration_s ?? '–') : weighted ? set.weight! : (set.reps ?? '–');
  const bigUnit = timed ? 's' : weighted ? unit : 'reps';

  // En un disco chico, lo que sigue no cabe junto al reloj: va debajo de los botones.
  const next = `Sigue: ${summarizeSets([set], ex.exercise_id)}.`;
  const roomy = size >= 260;

  return (
    <View style={styles.scroll}>
      <Head title={exerciseName(ex.exercise_id)} sub={`Ejercicio ${i + 1} de ${draft.log.exercises.length}`} onBack={onBack} onMore={() => setMore(true)} />
      {/* Con todo a la vista (discos, sugerencia, nota) no cabe en un teléfono chico: se desliza. */}
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <View style={styles.sets} accessible accessibilityLabel={`Serie ${j + 1} de ${ex.sets.length}`}>
          {ex.sets.map((_, k) => (
            <View key={k} style={[styles.set, done[k] && { backgroundColor: tone.solid }, k === j && !done[k] && styles.setNow]} />
          ))}
        </View>

        {rest.running ? (
          <Ring size={size} left={rest.left} total={rest.total} tone={tone} next={roomy ? next : undefined} />
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel="Serie hecha" accessibilityValue={{ text: summarizeSets([set], ex.exercise_id) }} onPress={markSet} style={({ pressed }) => pressed && styles.pressedDisc}>
            <Disc size={size} tone={tone} deep />
            <View style={styles.over}>
              <Text maxFontSizeMultiplier={1.15} style={styles.over1}>{weighted ? `${set.reps ?? '–'} reps` : kind !== 'normal' ? SET_KIND_NAME[kind] : ' '}</Text>
              <View style={styles.bigRow}>
                <Text maxFontSizeMultiplier={1} style={[styles.big, { fontSize: size * (String(big).length > 3 ? 0.25 : 0.34), lineHeight: size * 0.37 }]}>{big}</Text>
                <Text maxFontSizeMultiplier={1.15} style={styles.bigUnit}>{bigUnit}</Text>
              </View>
              <Text maxFontSizeMultiplier={1.15} style={styles.over3}>Serie hecha</Text>
            </View>
          </Pressable>
        )}

        <View style={styles.below}>
          {feeling}
          {rest.running ? (
            <>
              <View style={styles.row}>
                <Button variant="secondary" repeat label="−15" onPress={() => rest.add(-15)} style={styles.third} />
                <Button variant="secondary" label="Saltar" onPress={rest.skip} style={styles.third} />
                <Button variant="secondary" repeat label="+15" onPress={() => rest.add(15)} style={styles.third} />
              </View>
              {!roomy && <Text style={styles.line}>{next}</Text>}
            </>
          ) : (
            <>
              <View style={styles.row}>
                {timed ? (
                  <Stepper label="segundos" value={set.duration_s ?? undefined} step={stepFor('duration_s')} onChange={(v) => onChangeSet(i, j, { duration_s: v })} />
                ) : (
                  <>
                    <Stepper label="reps" value={set.reps ?? undefined} step={stepFor('reps')} onChange={(v) => onChangeSet(i, j, { reps: v })} />
                    <Stepper label={load ? `${unit} ${load}` : unit} value={set.weight ?? undefined} step={stepFor('weight', unit)} onChange={(v) => onChangeSet(i, j, { weight: v })} />
                  </>
                )}
              </View>
              <View style={styles.lines}>
                {partners.length > 0 && <Text style={[styles.line, { color: tone.text }]}>En superserie con {partners.join(' y ')}</Text>}
                {notes[ex.exercise_id] ? <Text style={[styles.line, { color: tone.text }]}>{notes[ex.exercise_id]}</Text> : null}
                {total ? <Text style={styles.line}>{total}</Text> : plates ? <Plates {...plates} /> : null}
                {tired ? <Text style={[styles.line, { color: tone.text }]}>{tired}</Text> : null}
                {last ? <Text style={[styles.line, styles.lineMuted]}>La última vez: {last}</Text> : null}
              </View>
              {hint ? (
                <View style={styles.hint}>
                  <Text style={styles.hintText}>{hint.text}</Text>
                  <Button variant="secondary" label={progressionVerb(hint)} onPress={() => onApplyHint(i)} style={styles.hintButton} />
                </View>
              ) : null}
              {onRest && draft.done.flat().some(Boolean) ? <Button variant="ghost" label="Descansar" onPress={onRest} /> : null}
            </>
          )}
        </View>
      </ScrollView>

      <BottomSheet visible={more} title={exerciseName(ex.exercise_id)} onClose={() => setMore(false)}>
        <Group>
          <GroupBox>
            {/* Qué tan pesada se sintió: opcional. Afina la fatiga (core/fatigue.ts) mejor que el esfuerzo de toda la sesión. */}
            <Text style={styles.name}>Esfuerzo de la serie</Text>
            <Choice label="Esfuerzo de la serie, de 6 a 10" fill options={EFFORT} value={set.rpe ?? null} onChange={(v) => onChangeSet(i, j, { rpe: v === set.rpe ? undefined : v })} />
          </GroupBox>
          <LinkRow label="Tipo de serie" value={SET_KIND_NAME[kind]} onPress={() => onChangeSet(i, j, setKindPatch(nextSetKind(kind)))} />
          {canSide ? <LinkRow label="Peso" value={set.per_side ? 'Por lado' : 'Total'} onPress={() => onPerSide(i, !set.per_side)} /> : null}
        </Group>
        <Group>
          <LinkRow
            label="Cambiar ejercicio"
            value=""
            onPress={() => {
              setMore(false);
              onReplace(i);
            }}
          />
          {onActions ? (
            <LinkRow
              label="Me duele o no me gusta"
              value=""
              onPress={() => {
                setMore(false);
                onActions(i);
              }}
            />
          ) : null}
          <LinkRow
            label="Ver el entreno como lista"
            value=""
            onPress={() => {
              setMore(false);
              onList();
            }}
          />
        </Group>
      </BottomSheet>
    </View>
  );
}

/** Arriba: volver, qué ejercicio es y lo que se usa poco. */
function Head({ title, sub, onBack, onMore }: { title: string; sub?: string; onBack: () => void; onMore?: () => void }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.head, { paddingTop: insets.top + space.sm }]}>
      <RoundButton icon="down" label="Volver a Hoy" onPress={onBack} />
      <View style={styles.headText}>
        <Text accessibilityRole="header" style={styles.headTitle} numberOfLines={1}>
          {title}
        </Text>
        {sub ? <Text style={styles.headSub}>{sub}</Text> : null}
      </View>
      {onMore ? <RoundButton icon="more" label="Esfuerzo, tipo de serie y más" onPress={onMore} /> : <View style={styles.headSpace} />}
    </View>
  );
}

/** Un valor con − y + a los lados. */
function Stepper({ label, value, step, onChange }: { label: string; value: number | undefined; step: number; onChange: (v: number | undefined) => void }) {
  const styles = useStyles();
  return (
    <View style={styles.stepper}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Menos ${label}`} onPress={() => onChange(nudge(value, -1, step))} style={({ pressed }) => [styles.step, pressed && styles.pressed]}>
        <Text style={styles.stepText}>−</Text>
      </Pressable>
      <Text style={styles.stepLabel} numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={`${value ?? 'sin'} ${label}`}>
        {label}
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Más ${label}`} onPress={() => onChange(nudge(value, 1, step))} style={({ pressed }) => [styles.step, pressed && styles.pressed]}>
        <Text style={styles.stepText}>+</Text>
      </Pressable>
    </View>
  );
}

const STROKE = 24;

/** El descanso: el disco hecho aro, que se vacía, con el reloj al centro. El reloj ya va al tamaño del aro: no crece con la letra. */
function Ring({ size, left, total, tone, next }: { size: number; left: number; total: number; tone: Tone; next?: string }) {
  const styles = useStyles();
  const { color } = useTheme();
  const r = (size - STROKE) / 2;
  const length = 2 * Math.PI * r;
  const part = Math.max(0, Math.min(1, left / Math.max(1, total)));
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={color.fill} strokeWidth={STROKE} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={tone.solid}
          strokeWidth={STROKE}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${length * part} ${length}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.over}>
        <Text maxFontSizeMultiplier={1.15} style={styles.ringLabel}>Descanso</Text>
        <Text maxFontSizeMultiplier={1} style={[styles.ringClock, { fontSize: size * 0.27, lineHeight: size * 0.33 }]} accessibilityLiveRegion="polite">
          {clock(left)}
        </Text>
        {next ? (
          <Text maxFontSizeMultiplier={1.15} style={styles.ringNext} numberOfLines={2}>
            {next}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ color }) => ({
  scroll: { flex: 1, backgroundColor: color.bg },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingBottom: space.sm, gap: space.sm },
  headText: { flex: 1, alignItems: 'center' },
  headTitle: { ...type.headline, color: color.text },
  headSub: { ...type.small, color: color.muted },
  headSpace: { width: 44 },
  body: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.xl + 4, paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.lg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xl, padding: space.xl },
  centerText: { textAlign: 'center' },
  sets: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'center' },
  set: { width: 34, height: 6, borderRadius: 3, backgroundColor: color.fill },
  setNow: { backgroundColor: color.text },
  over: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center', padding: space.xxl },
  over1: { ...type.heading, fontFamily: type.headline.fontFamily, color: color.accentText },
  over3: { ...type.headline, color: color.accentText },
  bigRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  big: { fontFamily: type.large.fontFamily, letterSpacing: -5, color: color.accentText, fontVariant: ['tabular-nums'] },
  bigUnit: { ...type.heading, fontFamily: type.headline.fontFamily, color: color.accentText },
  pressedDisc: { transform: [{ scale: 0.965 }] },
  // Mismo alto con o sin descanso: así el disco no brinca.
  below: { alignSelf: 'stretch', alignItems: 'center', minHeight: 150, gap: space.lg },
  feel: { alignSelf: 'stretch', gap: space.sm },
  row: { flexDirection: 'row', alignSelf: 'stretch', gap: 10 },
  third: { flex: 1, minHeight: 58, paddingHorizontal: space.sm },
  stepper: { flex: 1, height: 60, borderRadius: radius.pill, backgroundColor: color.fill, flexDirection: 'row', alignItems: 'center' },
  step: { width: 54, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: type.body.fontFamily, fontSize: 28, lineHeight: 34, color: color.text },
  stepLabel: { ...type.headline, color: color.text, flex: 1, textAlign: 'center' },
  pressed: { opacity: 0.5 },
  lines: { alignItems: 'center', gap: 2 },
  line: { ...type.sub, color: color.text, textAlign: 'center', fontVariant: ['tabular-nums'] },
  lineMuted: { color: color.muted },
  hint: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: color.card, borderRadius: radius.xl, paddingLeft: space.lg + 2, paddingRight: space.sm, paddingVertical: space.sm },
  hintText: { ...type.sub, color: color.text, flex: 1 },
  hintButton: { minHeight: 44, paddingHorizontal: space.lg + 2 },
  name: { ...type.body, color: color.text },
  ringLabel: { ...type.heading, fontFamily: type.headline.fontFamily, color: color.text },
  ringClock: { fontFamily: type.large.fontFamily, letterSpacing: -3, color: color.text, fontVariant: ['tabular-nums'] },
  ringNext: { ...type.label, color: color.text, textAlign: 'center' },
}));
