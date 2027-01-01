// «Cambiar el día» (decisión 0050): cómo llegas y cuánto tiempo tienes, a un toque, y si lo que propuso Hoy no tocaba.
// Y el entrenador: le cuentas cómo llegas con tus palabras («vengo desvelado, me molesta la rodilla y mañana rolo») y
// ajusta el día. También contesta preguntas de tu historial («¿cuándo hice 100 en banca?»).
// La IA solo lee lo que dijiste; qué entrenar lo deciden las reglas (packages/core/src/coach.ts, decisión 0012).
// Antes que nada busca señales de alarma (core/alarm.ts, decisión 0085): con una, el texto no sale del teléfono y dice a quién llamar.
// Sin señal o sin cuota, lee con las reglas del teléfono: entiende menos, pero no te deja sin respuesta.
import { parseCoachRead, type CoachRead } from '@rolar/catalog';
import { afterNo, alarmsIn, coachPlan, isEmptyRead, localDate, MISS_NAME, missesFor, missOf, readByRules, saysSick, withAlarm, type Alarm, type AlarmKind, type CoachPlan, type DayOption } from '@rolar/core';
import { randomUUID } from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { AlarmHelp } from '@/components/AlarmHelp';
import { ask, Body, Button, Card, Choice, Field, Group, LinkRow, Muted, Rule, Title } from '@/components/ui';
import { useOnAwake, useToday } from '@/lib/awake';
import { useBodyEnergy } from '@/lib/body-energy';
import { useCached } from '@/lib/cache';
import { useComebacks } from '@/lib/comebacks';
import { contextOf, sheetOf } from '@/lib/day-plan';
import { useDictation } from '@/lib/dictation';
import { dayKey } from '@/lib/draft';
import { fetchDay, withPending, type PainRow } from '@/lib/history';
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

