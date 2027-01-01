// Jiu jitsu: anotar una sesión (tipo, minutos y esfuerzo) o marcar cuándo es la próxima. Las dos cosas cambian lo que
// Hoy recomienda: rolar carga agarre, espalda, abdomen y cuello, y pierna un día antes de rolar deja muy cansado.
// «Para la próxima» (lo que te falta mejorar) vuelve a salir en Hoy antes de tu siguiente clase. Al guardar una sesión
// nueva sale «Hecho», como en el gym. Todo va al buzón de salida: funciona sin señal.
//   /jiu-jitsu?modo=anotar                          anotar una sesión
//   /jiu-jitsu?modo=anotar&id=…&kind=…&at=…&minutes=…&rpe=…&note=…   corregir una ya anotada (desde Diario)
//   /jiu-jitsu?modo=proximo                         marcar la próxima
import {
  addDays,
  bjjDefaults,
  BJJ_KIND_NAME,
  BJJ_TOPICS,
  capitalize,
  composeBjjNote,
  futureDay,
  intentionIdeas,
  isPlannedMat,
  liveIntention,
  localDate,
  matHomework,
  parseBjjNote,
  relativeDay,
  SUBMISSIONS,
  type BjjKind,
} from '@rolar/core';
import { randomUUID } from 'expo-crypto';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { AboveKeyboard } from '@/components/AboveKeyboard';
import { NumField } from '@/components/NumField';
import { Persona } from '@/components/Persona';
import { askDelete, Button, Choice, Field, Group, GroupBox, LinkRow, Muted, Toggles } from '@/components/ui';
import { readCache } from '@/lib/cache';
import { dayKey } from '@/lib/draft';
import { activitiesOf, withPending, type DayData } from '@/lib/history';
import { readIntention } from '@/lib/intention';
import { useOutbox } from '@/lib/outbox';
import { readPrefs } from '@/lib/prefs';
import { useSession } from '@/lib/session';
import { kindTone, makeStyles, space, type, useTheme } from '@/theme';

const KINDS = (Object.keys(BJJ_KIND_NAME) as BjjKind[]).map((k) => ({ value: k, label: capitalize(BJJ_KIND_NAME[k]) }));
const GI = [
  { value: 'gi', label: 'Con kimono' },
  { value: 'no-gi', label: 'Sin kimono' },
];
const WORKED = [
  { value: 'yes', label: 'La trabajé' },
  { value: 'no', label: 'Hoy no' },
];
const SUBS = SUBMISSIONS.map((s) => ({ value: s as string, label: capitalize(s) }));
const isKind = (k: string | undefined): k is BjjKind => !!k && k in BJJ_KIND_NAME;

export default function JiuJitsu() {
  const { modo } = useLocalSearchParams<{ modo?: string }>();
  return modo === 'proximo' ? <Next /> : <Log />;
}

const inRange = (s: string | undefined, max: number) => (s && Number(s) > 0 && Number(s) <= max ? Number(s) : undefined);

