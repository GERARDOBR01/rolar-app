// Revisar: la sesión como bitácora. Arriba solo lo que hay que contestar; cada línea se toca para corregirla;
// lo que se oyó queda plegado, con el audio original. Nada se guarda sin «Guardar» (docs/ESENCIA.md).
// Si la voz no dio un registro, se captura a mano desde aquí. Volver a guardar un registro viejo lo reemplaza.
import type { GymLog, GymSet } from '@rolar/catalog';
import {
  addExercise,
  addSet,
  capitalize,
  dismissUnknown,
  emptyLog,
  localDate,
  longDate,
  markSure,
  prepareConfirmation,
  questionsFor,
  removeExercise,
  removeSet,
  replaceExercise,
  resolveUnknown,
  setPerSide,
  setUnit,
  updateSession,
  updateSet,
  type LearnedAlias,
  type Question,
} from '@rolar/core';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AboveKeyboard } from '@/components/AboveKeyboard';
import { AudioReplay } from '@/components/AudioReplay';
import { ExercisePicker } from '@/components/ExercisePicker';
import { ExerciseLine, SessionFields } from '@/components/LogEditor';
import { ask, askDelete, Button, Muted, Rule, SectionTitle } from '@/components/ui';
import { sessionMeta } from '@/lib/history';
import { useOutbox } from '@/lib/outbox';
import { errorMessage, supabase, timeoutSignal } from '@/lib/supabase';
import { makeStyles, radius, space, type, useTheme } from '@/theme';

interface ParseRow {
  id: string;
  status: 'pending' | 'confirmed' | 'rejected';
  created_at: string;
  transcript: string | null;
  log_json: GymLog | null;
  confirmed_json: GymLog | null;
  ground_notes: string[];
  errors: string[];
  fallback_reason: string | null;
  stt_fallback_reason: string | null;
  recording: { recorded_at: string; storage_path: string } | null;
}

type Picking = { kind: 'add' } | { kind: 'replace'; exercise: number } | { kind: 'unknown'; unknown: number; text: string } | null;

