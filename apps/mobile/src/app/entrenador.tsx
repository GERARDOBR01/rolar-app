// «Cambiar el día» (decisión 0050): cómo llegas y cuánto tiempo tienes, a un toque, y si lo que propuso Hoy no tocaba.
// Y el entrenador: le cuentas cómo llegas con tus palabras («vengo desvelado, me molesta la rodilla y mañana rolo») y
// ajusta el día. También contesta preguntas de tu historial («¿cuándo hice 100 en banca?»).
// La IA solo lee lo que dijiste; qué entrenar lo deciden las reglas (packages/core/src/coach.ts, decisión 0012).
// Sin señal o sin cuota, lee con las reglas del teléfono: entiende menos, pero no te deja sin respuesta.
import { parseCoachRead, type CoachRead } from '@rolar/catalog';
import { coachPlan, isEmptyRead, localDate, MISS_NAME, missesFor, missOf, readByRules, saysSick, type CoachPlan, type DayOption } from '@rolar/core';
import { randomUUID } from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { Body, Button, Card, Choice, Field, Group, LinkRow, Muted, Rule, Title } from '@/components/ui';
import { useCached } from '@/lib/cache';
import { useComebacks } from '@/lib/comebacks';
import { useDictation } from '@/lib/dictation';
import { dayKey } from '@/lib/draft';
import { dayContext, fetchDay, withPending, type PainRow } from '@/lib/history';
import { readMisses, useMisses } from '@/lib/misses';
import { useOutbox } from '@/lib/outbox';
import { endDay, withCheck } from '@/lib/pains';
import { readPrefs, usePrefs } from '@/lib/prefs';
import { ENERGY } from '@/lib/profile-options';
import { useSession } from '@/lib/session';
import { supabase, timeoutSignal } from '@/lib/supabase';
import { readTemplates } from '@/lib/templates';
import { useTimeToday } from '@/lib/time-today';
import { scheduleGymReminders } from '@/lib/notify';
import { makeStyles, space, type } from '@/theme';

const MAX = 600;
const TIMES = [30, 45, 60].map((value) => ({ value, label: `${value} min` }));

/** Lo que entendió la nube; null si no hay señal, no hay cuota o no sacó nada: entonces leen las reglas. */
async function askCloud(text: string, today: string): Promise<CoachRead | null> {
  try {
    const { data, error } = await supabase.functions.invoke('coach', { body: { text, today }, signal: timeoutSignal(25_000) });
    if (error) return null;
    const read = parseCoachRead((data as { read?: unknown } | null)?.read);
    return read && !isEmptyRead(read) ? read : null;
  } catch {
    return null;
  }
}

/** Lo que Hoy proponía al abrir esto; null si se abrió de otra forma. */
function optionFrom(json: string | undefined): DayOption | null {
  try {
    const o = json ? (JSON.parse(json) as DayOption) : null;
    return o && typeof o.title === 'string' && Array.isArray(o.reasons) ? o : null;
  } catch {
    return null;
  }
}