function Log() {
  const styles = useStyles();
  const { scheme } = useTheme();
  const outbox = useOutbox();
  const given = useLocalSearchParams<{ id?: string; kind?: string; at?: string; minutes?: string; rpe?: string; note?: string }>();
  // Otra app puede abrir esta pantalla con lo que sea: una fecha que no es fecha tumbaba Diario.
  const params = { ...given, at: given.at && Number.isFinite(Date.parse(given.at)) ? given.at : undefined, minutes: inRange(given.minutes, 600), rpe: inRange(given.rpe, 10) };
  const editing = !!params.id;
  const today = localDate(new Date());
  const originalDay = params.at ? localDate(new Date(params.at)) : null;
  const [kind, setKind] = useState<BjjKind>(isKind(params.kind) ? params.kind : 'mixed');
  const [day, setDay] = useState<string>(originalDay ?? today);
  const [minutes, setMinutes] = useState<number | undefined>(params.minutes ?? bjjDefaults(kind).minutes);
  const [rpe, setRpe] = useState<number | undefined>(params.rpe ?? bjjDefaults(kind).rpe);
  const [touched, setTouched] = useState(editing);
  // La bitácora: qué se trabajó, con quién y una nota (core/bjjlog.ts). Va en la nota de la sesión.
  // El id se pone una vez: tocar Guardar dos veces no anota dos clases.
  const [id] = useState(() => params.id ?? randomUUID());
  const userId = useSession().session?.user.id;
  const [log, setLog] = useState(() => {
    const l = parseBjjNote(params.note);
    // En una clase nueva, como la última: casi siempre se entrena igual y así es un toque menos.
    if (params.id || !userId) return l;
    const cached = readCache<DayData>(dayKey(userId))?.value;
    const last = cached && withPending(cached, outbox.entries).bjj.find((b) => parseBjjNote(b.note).gi !== null);
    return last ? { ...l, gi: parseBjjNote(last.note).gi } : l;
  });
  // Tus rolas se abren si las pides: lo de todos los días sigue siendo tipo, minutos y Guardar.
  const [showRolls, setShowRolls] = useState(() => log.rolls !== null || log.subs.length > 0 || log.tapped.length > 0);
  // Lo que dijiste la vez pasada, para que veas si ya salió (sin contar la sesión que corriges).
  const [before] = useState(() => {
    const cached = userId ? readCache<DayData>(dayKey(userId))?.value : null;
    if (!cached) return null;
    const data = withPending(cached, outbox.entries);
    return matHomework(activitiesOf({ gym: [], bjj: data.bjj.filter((b) => b.id !== params.id) }), today);
  });

  // Tu intención de esta clase: la que escogiste o la que Hoy te propuso. Al corregir, la que ya estaba en la nota.
  const [aim] = useState(() => {
    if (params.id) return log.intent?.text ?? null;
    const cached = userId ? readCache<DayData>(dayKey(userId))?.value : null;
    if (!cached || !userId) return null;
    const data = withPending(cached, outbox.entries);
    const acts = activitiesOf({ gym: [], bjj: data.bjj });
    const prefs = readPrefs(userId);
    const live = liveIntention(readIntention(userId), acts, today);
    const seen = before || isPlannedMat(today, today, { nextBjj: data.nextBjj, schedule: prefs.bjj });
    return live ?? (seen ? intentionIdeas(acts, prefs.belt, today, prefs.techLevels)[0]! : null);
  });

  const days = [today, addDays(today, -1), addDays(today, -2)];
  if (originalDay && !days.includes(originalDay)) days.push(originalDay);

  function chooseKind(k: BjjKind) {
    setKind(k);
    // Mientras no cambies los números, siguen lo típico de cada tipo.
    if (!touched) {
      setMinutes(bjjDefaults(k).minutes);
      setRpe(bjjDefaults(k).rpe);
    }
  }

  function save() {
    const [y, m, d] = day.split('-').map(Number) as [number, number, number];
    const performed_at =
      params.at && day === originalDay ? params.at : day === today ? new Date().toISOString() : new Date(y, m - 1, d, 20).toISOString();
    outbox.put('bjj_session', `bjj:${id}`, { id, performed_at, kind, duration_min: minutes ?? null, rpe: rpe ?? null, note: composeBjjNote(log) });
    // Corregir vuelve a Diario; una clase nueva se celebra como un entreno (decisión 0022).
    if (editing) router.back();
    else router.replace({ pathname: '/hecho', params: { at: performed_at } });
  }

  return (
    <AboveKeyboard>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Stack.Screen options={{ title: editing ? 'Corregir jiu jitsu' : 'Anotar jiu jitsu' }} />
        <Hero />
        {aim && (
          <Group title="Tu intención">
            <GroupBox>
              <Text style={styles.aim}>{capitalize(aim)}</Text>
              <Choice
                label="Si la trabajaste"
                options={WORKED}
                value={log.intent ? (log.intent.worked ? 'yes' : 'no') : null}
                // Tocar el elegido lo quita: es opcional.
                onChange={(v) => setLog((l) => ({ ...l, intent: l.intent?.worked === (v === 'yes') ? null : { text: aim, worked: v === 'yes' } }))}
              />
            </GroupBox>
          </Group>
        )}
        <Group title="Qué fue">
          <GroupBox>
            <Choice label="Tipo de sesión" options={KINDS} value={kind} onChange={chooseKind} />
            <Choice
              label="Con kimono o sin kimono"
              options={GI}
              value={log.gi === null ? null : log.gi ? 'gi' : 'no-gi'}
              // Tocar el elegido lo quita: también es opcional.
              onChange={(v) => setLog((l) => ({ ...l, gi: l.gi === (v === 'gi') ? null : v === 'gi' }))}
            />
          </GroupBox>
        </Group>
        <Group title="Cuándo">
          <GroupBox>
            <Choice label="Día" options={days.map((d) => ({ value: d, label: capitalize(relativeDay(d, today)) }))} value={day} onChange={setDay} />
          </GroupBox>
        </Group>
        <Group title="Cuánto" note={touched ? undefined : `Es lo típico de ${BJJ_KIND_NAME[kind]}. Cámbialo si fue distinto.`}>
          <GroupBox style={styles.row}>
            <NumField
              label="minutos"
              gap={space.xl}
              int
              width={56}
              step={15}
              max={600}
              value={minutes}
              onChange={(v) => {
                setTouched(true);
                setMinutes(v);
              }}
            />
            <NumField
              label="esfuerzo 1-10"
              gap={space.xl}
              width={48}
              step={1}
              max={10}
              value={rpe}
              onChange={(v) => {
                setTouched(true);
                setRpe(v === undefined ? undefined : Math.max(1, v));
              }}
            />
          </GroupBox>
        </Group>
        <Group title="Tus rolas" note={showRolls ? undefined : 'Cuántas, qué te salió y qué te hicieron. Es opcional.'}>
          {showRolls ? (
            <GroupBox style={styles.rolls}>
              <NumField label="rolas" gap={space.xl} int width={56} step={1} max={50} value={log.rolls ?? undefined} onChange={(v) => setLog((l) => ({ ...l, rolls: v || null }))} />
              <Muted>Con qué finalizaste</Muted>
              <Toggles label="Con qué finalizaste" options={SUBS} value={log.subs} onChange={(subs) => setLog((l) => ({ ...l, subs }))} />
              <Muted>Con qué te finalizaron</Muted>
              <Toggles label="Con qué te finalizaron" options={SUBS} value={log.tapped} onChange={(tapped) => setLog((l) => ({ ...l, tapped }))} />
            </GroupBox>
          ) : (
            <LinkRow label="Anotar tus rolas" value="" onPress={() => setShowRolls(true)} />
          )}
        </Group>
        <Group title="Qué trabajaste" note="Es opcional. Con el tiempo, Diario te recuerda qué trabajaste y con quién.">
          <GroupBox>
            <Toggles
              label="Qué se trabajó"
              options={BJJ_TOPICS.map((t) => ({ value: t, label: capitalize(t) }))}
              value={log.topics}
              onChange={(topics) => setLog((l) => ({ ...l, topics }))}
            />
            <Field
              placeholder="Con quién, con comas"
              value={log.partners}
              onChangeText={(partners) => setLog((l) => ({ ...l, partners }))}
              autoCapitalize="words"
              maxLength={200}
              accessibilityLabel="Con quién"
            />
            <Field
              placeholder="Una nota: qué salió, qué te costó"
              value={log.text}
              onChangeText={(text) => setLog((l) => ({ ...l, text }))}
              multiline
              maxLength={2500}
              accessibilityLabel="Nota"
              style={styles.note}
            />
          </GroupBox>
        </Group>
        <Group
          title="Para la próxima"
          note={before ? `La vez pasada: ${before.text}.` : 'Lo que te falta mejorar. Rolar te lo recuerda antes de tu siguiente clase.'}
        >
          <GroupBox>
            <Field
              placeholder="Qué te falta mejorar"
              value={log.next}
              onChangeText={(next) => setLog((l) => ({ ...l, next }))}
              maxLength={200}
              accessibilityLabel="Para la próxima"
              returnKeyType="done"
            />
          </GroupBox>
        </Group>
        <View style={styles.actions}>
          <Button label="Guardar" tone={kindTone('bjj', scheme)} onPress={save} />
          {editing && (
            <Button
              variant="danger"
              label="Borrar esta sesión"
              onPress={() =>
                askDelete(() => {
                  outbox.put('delete', `delete:${params.id}`, { type: 'bjj', id: params.id! });
                  router.back();
                })
              }
            />
          )}
        </View>
      </ScrollView>
    </AboveKeyboard>
  );
}