export default function Revisar() {
  const styles = useStyles();
  const { color } = useTheme();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const outbox = useOutbox();
  const [row, setRow] = useState<ParseRow | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [log, setLog] = useState<GymLog>(emptyLog());
  const [learned, setLearned] = useState<LearnedAlias[]>([]);
  const [picking, setPicking] = useState<Picking>(null);
  /** El ejercicio que se está corrigiendo (uno a la vez), o la sesión. */
  const [open, setOpen] = useState<number | 'session' | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    supabase
      .from('parses')
      .select(
        'id, status, created_at, transcript, log_json, confirmed_json, ground_notes, errors, fallback_reason, stt_fallback_reason, recording:recordings(recorded_at, storage_path)',
      )
      .eq('id', id)
      .abortSignal(timeoutSignal())
      .single()
      .then(async ({ data, error }) => {
        if (error) return setLoadError(await errorMessage(error));
        const r = data as unknown as ParseRow;
        setRow(r);
        setLog(r.confirmed_json ?? r.log_json ?? emptyLog());
      });
  }, [id, attempt]);

  if (loadError)
    return (
      <Centered>
        <Text style={styles.error}>{loadError}</Text>
        <Button
          variant="secondary"
          label="Reintentar"
          onPress={() => {
            setLoadError(null);
            setAttempt((n) => n + 1);
          }}
        />
      </Centered>
    );
  if (!row) return <Centered><ActivityIndicator color={color.accent} /></Centered>;

  const questions = questionsFor(log);
  const failed = !row.log_json && row.status === 'pending';
  const edit = (next: GymLog) => {
    setLog(next);
    setProblems([]);
  };

  function pick(exerciseId: string) {
    if (!picking) return;
    if (picking.kind === 'add') {
      edit(addSet(addExercise(log, exerciseId), log.exercises.length));
      setOpen(log.exercises.length);
    }
    if (picking.kind === 'replace') edit(replaceExercise(log, picking.exercise, exerciseId));
    if (picking.kind === 'unknown') {
      const r = resolveUnknown(log, picking.unknown, exerciseId);
      edit(r.log);
      if (r.alias) setLearned((l) => [...l.filter((a) => a.term !== r.alias!.term), r.alias!]);
    }
    setPicking(null);
  }

  function changeSet(i: number, j: number, patch: Partial<GymSet>) {
    edit(updateSet(log, i, j, patch));
  }

  function remove(i: number) {
    edit(removeExercise(log, i));
    setOpen(null);
  }

  async function save() {
    const prepared = prepareConfirmation(log);
    if (!prepared.ok) return setProblems(prepared.problems);
    setSaving(true);
    const { error } = await supabase.rpc('confirm_parse', { p_parse_id: row!.id, p_log: prepared.log, p_aliases: learned });
    setSaving(false);
    if (error) return setProblems([await errorMessage(error)]);
    // Hoy muestra la línea de cierre.
    router.back();
  }

  function discard() {
    ask('¿Descartar esta sesión?', 'El audio se queda guardado, pero no cuenta como entrenamiento.', 'Descartar', async () => {
      const { error } = await supabase.from('parses').update({ status: 'rejected' }).eq('id', row!.id);
      if (error) return setProblems([await errorMessage(error)]);
      router.back();
    });
  }

  const when = row.recording?.recorded_at ?? row.created_at;
  const meta = sessionMeta({ duration_min: log.duration_min ?? null, session_rpe: log.session_rpe ?? null });

  return (
    <>
      <Stack.Screen options={{ title: row.status === 'confirmed' ? 'Tu sesión' : 'Revisar' }} />
      <AboveKeyboard>
        <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.date}>{capitalize(longDate(localDate(new Date(when)), localDate(new Date())))}</Text>

          {failed && (
            <View style={styles.notice}>
              <Text style={styles.noticeTitle}>No te entendí esta vez.</Text>
              <Muted>Captúrala a mano abajo. El audio sigue guardado en tu cuenta.</Muted>
            </View>
          )}

          {questions.length > 0 && (
            <View style={styles.block}>
              <SectionTitle>Antes de guardar</SectionTitle>
              {questions.map((q) => (
                <Ask
                  key={`${q.kind}-${'exercise' in q ? q.exercise : q.unknown}`}
                  q={q}
                  onYes={(i) => edit(markSure(log, i))}
                  onOther={(i) => setPicking({ kind: 'replace', exercise: i })}
                  onAddSet={(i) => {
                    edit(addSet(log, i));
                    setOpen(i);
                  }}
                  onChoose={(k) => setPicking({ kind: 'unknown', unknown: k, text: log.unknown[k]?.guess ?? '' })}
                  onDismiss={(k) => edit(dismissUnknown(log, k))}
                />
              ))}
            </View>
          )}

          <View style={styles.block}>
            <SectionTitle>Tu sesión</SectionTitle>
            {log.exercises.length === 0 && <Muted>Todavía no hay ejercicios.</Muted>}
            {log.exercises.map((ex, i) => (
              <View key={i}>
                {i > 0 && <Rule />}
                <ExerciseLine
                  ex={ex}
                  open={open === i}
                  onToggle={() => setOpen(open === i ? null : i)}
                  onChangeSet={(j, patch) => changeSet(i, j, patch)}
                  onRemoveSet={(j) => edit(removeSet(log, i, j))}
                  onAddSet={() => edit(addSet(log, i))}
                  onReplace={() => setPicking({ kind: 'replace', exercise: i })}
                  onRemove={() => remove(i)}
                  onUnit={(u) => edit(setUnit(log, i, u))}
                  onPerSide={(v) => edit(setPerSide(log, i, v))}
                />
              </View>
            ))}
            <Button variant="ghost" label="+ Agregar ejercicio" onPress={() => setPicking({ kind: 'add' })} style={styles.addExercise} />

            <Rule />
            <Pressable accessibilityRole="button" onPress={() => setOpen(open === 'session' ? null : 'session')} style={styles.line}>
              <Text style={styles.lineName}>Duración y esfuerzo</Text>
              <Text style={styles.lineSets}>{meta || 'Sin decir. Toca para agregar.'}</Text>
            </Pressable>
            {open === 'session' && (
              <SessionFields
                duration={log.duration_min}
                rpe={log.session_rpe}
                onChange={(p) => edit(updateSession(log, { duration_min: p.duration_min || undefined, session_rpe: p.session_rpe }))}
              />
            )}
          </View>

          <Heard row={row} startOpen={failed} />

          {row.status === 'pending' && <Button variant="danger" label="Descartar esta sesión" onPress={discard} />}
          {row.status === 'confirmed' && (
            <Button
              variant="danger"
              label="Borrar esta sesión"
              onPress={() =>
                askDelete(() => {
                  outbox.put('delete', `delete:${row.id}`, { type: 'gym', id: null, parse_id: row.id });
                  router.back();
                }, true)
              }
            />
          )}
        </ScrollView>
      </AboveKeyboard>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.lg) }]}>
        {problems.map((p, k) => (
          <Text key={k} style={styles.error}>
            {p}
          </Text>
        ))}
        <Button label={row.status === 'confirmed' ? 'Guardar cambios' : 'Guardar'} onPress={save} busy={saving} />
      </View>

      <ExercisePicker
        visible={picking !== null}
        title={picking?.kind === 'unknown' ? `¿Qué era «${log.unknown[picking.unknown]?.text ?? ''}»?` : 'Elige el ejercicio'}
        initialQuery={picking?.kind === 'unknown' ? picking.text : ''}
        onPick={pick}
        onClose={() => setPicking(null)}
      />
    </>
  );
}

