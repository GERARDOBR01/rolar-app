// Las líneas de una sesión y cómo se corrigen. Lo usan Revisar (lo que dijo la voz) y Entreno (la rutina guiada o lo
// escrito a mano). Cada ejercicio es una línea; al tocarla se abre con sus series, que se ajustan con ±.
// En la rutina guiada, el número de cada serie es también su marca de hecha.
import type { GymExerciseEntry, GymSet } from '@rolar/catalog';
import { barPlates, canSplitLoad, exerciseName, LOAD_NAME, loadMode, MAX_SET, nextSetKind, SET_KIND_MARK, SET_KIND_NAME, setKind, setKindPatch, stepFor, summarizeSets, totalLine } from '@rolar/core';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';

import { NumField } from './NumField';
import { Plates } from './PlateBar';
import { Button, Choice, Field, Muted } from './ui';
import { font, makeStyles, space, type } from '@/theme';
import { usePrefs } from '@/lib/prefs';

const EFFORT = [6, 7, 8, 9, 10].map((n) => ({ value: n, label: String(n) }));
const PER_SIDE = [
  { value: 'total' as const, label: 'Total' },
  { value: 'side' as const, label: 'Por lado' },
];

/**
 * Los anchos de la fila de una serie. En un teléfono de 390 puntos o más, los de siempre; en los angostos se reparte lo que hay:
 * antes la ✕ se salía de la tarjeta en 360, y en 320 no se alcanzaba ni el + del peso.
 */
function rowFit(screen: number) {
  // Lo que queda para los dos campos: sin los márgenes, el número de la serie, la ✕ y los espacios.
  const free = screen - 2 * (space.lg + space.lg + 2) - 73;
  if (free >= 248) return { button: 34, reps: 50, weight: 54 };
  const button = Math.min(34, Math.floor((free - 82) / 4));
  const field = free - 8 - 4 * button;
  return { button, reps: Math.floor(field * 0.38), weight: Math.floor(field * 0.62) };
}