/** Los dos agarrados, con tu cinta. */
function Hero() {
  const styles = useStyles();
  const { scheme } = useTheme();
  const userId = useSession().session?.user.id;
  return <Persona moving pose="bjj" tone={kindTone('bjj', scheme)} width={220} belt={readPrefs(userId).belt} style={styles.hero} />;
}

function Next() {
  const styles = useStyles();
  const { scheme } = useTheme();
  const outbox = useOutbox();
  const userId = useSession().session!.user.id;
  const today = localDate(new Date());
  const cached = readCache<DayData>(dayKey(userId))?.value;
  const current = cached ? withPending(cached, outbox.entries).nextBjj : null;
  const [day, setDay] = useState<string | null>(current && current.date >= today ? current.date : null);
  const [kind, setKind] = useState<BjjKind>(current?.kind ?? 'sparring');

  const days = Array.from({ length: 8 }, (_, n) => addDays(today, n));

  function save() {
    if (!day) return;
    outbox.put('next_bjj', 'next_bjj', { next_bjj_on: day, next_bjj_kind: kind });
    router.back();
  }

  function clear() {
    outbox.put('next_bjj', 'next_bjj', { next_bjj_on: null, next_bjj_kind: null });
    router.back();
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: 'Próximo jiu jitsu' }} />
      <Hero />
      <Muted style={styles.lead}>Con esto, antes de rolar Rolar baja series de pierna y espalda.</Muted>
      <Group title="Qué día">
        <GroupBox>
          <Choice label="Día" options={days.map((d) => ({ value: d, label: capitalize(futureDay(d, today)) }))} value={day} onChange={setDay} />
        </GroupBox>
      </Group>
      <Group title="Qué toca">
        <GroupBox>
          <Choice label="Tipo de sesión" options={KINDS} value={kind} onChange={setKind} />
        </GroupBox>
      </Group>
      <View style={styles.actions}>
        <Button label="Guardar" tone={kindTone('bjj', scheme)} onPress={save} disabled={!day} />
        {current && <Button variant="ghost" label="Quitar, no sé cuándo" onPress={clear} />}
      </View>
    </ScrollView>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.grouped },
  content: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.xxl, gap: 24 },
  hero: { alignSelf: 'center' },
  aim: { ...type.headline, color: color.text },
  lead: { textAlign: 'center', paddingHorizontal: space.xl },
  note: { minHeight: 92, paddingTop: space.md, textAlignVertical: 'top' },
  rolls: { gap: space.md },
  row: { flexDirection: 'row', justifyContent: 'space-around' },
  actions: { gap: space.sm },
}));