/** Una pregunta con sus respuestas a la mano. */
function Ask({
  q,
  onYes,
  onOther,
  onAddSet,
  onChoose,
  onDismiss,
}: {
  q: Question;
  onYes: (exercise: number) => void;
  onOther: (exercise: number) => void;
  onAddSet: (exercise: number) => void;
  onChoose: (unknown: number) => void;
  onDismiss: (unknown: number) => void;
}) {
  const styles = useStyles();
  return (
    <View style={styles.ask}>
      <Text style={styles.askText}>{q.text}</Text>
      {q.kind === 'unknown' && q.guess && <Muted>Creo que es {q.guess}.</Muted>}
      <View style={styles.row}>
        {q.kind === 'doubtful' && (
          <>
            <Button label="Sí" onPress={() => onYes(q.exercise)} style={styles.small} />
            <Button variant="secondary" label="Era otro" onPress={() => onOther(q.exercise)} style={styles.small} />
          </>
        )}
        {q.kind === 'no_sets' && <Button variant="secondary" label="Agregar serie" onPress={() => onAddSet(q.exercise)} style={styles.small} />}
        {q.kind === 'unknown' && (
          <>
            <Button label="Elegir ejercicio" onPress={() => onChoose(q.unknown)} style={styles.small} />
            <Button variant="ghost" label="No cuenta" onPress={() => onDismiss(q.unknown)} style={styles.small} />
          </>
        )}
      </View>
    </View>
  );
}

/** Lo que oyó la voz, plegado: la transcripción, lo que ajustó el anclaje y el audio original. */
function Heard({ row, startOpen }: { row: ParseRow; startOpen: boolean }) {
  const styles = useStyles();
  const [open, setOpen] = useState(startOpen);
  return (
    <View style={styles.block}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} hitSlop={13}>
        <Text style={styles.toggle}>{open ? 'Ocultar lo que oí' : 'Ver lo que oí'}</Text>
      </Pressable>
      {open && (
        <View style={styles.heard}>
          <Text style={styles.transcript}>{row.transcript ? `«${row.transcript}»` : 'No hay transcripción.'}</Text>
          {row.errors[0] && <Muted>Por qué no salió: {row.errors[0]}</Muted>}
          {row.ground_notes.map((n, k) => (
            <Muted key={k}>· {n}</Muted>
          ))}
          {(row.stt_fallback_reason || row.fallback_reason) && <Muted>Respondió el respaldo: {row.stt_fallback_reason ?? row.fallback_reason}</Muted>}
          {row.recording && <AudioReplay storagePath={row.recording.storage_path} />}
        </View>
      )}
    </View>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  const styles = useStyles();
  return <View style={[styles.screen, styles.centered]}>{children}</View>;
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.grouped },
  centered: { justifyContent: 'center', alignItems: 'center', padding: space.xl, gap: space.lg },
  content: { paddingHorizontal: space.lg, paddingTop: space.xs, paddingBottom: space.xxl, gap: space.lg },
  date: { ...type.title, color: color.text, paddingHorizontal: space.xs },
  notice: { gap: space.xs, paddingHorizontal: space.xs },
  noticeTitle: { ...type.headline, color: color.warn },
  block: { backgroundColor: color.cell, borderRadius: radius.xl, paddingHorizontal: space.lg + 2, paddingVertical: space.md + 2, gap: space.sm },
  ask: { gap: space.sm, paddingVertical: space.sm },
  askText: { ...type.headline, color: color.text },
  row: { flexDirection: 'row', gap: space.sm, flexWrap: 'wrap', alignItems: 'center' },
  small: { minHeight: 44, paddingHorizontal: space.lg },
  line: { paddingVertical: space.md, gap: 2 },
  lineName: { ...type.headline, color: color.text },
  lineSets: { ...type.sub, color: color.muted, fontVariant: ['tabular-nums'] },
  addExercise: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  toggle: { ...type.label, color: color.accent },
  heard: { gap: space.sm },
  transcript: { ...type.body, color: color.text },
  footer: { paddingHorizontal: space.xl, paddingTop: space.md, gap: space.sm, backgroundColor: color.grouped },
  error: { ...type.sub, color: color.danger },
}));