export default function Entrenador() {
  const styles = useStyles();
  const userId = useSession().session!.user.id;
  const outbox = useOutbox();
  const day = useCached(dayKey(userId), fetchDay);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ plan: CoachPlan; byRules: boolean; at: number; minutes: number | null } | null>(null);
  const [pick, setPick] = useState(0);
  const [, changePrefs] = usePrefs();
  const { lowered } = useComebacks();
  const { misses, add: addMiss, undo: undoMiss } = useMisses();
  const proposed = optionFrom(useLocalSearchParams<{ propuso?: string }>().propuso);
  const { minutes, setMinutes } = useTimeToday(localDate(new Date()));

  // Una frase dictada se suma a lo escrito; se apaga sola al terminar.
  const dictation = useDictation(
    (heard) => {
      setText((t) => `${t}${t.trim() ? ' ' : ''}${heard}`.slice(0, MAX));
      setResult(null);
    },
    { keepOpen: false },
  );

  const data = useMemo(() => (day.data ? withPending(day.data, outbox.entries) : null), [day.data, outbox.entries]);

  // Ya se guardó al tocarlo: si solo dijiste esto, «Listo» regresa a Hoy, que ya se acomodó.
  const energy = data?.energy[localDate(new Date())] ?? null;

  async function listen() {
    if (!data || !text.trim()) return;
    setBusy(true);
    const now = new Date();
    const today = localDate(now);
    // «Me enfermé»: no hay nada que acomodar. Hoy lo dice y pregunta cuándo estés bien.
    if (saysSick(text)) {
      changePrefs({ sick: { since: today, until: null } });
      scheduleGymReminders(null, null);
      setBusy(false);
      router.back();
      return;
    }
    const cloud = await askCloud(text.trim(), today);
    const heard = cloud ?? readByRules(text, today);
    // Si no dijiste el tiempo, vale el del botón. Una pregunta de tu historial no lo lleva.
    const time = heard.minutes ?? (heard.kind === 'question' ? null : minutes);
    const read = time === null ? heard : { ...heard, minutes: time };
    const prefs = readPrefs(userId);
    // Con lo mismo que Hoy (tus días de gym, tu plan, «No me tocaba»): si no, las dos pantallas dirían cosas distintas.
    const ctx = { ...dayContext(data, now, { schedule: prefs.bjj, answered: prefs.bjjAnswered }, prefs.painChecks), gymDays: prefs.gymDays, sick: prefs.sick };
    setResult({ plan: coachPlan(ctx, read, { templates: readTemplates(userId), misses: readMisses(userId) }), byRules: !cloud, at: now.getTime(), minutes: time });
    setPick(0);
    setBusy(false);
  }

  /** Guarda lo que contaste por el buzón, igual que si lo hubieras marcado en Hoy. */
  function save(plan: CoachPlan) {
    const today = plan.ctx.today;
    if (result?.minutes) setMinutes(result.minutes);
    for (const op of plan.ops) {
      if (op.kind === 'checkin') outbox.put('checkin', `checkin:${op.day}`, { day: op.day, energy: op.energy });
      else if (op.kind === 'next_bjj') outbox.put('next_bjj', 'next_bjj', { next_bjj_on: op.date, next_bjj_kind: op.bjj });
      else if (op.kind === 'bjj_done') {
        const id = randomUUID();
        outbox.put('bjj_session', `bjj:${id}`, { id, performed_at: op.at, kind: op.bjj, duration_min: op.minutes, rpe: op.rpe, note: null });
      } else {
        const open = data?.pains.find((p) => p.joint === op.joint);
        const checks = readPrefs(userId).painChecks;
        lowered(open, op.level, today);
        if (op.level === 0) {
          // Como en Hoy y en Dolores: si hacía días que no decías que seguía, se quita el último día que se supo.
          if (open) outbox.put('pain', `pain:${open.id}`, { ...open, ended_on: endDay(open, checks, today) });
        } else {
          // Contar que sigue doliendo también es decir que sigue.
          if (open) changePrefs({ painChecks: withCheck(checks, open.id, today, (data?.pains ?? []).map((p) => p.id)) });
          const row: PainRow = open ? { ...open, level: op.level } : { id: randomUUID(), joint: op.joint, level: op.level, started_on: today, ended_on: null };
          outbox.put('pain', `pain:${row.id}`, row);
        }
      }
    }
  }

  const plan = result?.plan;
  const option = plan?.options.length ? plan.options[pick % plan.options.length]! : null;
  const nothing = plan && !plan.understood.length && !plan.answer;

  function start() {
    if (!plan || !option?.focus) return;
    save(plan);
    router.replace({
      pathname: '/entreno',
      params: { ...(option.template ? { rutina: option.template } : {}), focus: option.focus, ...(option.whole ? { todo: '1' } : {}), suave: option.kind === 'light' ? '1' : '0', ...(option.grow ? { sube: '1' } : {}), ...(option.trim ? { quita: 'tercio' } : {}), ...(option.matwork ? { tapete: '1' } : {}), ...(option.size ? { n: String(option.size) } : {}) },
    });
  }

  function onlySave() {
    if (plan) save(plan);
    router.back();
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Title>Cómo llegas hoy</Title>
      {data && (
        <Choice
          label="Cómo llegas hoy"
          fill
          options={ENERGY}
          value={energy}
          onChange={(energy) => {
            const today = localDate(new Date());
            outbox.put('checkin', `checkin:${today}`, { day: today, energy });
            setResult(null);
          }}
        />
      )}
      {/* Vale solo hoy. Tocarlo otra vez lo quita. */}
      <Choice
        label="Cuánto tiempo tienes hoy"
        fill
        options={TIMES}
        value={minutes}
        onChange={(m) => {
          setMinutes(m === minutes ? null : m);
          setResult(null);
        }}
      />
      <Muted>O dilo con tus palabras: cómo dormiste, qué te duele, cuándo hay jiu jitsu. También puedes preguntar por tu historial.</Muted>
      <Field
        placeholder="Vengo desvelado, me molesta la rodilla y mañana rolo."
        multiline
        maxLength={MAX}
        value={text}
        onChangeText={(t) => {
          setText(t);
          setResult(null);
        }}
        style={styles.input}
        accessibilityLabel="Lo que le cuentas al entrenador"
      />
      {!result && dictation.available && (
        <Button
          variant="secondary"
          label={dictation.listening ? 'Oyendo. Toca para parar' : 'Dictar'}
          onPress={dictation.listening ? dictation.stop : dictation.start}
        />
      )}
      {dictation.notice}
      {!!(dictation.error || dictation.partial) && <Muted>{dictation.error ?? dictation.partial}</Muted>}
      {!result && <Button label="Listo" onPress={text.trim() ? listen : () => router.back()} disabled={!data || (!text.trim() && !energy && !minutes)} busy={busy} />}
      {!result && proposed && (
        <Group title="Lo que propuse no va" note={`Propuse: ${proposed.title}. Se acomoda ahora mismo y queda anotado en este teléfono.`} style={styles.wrong}>
          {missesFor(proposed).map((kind) => (
            <LinkRow
              key={kind}
              label={MISS_NAME[kind]}
              value=""
              onPress={() => {
                addMiss(missOf(proposed, kind, localDate(new Date())));
                router.back();
              }}
            />
          ))}
          {misses.some((m) => m.day === localDate(new Date())) && (
            <LinkRow
              label="Deshacer lo que dije hoy"
              value=""
              onPress={() => {
                undoMiss(localDate(new Date()));
                router.back();
              }}
            />
          )}
        </Group>
      )}
      {!data && !day.error && <Muted>Cargando tu día.</Muted>}

      {plan?.answer && <Text style={styles.answer}>{plan.answer}</Text>}

      {nothing && <Body>No saqué nada en claro. Dilo de otra forma, o toca arriba cómo llegas y cuánto tiempo tienes.</Body>}

      {plan && plan.understood.length > 0 && (
        <Card style={styles.block}>
          <Text style={styles.label}>Entendí</Text>
          {plan.understood.map((line, k) => (
            <Text key={k} style={styles.line}>
              {line}
            </Text>
          ))}
          {result!.byRules && <Muted>Leído sin conexión: solo lo más claro.</Muted>}
          <Rule style={styles.rule} />
          {option && (
            <>
              <Text style={styles.label}>{option.kind === 'rest' ? 'Hoy' : option.kind === 'light' ? 'Hoy toca, suave' : 'Hoy toca'}</Text>
              <Text style={styles.title}>{option.title}</Text>
              {plan.note && pick === 0 && <Text style={styles.note}>{plan.note}</Text>}
              {option.reasons.map((r, k) => (
                <Text key={k} style={styles.line}>
                  {r}
                </Text>
              ))}
            </>
          )}
          <View style={styles.actions}>
            {option?.focus ? <Button label="Guardar y empezar" onPress={start} /> : <Button label="Guardar" onPress={onlySave} />}
            {option?.focus && <Button variant="secondary" label="Solo guardar" onPress={onlySave} />}
            {plan.options.length > 1 && <Button variant="ghost" label="Otra opción" onPress={() => setPick((n) => n + 1)} />}
          </View>
        </Card>
      )}
    </ScrollView>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.xl, gap: space.md, paddingBottom: space.xxl },
  input: { minHeight: 104, paddingTop: space.md, textAlignVertical: 'top' },
  block: { marginTop: space.md },
  wrong: { marginTop: space.lg },
  label: { ...type.label, color: color.muted },
  line: { ...type.body, color: color.text },
  title: { ...type.title, color: color.text },
  note: { ...type.body, color: color.accent },
  answer: { ...type.headline, color: color.text, marginTop: space.md },
  rule: { marginVertical: space.sm },
  actions: { gap: space.sm, marginTop: space.md },
}));