/** De donde viniste o, si se abrió directo, a Hoy. */
const home = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function Entrenador() {
  const styles = useStyles();
  const { id: userId, created_at: since } = useSession().session!.user;
  const today = useToday();
  const outbox = useOutbox();
  const day = useCached(dayKey(userId), fetchDay);
  // Si se abrió directo (un enlace, un aviso) nadie más trae el día: antes se quedaba en «Cargando tu día».
  const load = day.reload;
  useOnAwake(useCallback(() => void load(), [load]));
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ plan: CoachPlan; byRules: boolean; at: number; minutes: number | null } | null>(null);
  const [pick, setPick] = useState(0);
  const [prefs, changePrefs] = usePrefs();
  const body = useBodyEnergy(today, prefs.health);
  /** Lo que se pregunta, o la señal que se acaba de contar (`local`: la leyó el teléfono). La del día se queda aunque salgas y vuelvas. */
  const [asked, setAsked] = useState<(Alarm & { local?: true }) | null>(null);
  /** Las señales de este texto que ya dijo que no eran. */
  const [no, setNo] = useState<AlarmKind[]>([]);
  /** Contestó que era solo el músculo: ya se entendió, aunque no haya nada más que leer. */
  const [muscle, setMuscle] = useState(false);
  const saved = prefs.alarm?.day === today && prefs.alarm.level === 'now' ? prefs.alarm : null;
  const alarm: (Alarm & { local?: true }) | null = asked ?? (saved && { kind: saved.kind, level: 'now' });
  const { lowered } = useComebacks();
  const { misses, add: addMiss, undo: undoMiss } = useMisses();
  const proposed = optionFrom(useLocalSearchParams<{ propuso?: string }>().propuso);
  const { minutes, setMinutes } = useTimeToday(today);

  // Una frase dictada se suma a lo escrito; se apaga sola al terminar.
  const dictation = useDictation(
    (heard) => {
      setText((t) => `${t}${t.trim() ? ' ' : ''}${heard}`.slice(0, MAX));
      setNo([]);
      setResult(null);
    },
    { keepOpen: false },
  );

  const data = useMemo(() => (day.data ? withPending(day.data, outbox.entries) : null), [day.data, outbox.entries]);

  // Ya se guardó al tocarlo: si solo dijiste esto, «Listo» regresa a Hoy, que ya se acomodó.
  const energy = data?.energy[localDate(new Date())] ?? null;

  /** Con una señal de alarma, ese día no se propone entreno. Se guarda qué fue, nunca lo que escribiste. */
  function raise(kind: AlarmKind, local: boolean) {
    changePrefs({ alarm: withAlarm(kind, today, readPrefs(userId).alarm) });
    setAsked({ kind, level: 'now', ...(local ? { local: true as const } : {}) });
  }

  /** `answered`: las señales que ya dijo que no eran. Con una, lo escrito ya no sale del teléfono: se lee aquí. */
  async function listen(answered: AlarmKind[] = []) {
    const calm = answered.length > 0;
    if (!text.trim()) return;
    // Primero, con o sin señal y antes de mandar nada: lo que no espera a un entrenador.
    if (!calm) setMuscle(false);
    const sign = alarmsIn(text).find((a) => !answered.includes(a.kind));
    if (sign?.level === 'now') return raise(sign.kind, true);
    if (sign) return setAsked(sign);
    if (!data) return;
    setBusy(true);
    const now = new Date();
    const today = localDate(now);
    // «Me enfermé»: no hay nada que acomodar. Hoy lo dice y pregunta cuándo estés bien.
    if (saysSick(text)) {
      changePrefs({ sick: { since: today, until: null } });
      scheduleGymReminders(null, null);
      setBusy(false);
      home();
      return;
    }
    const cloud = calm ? null : await askCloud(text.trim(), today);
    // Las palabras del teléfono no la vieron, pero la IA sí.
    if (cloud?.alarm) {
      setBusy(false);
      return raise(cloud.alarm, false);
    }
    const heard = cloud ?? readByRules(text, today);
    // Si no dijiste el tiempo, vale el del botón. Una pregunta de tu historial no lo lleva.
    const time = heard.minutes ?? (heard.kind === 'question' ? null : minutes);
    const read = time === null ? heard : { ...heard, minutes: time };
    const mine = readPrefs(userId);
    // Con lo mismo que Hoy (tus días de gym, tu plan, «No me tocaba»): si no, las dos pantallas dirían cosas distintas.
    const ctx = contextOf(data, now, mine, since, body?.energy ?? null);
    setResult({ plan: coachPlan(ctx, read, { templates: readTemplates(userId), misses: readMisses(userId), sheet: sheetOf(userId, mine, ctx) }), byRules: !cloud, at: now.getTime(), minutes: time });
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
    home();
  }

  /** «Es solo el músculo», «Me entendiste mal»: se quita y, si había algo escrito, se lee como siempre. */
  function calmDown(a: Alarm) {
    const go = () => {
      const seen = [...no, a.kind];
      setNo(seen);
      setAsked(null);
      changePrefs({ alarm: afterNo(a, today, readPrefs(userId).alarm) });
      setMuscle(a.level === 'ask' && a.kind === 'chest');
      void listen(seen);
    };
    // Quitar el aviso regresa el entreno a Hoy: no puede pasar por un toque de más.
    if (a.level === 'now') ask('¿Quitar el aviso?', 'Hazlo solo si no era eso. Si te sientes mal, llama.', 'Quitar', go);
    else go();
  }

  if (alarm)
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <AlarmHelp alarm={alarm} local={!!alarm.local} onYes={() => raise(alarm.kind, true)} onNo={() => calmDown(alarm)} onDone={home} />
      </ScrollView>
    );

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
          setNo([]);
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
      {!result && <Button label="Listo" onPress={text.trim() ? () => void listen(no) : home} disabled={!text.trim() && (!data || (!energy && !minutes))} busy={busy} />}
      {!result && proposed && (
        <Group title="Lo que propuse no va" note={`Propuse: ${proposed.title}. Se acomoda ahora mismo y queda anotado en este teléfono.`} style={styles.wrong}>
          {missesFor(proposed).map((kind) => (
            <LinkRow
              key={kind}
              label={MISS_NAME[kind]}
              value=""
              onPress={() => {
                addMiss(missOf(proposed, kind, localDate(new Date())));
                home();
              }}
            />
          ))}
          {misses.some((m) => m.day === localDate(new Date())) && (
            <LinkRow
              label="Deshacer lo que dije hoy"
              value=""
              onPress={() => {
                undoMiss(localDate(new Date()));
                home();
              }}
            />
          )}
        </Group>
      )}
      {!data && !day.error && <Muted>Cargando tu día.</Muted>}
      {!data && day.error && (
        <Card>
          <Body>No pude traer tu día. {day.error}</Body>
          <Button variant="secondary" label="Reintentar" onPress={() => void load()} />
        </Card>
      )}

      {plan?.answer && <Text style={styles.answer}>{plan.answer}</Text>}

      {nothing && (
        <Body>
          {muscle ? 'Bien. Hoy no cargues lo que está adolorido. Si cambia o aparece algo más, cuéntamelo.' : 'No saqué nada en claro. Dilo de otra forma, o toca arriba cómo llegas y cuánto tiempo tienes.'}
        </Body>
      )}

      {plan && plan.understood.length > 0 && (
        <Card style={styles.block}>
          <Text style={styles.label}>Entendí</Text>
          {plan.understood.map((line, k) => (
            <Text key={k} style={styles.line}>
              {line}
            </Text>
          ))}
          {result!.byRules && <Muted>Leído en tu teléfono: solo lo más claro.</Muted>}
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