export function ExerciseLine({
  ex,
  open,
  onToggle,
  onChangeSet,
  onRemoveSet,
  onAddSet,
  onReplace,
  onRemove,
  onUnit,
  onPerSide,
  done,
  onToggleDone,
  last,
  tired,
  hint,
  hintLabel,
  onApplyHint,
  superset,
  onSuperset,
  note,
  onNote,
  onActions,
  onMoveUp,
  onMoveDown,
  planning,
}: {
  ex: GymExerciseEntry;
  open: boolean;
  onToggle: () => void;
  onChangeSet: (j: number, patch: Partial<GymSet>) => void;
  onRemoveSet: (j: number) => void;
  onAddSet: () => void;
  onReplace: () => void;
  onRemove: () => void;
  onUnit: (unit: 'kg' | 'lb') => void;
  /** En lo que se cuenta en total (barra, prensa): si el peso es el total o lo de un lado. */
  onPerSide?: (perSide: boolean) => void;
  /** Solo en la rutina guiada: qué series ya se hicieron. */
  done?: boolean[];
  onToggleDone?: (j: number) => void;
  /** «4 de 8 con 85 kg, el lunes». */
  last?: string | null;
  /** «Espalda cargada: hoy, pocas series.» (tiredNote). */
  tired?: string | undefined;
  /** «Llegaste a 12 en todas: sube a 32.5 kg y vuelve a 8.», con el botón para aceptarlo. */
  hint?: string | null;
  /** «Subir» o «Bajar» (progressionVerb). */
  hintLabel?: string;
  onApplyHint?: () => void;
  /** Si va en superserie con el que sigue (o si no hay siguiente, undefined): el botón une o separa. */
  superset?: 'linked' | 'single';
  onSuperset?: () => void;
  /** Tu nota fija de este ejercicio («asiento en 4»), y cómo cambiarla. */
  note?: string;
  onNote?: (text: string) => void;
  /** En la rutina de hoy: Cambiar, Me duele, No me gusta, Quitar hoy (components/ExerciseActions.tsx). Mantener presionado el nombre lo abre. */
  onActions?: () => void;
  /** En el editor de rutinas: subir o bajar el ejercicio (sin esto, no se ofrece). */
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  /** Una rutina que se planea, no una sesión hecha: sin esfuerzo por serie. */
  planning?: boolean;
}) {
  const styles = useStyles();
  const doubtful = ex.confidence === 'doubtful';
  const [prefs] = usePrefs();
  const fit = rowFit(useWindowDimensions().width);
  const unit = ex.sets.find((s) => s.unit)?.unit ?? prefs.unit;
  const timed = ex.sets.length > 0 && ex.sets.every((s) => s.duration_s !== undefined);
  // Cómo se cuenta el peso: en mancuernas y a una mano lo dice el ejercicio; en lo demás se elige total o por lado.
  const mode = loadMode(ex.exercise_id);
  const perSide = ex.sets.some((s) => s.weight !== undefined && s.per_side);
  const nDone = done?.filter(Boolean).length ?? 0;
  const complete = done !== undefined && done.length > 0 && nDone === done.length;
  // El esfuerzo por serie es opcional: se abre aquí para no llenar la línea. Si ya hay alguno anotado, abre abierto.
  const [effort, setEffort] = useState(() => ex.sets.some((s) => s.rpe !== undefined));
  const [writing, setWriting] = useState<string | null>(null);

  // Un peso sin unidad no es válido: si no se dijo, va la del ejercicio (o la de tus preferencias, en Tú).
  const change = (j: number, patch: Partial<GymSet>) => {
    const set = ex.sets[j];
    if (patch.weight !== undefined && !set?.unit && !patch.unit) patch = { ...patch, unit };
    if (patch.weight === undefined && 'weight' in patch) patch = { ...patch, unit: undefined };
    onChangeSet(j, patch);
  };

  // Los discos de la serie que sigue: solo lo que va en barra, y con el peso total.
  const plates = !planning && done ? barPlates(ex.sets.find((_, j) => !done[j]), ex.exercise_id, prefs.gear) : null;

  return (
    <View style={[doubtful && styles.doubtful]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityHint={open ? 'Cierra la edición' : 'Abre para corregir'}
        onPress={onToggle}
        {...(onActions ? { onLongPress: onActions } : {})}
        style={({ pressed }) => [styles.line, pressed && styles.pressed]}
      >
        <View style={styles.lineHead}>
          <Text style={[styles.lineName, open && styles.lineNameOpen, complete && styles.lineNameDone]}>{exerciseName(ex.exercise_id)}</Text>
          {doubtful && <Text style={styles.mark}>¿?</Text>}
          {done !== undefined && done.length > 0 && (
            <Text style={[styles.count, complete && styles.countDone]}>
              {nDone}/{done.length}
            </Text>
          )}
        </View>
        <Text style={styles.lineSets}>{summarizeSets(ex.sets, ex.exercise_id)}</Text>
        {note && !open ? <Text style={styles.note}>{note}</Text> : null}
        {last && !open && <Muted>La última vez: {last}</Muted>}
        {hint && !open && <Text style={styles.hintText}>{hintLabel === 'Bajar' ? 'Toca para ver: hoy conviene bajar un poco.' : 'Toca para ver: hoy puedes subir.'}</Text>}
      </Pressable>

      {open && (
        <View style={styles.editor}>
          {onNote &&
            (writing !== null ? (
              <View style={styles.noteEdit}>
                <Field
                  value={writing}
                  onChangeText={setWriting}
                  placeholder="Asiento en 4, agarre cerrado..."
                  accessibilityLabel={`Nota fija de ${exerciseName(ex.exercise_id)}`}
                  autoFocus
                />
                <Button
                  variant="secondary"
                  label="Guardar nota"
                  onPress={() => {
                    onNote(writing);
                    setWriting(null);
                  }}
                  style={styles.small}
                />
              </View>
            ) : (
              <Pressable accessibilityRole="button" hitSlop={12} onPress={() => setWriting(note ?? '')}>
                <Text style={note ? styles.note : styles.link}>{note ? `${note} (cambiar)` : '+ Nota fija para este ejercicio'}</Text>
              </Pressable>
            ))}
          {tired && <Text style={styles.note}>{tired}</Text>}
          {last && (
            <View style={styles.lastRow}>
              <Muted style={styles.lastText}>La última vez: {last}</Muted>
              <Pressable
                accessibilityRole="link"
                hitSlop={12}
                onPress={() => router.push({ pathname: '/ejercicio/[id]', params: { id: ex.exercise_id } })}
              >
                <Text style={styles.link}>Su progreso</Text>
              </Pressable>
            </View>
          )}
          {hint && onApplyHint && (
            <View style={styles.hint}>
              <Text style={styles.hintText}>{hint}</Text>
              <Button variant="secondary" label={hintLabel ?? 'Subir'} onPress={onApplyHint} style={styles.hintButton} />
            </View>
          )}
          {ex.sets.length > 0 && !timed && canSplitLoad(ex.exercise_id) && onPerSide && (
            <View style={styles.load}>
              <Choice
                label="El peso: total o lo de un lado"
                fill
                options={PER_SIDE}
                value={perSide ? 'side' : 'total'}
                onChange={(v) => onPerSide(v === 'side')}
              />
            </View>
          )}
          {ex.sets.length > 0 && !timed && mode !== 'total' && <Muted>El peso, {LOAD_NAME[mode]}.</Muted>}
          {ex.sets.length > 0 && (
            <View style={styles.setRow}>
              <Text style={styles.setNum} />
              <Text style={[styles.colHead, { width: fit.reps + 2 * fit.button + 4 }]}>{timed ? 'segundos' : 'reps'}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Peso en ${unit === 'kg' ? 'kilos' : 'libras'}. Toca para cambiar`}
                onPress={() => onUnit(unit === 'kg' ? 'lb' : 'kg')}
                hitSlop={13}
                style={{ width: fit.weight + 2 * fit.button + 4 }}
              >
                <Text style={[styles.colHead, styles.unitHead]}>peso · {unit}</Text>
              </Pressable>
            </View>
          )}
          {ex.sets.map((s, j) => (
            <View key={j}>
              <View style={styles.setRow}>
                {onToggleDone ? (
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: !!done?.[j] }}
                    accessibilityLabel={`Serie ${j + 1} hecha`}
                    accessibilityHint="Mantén presionado para cambiar el tipo de serie"
                    onPress={() => onToggleDone(j)}
                    onLongPress={() => onChangeSet(j, setKindPatch(nextSetKind(setKind(s))))}
                    hitSlop={8}
                    style={[styles.check, done?.[j] && styles.checkOn]}
                  >
                    <Text style={[styles.checkText, done?.[j] && styles.checkTextOn]}>{SET_KIND_MARK[setKind(s)] ?? j + 1}</Text>
                  </Pressable>
                ) : (
                  <Text style={styles.setNum}>{j + 1}</Text>
                )}
                {s.duration_s !== undefined ? (
                  <NumField
                    label={`segundos, serie ${j + 1}`}
                    showLabel={false}
                    width={fit.reps}
                    button={fit.button}
                    step={stepFor('duration_s')}
                    max={MAX_SET.duration_s}
                    value={s.duration_s}
                    onChange={(v) => change(j, { duration_s: v })}
                  />
                ) : (
                  <NumField label={`reps, serie ${j + 1}`} showLabel={false} int width={fit.reps} button={fit.button} step={stepFor('reps')} max={MAX_SET.reps} value={s.reps} onChange={(v) => change(j, { reps: v })} />
                )}
                <NumField
                  label={`peso, serie ${j + 1}`}
                  showLabel={false}
                  width={fit.weight}
                  button={fit.button}
                  step={stepFor('weight', s.unit ?? unit)}
                  max={MAX_SET.weight}
                  value={s.weight}
                  onChange={(v) => change(j, { weight: v })}
                />
                <Pressable accessibilityRole="button" accessibilityLabel={`Quitar serie ${j + 1}`} onPress={() => onRemoveSet(j)} hitSlop={{ top: 14, bottom: 14, left: 4, right: 16 }}>
                  <Text style={styles.remove}>✕</Text>
                </Pressable>
              </View>
              {extras(s, ex.exercise_id, effort) ? <Text style={styles.extra}>{extras(s, ex.exercise_id, effort)}</Text> : null}
              {effort && (
                <View style={styles.effort}>
                  <Choice
                    label={`Esfuerzo de la serie ${j + 1}, de 6 a 10`}
                    fill
                    options={EFFORT}
                    value={s.rpe ?? null}
                    onChange={(v) => onChangeSet(j, { rpe: v === s.rpe ? undefined : v })}
                  />
                </View>
              )}
            </View>
          ))}
          {plates && <Plates {...plates} />}
          <View style={styles.row}>
            <Button variant="ghost" repeat label="+ Serie" onPress={onAddSet} style={styles.small} />
            {ex.sets.length > 0 && !planning && (
              <Button variant="ghost" label={effort ? 'Ocultar esfuerzo' : 'Esfuerzo'} onPress={() => setEffort((e) => !e)} style={styles.small} />
            )}
            {onMoveUp && <Button variant="ghost" label="Subir" onPress={onMoveUp} style={styles.small} />}
            {onMoveDown && <Button variant="ghost" label="Bajar" onPress={onMoveDown} style={styles.small} />}
            <Button variant="ghost" label="Cambiar ejercicio" onPress={onReplace} style={styles.small} />
            {onActions && <Button variant="ghost" label="Me duele o no me gusta" onPress={onActions} style={styles.small} />}
            {superset && onSuperset && (
              <Button
                variant="ghost"
                label={superset === 'linked' ? 'Separar del siguiente' : 'Superserie con el siguiente'}
                onPress={onSuperset}
                style={styles.small}
              />
            )}
            <Button variant="danger" label="Quitar" onPress={onRemove} style={styles.small} />
          </View>
        </View>
      )}
    </View>
  );
}

/** Duración y esfuerzo de la sesión, con ±. */
export function SessionFields({
  duration,
  rpe,
  onChange,
}: {
  duration: number | undefined;
  rpe: number | undefined;
  onChange: (patch: { duration_min?: number; session_rpe?: number }) => void;
}) {
  const styles = useStyles();
  return (
    <View style={styles.sessionFields}>
      <NumField label="minutos" gap={space.xl} int width={56} step={5} max={600} value={duration} onChange={(v) => onChange({ duration_min: v, session_rpe: rpe })} />
      <NumField
        label="esfuerzo 1-10"
        gap={space.xl}
        width={48}
        step={1}
        max={10}
        value={rpe}
        onChange={(v) => onChange({ duration_min: duration, session_rpe: v === undefined ? undefined : Math.max(1, v) })}
      />
    </View>
  );
}

/**
 * Lo demás de la serie, en palabras: lo que se dijo y no se edita aquí (RPE, RIR, tipo…), y el total si el peso es
 * el de un lado («100 kg en total»). Sin el esfuerzo si ya se ve en sus botones.
 */
function extras(s: GymSet, exerciseId: string, effortShown = false): string {
  return [
    totalLine(s, exerciseId),
    !effortShown && s.rpe !== undefined && `esfuerzo ${s.rpe}`,
    s.rir !== undefined && (s.rir === 0 ? 'al límite' : `te quedaban ${s.rir}`),
    setKind(s) !== 'normal' ? SET_KIND_NAME[setKind(s)] : s.set_type && s.set_type !== 'working' && s.set_type,
    s.tempo && `tempo ${s.tempo}`,
  ]
    .filter(Boolean)
    .join(' · ');
}

const useStyles = makeStyles(({ color }) => ({
  row: { flexDirection: 'row', gap: space.sm, flexWrap: 'wrap', alignItems: 'center' },
  load: { maxWidth: 280 },
  small: { minHeight: 44, paddingHorizontal: space.md },
  effort: { paddingLeft: 40, paddingTop: space.xs },
  note: { ...type.sub, color: color.accent },
  noteEdit: { gap: space.sm },
  doubtful: { borderLeftWidth: 3, borderLeftColor: color.warn, paddingLeft: space.md },
  line: { paddingVertical: space.md, gap: 2 },
  pressed: { opacity: 0.6 },
  lineHead: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  lineName: { ...type.headline, color: color.text, flexShrink: 1 },
  lineNameOpen: { color: color.accent },
  lineNameDone: { color: color.muted },
  mark: { ...type.label, color: color.warn },
  count: { marginLeft: 'auto', fontFamily: font.medium, fontSize: 14, color: color.muted, fontVariant: ['tabular-nums'] },
  countDone: { color: color.ok },
  lineSets: { ...type.sub, color: color.muted, fontVariant: ['tabular-nums'] },
  editor: { gap: space.sm, paddingBottom: space.md },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  setNum: { fontFamily: font.medium, color: color.muted, width: 32, textAlign: 'center', fontVariant: ['tabular-nums'] },
  colHead: { textAlign: 'center', ...type.small, color: color.muted },
  lastRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.md },
  lastText: { flex: 1 },
  link: { ...type.sub, fontFamily: font.medium, color: color.accent },
  hint: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.xs },
  hintText: { ...type.sub, color: color.accent, flex: 1 },
  hintButton: { minHeight: 44, paddingHorizontal: space.md },
  unitHead: { color: color.accent, fontFamily: font.medium },
  check: { width: 32, height: 32, borderRadius: 16, borderWidth: 1.5, borderColor: color.faint, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: color.accentSolid, borderColor: color.accentSolid },
  checkText: { fontFamily: font.medium, fontSize: 13, color: color.muted, fontVariant: ['tabular-nums'] },
  checkTextOn: { color: color.accentText },
  extra: { ...type.small, color: color.muted, marginLeft: 40 },
  remove: { fontSize: 18, color: color.muted, paddingHorizontal: space.xs },
  sessionFields: { flexDirection: 'row', gap: space.xl, paddingBottom: space.md },
}));
