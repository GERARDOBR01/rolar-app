// Tú: tu cinta, tu contexto (qué te duele, tu jiu jitsu), cómo prefieres entrenar y tu cuenta. Como los Ajustes del
// teléfono: cada cosa es una fila con cómo está, y al tocarla se cambia. Lo de entrenar se guarda en el teléfono
// (lib/prefs.ts); los dolores y el próximo jiu jitsu van por el buzón, como siempre.
import { BAR, BELT_NAME, BELTS, BJJ_KIND_NAME, capitalize, exerciseName, futureDay, JOINT, PAIN_LEVEL_NAME, PLATES, profileStats, tournamentChoices } from '@rolar/core';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { startTransition, useEffect, useMemo, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BuddySheet, buddyLabel } from '@/components/BuddySheet';
import { BeltBand } from '@/components/BeltBand';
import { ProfileCard } from '@/components/Profile';
import { useTabRoom } from '@/components/TabBar';
import { ask, BottomSheet, Button, Field, Group, GroupBox, LinkRow, Muted, SelectRow, StatusBand, Title, Toggles } from '@/components/ui';
import { WeekPlan } from '@/components/WeekPlan';
import { deleteAccount } from '@/lib/account';
import { pickAvatar, removeAvatar } from '@/lib/avatar';
import { shareMine } from '@/lib/export';
import { connectHealth, forgetBody, healthState } from '@/lib/health';
import { useToday } from '@/lib/awake';
import { useCached } from '@/lib/cache';
import { dayKey, historyKey } from '@/lib/draft';
import { useExercisePrefs } from '@/lib/exercise-prefs';
import { activitiesOf, dayContext, fetchDay, fetchHistory, historyWithPending, withPending } from '@/lib/history';
import { PRIVACY_URL } from '@/lib/links';
import { useNotice } from '@/lib/notice';
import { scheduleGymReminders } from '@/lib/notify';
import { useOutbox } from '@/lib/outbox';
import { useBuddy } from '@/lib/buddy';
import { usePrefs, type Prefs } from '@/lib/prefs';
import { BJJ_KINDS, EXPERIENCE_OPTIONS, GOAL_OPTIONS, LOOK_HELP, LOOK_OPTIONS, MINUTES, MODE_HELP, MODES, PLACE_OPTIONS, REMINDER_HOURS, REST_START_HELP, REST_STARTS } from '@/lib/profile-options';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { beltColors, makeStyles, space, type, useTheme } from '@/theme';

const UNITS: { value: Prefs['unit']; label: string }[] = [
  { value: 'kg', label: 'Kilos' },
  { value: 'lb', label: 'Libras' },
];

const ON_OFF: { value: 'si' | 'no'; label: string }[] = [
  { value: 'si', label: 'Sí' },
  { value: 'no', label: 'No' },
];
const yes = (on: boolean) => (on ? 'si' : 'no');

const BARS = { kg: [20, 15, 10], lb: [45, 35, 25] } as const;

const RESTS: { value: Prefs['rest']; label: string }[] = [
  { value: 'auto', label: 'Según el ejercicio' },
  { value: 60, label: '1 min' },
  { value: 90, label: '1:30' },
  { value: 120, label: '2 min' },
  { value: 180, label: '3 min' },
];

const ANY_MINUTES: { value: number; label: string }[] = [{ value: 0, label: 'Sin decir' }, ...MINUTES];

export default function Tu() {
  const styles = useStyles();
  const { color } = useTheme();
  const insets = useSafeAreaInsets();
  const room = useTabRoom();
  const { session } = useSession();
  const userId = session?.user.id;
  const outbox = useOutbox();
  const [prefs, change] = usePrefs();
  const exercisePrefs = useExercisePrefs();
  // Lo mismo que lee Hoy (la misma memoria), con el buzón encima: funciona sin señal.
  const day = useCached(userId ? dayKey(userId) : null, fetchDay);
  const today = useToday();
  const context = useMemo(() => {
    if (!day.data) return null;
    const data = withPending(day.data, outbox.entries);
    const next = dayContext(data, new Date(), { schedule: prefs.bjj, answered: prefs.bjjAnswered }).nextBjj;
    return {
      pains: data.pains.length
        ? data.pains.map((p) => `${capitalize(JOINT[p.joint].name)} (${PAIN_LEVEL_NAME[p.level].toLowerCase()})`).join(', ')
        : 'Nada',
      next: next && next.date >= today ? `${capitalize(futureDay(next.date, today))}, ${BJJ_KIND_NAME[next.kind]}` : 'Sin marcar',
      tournament: data.tournamentOn ?? null,
    };
  }, [day.data, outbox.entries, prefs.bjj, prefs.bjjAnswered, today]);

  // Tus números (core/stats.ts): del historial de Diario si ya está, si no de lo de Hoy mientras llega.
  const history = useCached(userId ? historyKey(userId) : null, fetchHistory);
  const activities = useMemo(() => {
    const base = history.data ?? (day.data ? { gym: day.data.gym, bjj: day.data.bjj, pains: day.data.pains } : null);
    return base ? activitiesOf(historyWithPending(base, outbox.entries)) : null;
  }, [history.data, day.data, outbox.entries]);
  const stats = useMemo(() => (activities ? profileStats(activities, today) : null), [activities, today]);
  const buddy = useBuddy();
  const [dressing, setDressing] = useState(false);

  // La foto y el nombre se quedan en este teléfono (lib/avatar.ts, prefs).
  const [photoMenu, setPhotoMenu] = useState(false);
  const [naming, setNaming] = useState<string | null>(null);
  async function choosePhoto() {
    setPhotoMenu(false);
    if (!userId) return;
    const uri = await pickAvatar(userId);
    if (!uri) return;
    removeAvatar(prefs.avatar);
    change({ avatar: uri });
  }
  // Health Connect: solo leer tu sueño y tu pulso en reposo. Si no está, se ofrece instalarlo.
  const healthNotice = useNotice('salud');
  async function setHealth(on: boolean) {
    if (!on) {
      forgetBody();
      return change({ health: false });
    }
    const state = await healthState();
    if (state === 'unsupported') return Alert.alert('Health Connect no está disponible', 'Este teléfono no lo tiene.');
    if (state === 'not-installed')
      return Alert.alert('Falta Health Connect', 'Instálalo o actualízalo desde Google Play y vuelve a intentarlo.', [
        { text: 'Ahora no', style: 'cancel' },
        { text: 'Abrir Google Play', onPress: () => Linking.openURL('market://details?id=com.google.android.apps.healthdata') },
      ]);
    healthNotice.guard(() => void readHealth(state === 'ready'));
  }
  /** Ya aceptó: el permiso del teléfono, si falta, y a usarlo. */
  async function readHealth(allowed: boolean) {
    forgetBody();
    if (allowed || (await connectHealth())) return change({ health: true });
    Alert.alert('Sin permiso', 'Para usarlo, permite que Rolar lea tu sueño y tu pulso en reposo en Health Connect.');
  }

  function dropPhoto() {
    setPhotoMenu(false);
    removeAvatar(prefs.avatar);
    change({ avatar: null });
  }

  function signOut() {
    const waiting = outbox.entries.length;
    if (!waiting) return supabase.auth.signOut();
    ask(
      '¿Salir de la cuenta?',
      `${waiting === 1 ? 'Una cosa aún no sube' : `${waiting} cosas aún no suben`}. Se quedan en el teléfono y se mandan cuando vuelvas a entrar.`,
      'Salir',
      () => supabase.auth.signOut(),
    );
  }

  // Borrar la cuenta (Google Play lo pide): todo lo tuyo, en la nube y en el teléfono. Pregunta antes y dice si falló.
  const [deleting, setDeleting] = useState(false);
  function removeAccount() {
    if (!userId) return;
    ask(
      '¿Borrar tu cuenta?',
      'Se borra todo lo tuyo: tus sesiones, tu jiu jitsu, tus dolores, tus rutinas y tus audios. No se puede deshacer.',
      'Borrar todo',
      async () => {
        setDeleting(true);
        const why = await deleteAccount(userId);
        if (why) {
          setDeleting(false);
          Alert.alert('No se pudo borrar tu cuenta', `${why} Revisa tu señal e inténtalo otra vez.`);
        } else removeAvatar(prefs.avatar);
      },
    );
  }

  // Llevarte tus datos (decisión 0076): un archivo con todo, por el menú de compartir del teléfono.
  const [exporting, setExporting] = useState<'no' | 'ask' | 'busy'>('no');
  async function takeData() {
    setExporting('busy');
    const why = await shareMine(prefs);
    setExporting('no');
    if (why) Alert.alert('No se pudo armar el archivo', why);
  }
  const waiting = outbox.entries.length;

  // Son muchas filas y casi todas quedan abajo: primero lo que se ve, y lo demás enseguida, sin trabar el toque.
  const [rest, setRest] = useState(false);
  useEffect(() => startTransition(() => setRest(true)), []);

  const guided = prefs.mode === 'guided';
  const gear = prefs.gear[prefs.unit];

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + space.lg, paddingBottom: room }}>
        <Title style={styles.title}>Tú</Title>
        <BeltBand belt={prefs.belt} />

        <View style={styles.groups}>
          <ProfileCard
            stats={stats}
            avatar={prefs.avatar}
            name={prefs.name}
            belt={prefs.belt}
            onPhoto={() => (prefs.avatar ? setPhotoMenu(true) : choosePhoto())}
            onName={() => setNaming(prefs.name)}
            onOpen={() => router.push('/tu-ano')}
          />

          <Group>
            <GroupBox>
              <View style={styles.beltHead}>
                <Text style={styles.name}>Tu cinta</Text>
                <Text style={styles.value}>{BELT_NAME[prefs.belt]}</Text>
              </View>
              <View style={styles.belts} accessibilityRole="radiogroup" accessibilityLabel="Tu cinta">
                {BELTS.map((b) => {
                  const on = b === prefs.belt;
                  return (
                    <Pressable
                      key={b}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on, selected: on }}
                      accessibilityLabel={BELT_NAME[b]}
                      onPress={() => change({ belt: b })}
                      style={[styles.belt, { borderColor: on ? color.text : color.clear }]}
                    >
                      <View style={[styles.beltDot, { backgroundColor: beltColors[b].cloth }]} />
                    </Pressable>
                  );
                })}
              </View>
            </GroupBox>
            <LinkRow label="Tu Atleta" value={buddyLabel(buddy)} onPress={() => setDressing(true)} />
          </Group>

          {/* Tu cuerpo de atleta y lo que comes (decisión 0030). */}
          <Group title="Atleta" note="Tu peso, tus medidas, tu categoría y lo que toca comer según lo que entrenas.">
            <LinkRow label="Peso y medidas" value="" onPress={() => router.push('/atleta')} />
            <LinkRow label="Comida de hoy" value="" onPress={() => router.push('/comida')} />
          </Group>

          {rest && (
            <>
          {/* Arriba, junto a tu cinta: es lo que más se ve de la app (decisión 0023). */}
          <Group title="Cómo se ve" note={LOOK_HELP[prefs.look]}>
            <SelectRow label="Estilo" options={LOOK_OPTIONS} value={prefs.look} onChange={(look) => change({ look })} />
          </Group>

          <Group title="Tu plan" note="Con esto armo cada día: qué toca, cuántos ejercicios, cuántas repeticiones y qué tan duro.">
            <SelectRow label="Para qué entrenas" options={GOAL_OPTIONS} value={prefs.goal} onChange={(goal) => change({ goal })} />
            <GroupBox>
              <Text style={styles.name}>Tu semana</Text>
              <WeekPlan
                gymDays={prefs.gymDays ?? []}
                bjjDays={prefs.bjj?.days ?? []}
                bjjKind={prefs.bjj?.kind ?? 'mixed'}
                onChange={(gymDays, days) => {
                  change({ gymDays, bjj: days.length ? { kind: prefs.bjj?.kind ?? 'mixed', days } : null });
                  // El aviso sigue a tus días: si cambian, se vuelve a programar.
                  if (prefs.reminder !== null) scheduleGymReminders(gymDays, prefs.reminder);
                }}
              />
            </GroupBox>
            {prefs.bjj ? <SelectRow label="Qué haces en jiu jitsu" options={BJJ_KINDS} value={prefs.bjj.kind} onChange={(kind) => change({ bjj: { ...prefs.bjj!, kind } })} /> : null}
            <SelectRow
              label="Tu próximo torneo"
              options={[{ value: '', label: 'Ninguno' }, ...tournamentChoices(today, context?.tournament ?? null)]}
              value={context?.tournament ?? ''}
              onChange={(d) => outbox.put('tournament', 'tournament', { tournament_on: d || null })}
              help="Con la fecha, el gym se acomoda: lejos construyes fuerza; desde 6 semanas antes, campamento; las últimas 2, puesta a punto; y la semana después, suave."
            />
            <SelectRow label="Cuánto llevas" options={EXPERIENCE_OPTIONS} value={prefs.experience} onChange={(experience) => change({ experience })} />
            <SelectRow label="Dónde entrenas" options={PLACE_OPTIONS} value={prefs.place} onChange={(place) => change({ place })} />
            <SelectRow label="Tiempo por sesión" options={ANY_MINUTES} value={prefs.minutes ?? 0} onChange={(m) => change({ minutes: m || null })} />
            <SelectRow
              label="Aviso de gym"
              options={REMINDER_HOURS}
              value={prefs.reminder ?? 0}
              onChange={(h) => {
                change({ reminder: h || null });
                scheduleGymReminders(prefs.gymDays, h || null);
              }}
              help="Un aviso los días que vas al gym, a esa hora. Sin servidor: lo programa tu teléfono."
            />
            <LinkRow label="Tus rutinas" value="Crear, pegar o editar" onPress={() => router.push('/rutinas')} />
            <LinkRow label="Contestar otra vez" value="" onPress={() => router.push('/bienvenida')} />
            <LinkRow label="Lo que no te tocaba" value="" onPress={() => router.push('/no-me-tocaba')} />
          </Group>

          <Group title="Tu cuerpo y tu tapete" note="El gym del día antes cuida pierna y agarre, y al otro día te pregunta cómo te fue.">
            <LinkRow label="Qué te duele" value={context?.pains ?? ''} onPress={() => router.push('/dolores')} />
            <LinkRow label="Próximo jiu jitsu" value={context?.next ?? ''} onPress={() => router.push({ pathname: '/jiu-jitsu', params: { modo: 'proximo' } })} />
          </Group>

          <Group
            title="Tu sueño y tu pulso"
            note="De Health Connect (tu reloj o tu teléfono): con tu sueño de anoche y tu pulso en reposo, Rolar sabe cómo llegas si no se lo dices. Solo los lee; no salen del teléfono."
          >
            <SelectRow label="Usar Health Connect" options={ON_OFF} value={yes(prefs.health)} onChange={(v) => setHealth(v === 'si')} />
          </Group>

          <Group title="Al entrenar" note={MODE_HELP[prefs.mode]}>
            <SelectRow label="Cómo entrenas" options={MODES} value={prefs.mode} onChange={(mode) => change({ mode })} help={MODE_HELP[prefs.mode]} />
          </Group>

          {/* El descanso y la pantalla de bloqueo solo existen en el guiado: con la hoja no hay reloj ni avisos. */}
          {guided && (
            <Group title="En el guiado" note={REST_START_HELP[prefs.restStart]}>
              <SelectRow label="El descanso arranca" options={REST_STARTS} value={prefs.restStart} onChange={(restStart) => change({ restStart })} help={REST_START_HELP[prefs.restStart]} />
              <SelectRow
                label="Descanso entre series"
                options={RESTS}
                value={prefs.rest}
                onChange={(rest) => change({ rest })}
                help="Según el ejercicio: más en los básicos pesados, menos en los aislados y en un día suave."
              />
              <SelectRow
                label="En la pantalla de bloqueo"
                options={ON_OFF}
                value={yes(prefs.lockScreen)}
                onChange={(v) => change({ lockScreen: v === 'si' })}
                help="La serie que sigue y hasta qué hora descansas, sin desbloquear."
              />
            </Group>
          )}

          <Group title="Tu barra y tus discos" note="Con esto, el entreno te dice qué poner de cada lado de la barra. Cada ejercicio puede ir en la otra unidad: se cambia en su línea.">
            <SelectRow label="Peso nuevo en" options={UNITS} value={prefs.unit} onChange={(unit) => change({ unit })} />
            <SelectRow
              label="Tu barra"
              options={BARS[prefs.unit].map((b) => ({ value: b as number, label: `${String(b)} ${prefs.unit}` }))}
              value={gear?.bar ?? BAR[prefs.unit]}
              onChange={(bar) => change({ gear: { ...prefs.gear, [prefs.unit]: { ...gear, bar } } })}
            />
            <GroupBox>
              <Text style={styles.name}>Los discos de tu gym ({prefs.unit})</Text>
              <Toggles
                label="Discos que hay en tu gym"
                options={PLATES[prefs.unit].map((p) => ({ value: p, label: String(p) }))}
                value={gear?.plates ?? PLATES[prefs.unit]}
                onChange={(plates) => change({ gear: { ...prefs.gear, [prefs.unit]: { ...gear, plates } } })}
              />
            </GroupBox>
          </Group>

          {exercisePrefs.prefs.disliked.length > 0 && (
            <Group title="Ejercicios que no quieres" note="Los marcaste «No me gusta» en un entreno. La rutina no los propone.">
              {exercisePrefs.prefs.disliked.map((id) => (
                <LinkRow key={id} label={exerciseName(id)} value="Volver a usar" onPress={() => exercisePrefs.undislike(id)} />
              ))}
            </Group>
          )}

          <Group title="Cuenta">
            <LinkRow label="Correo" value={session?.user.email ?? ''} />
            <LinkRow label="Contraseña" value="Cambiar" onPress={() => router.push('/nueva-clave')} />
            <LinkRow label="Salir de la cuenta" value="" danger onPress={signOut} />
            <SelectRow
              label="Avisar si algo falla"
              options={ON_OFF}
              value={yes(prefs.errorReports)}
              onChange={(v) => change({ errorReports: v === 'si' })}
              help="Manda qué falló, en qué pantalla y en qué versión. Nada de lo que anotas, ni quién eres."
            />
            <LinkRow label="Privacidad" value="Qué se guarda" onPress={() => Linking.openURL(PRIVACY_URL)} />
            <LinkRow label="Licencias" value="" onPress={() => router.push('/licencias')} />
            <LinkRow label="Llevarte tus datos" value={exporting === 'busy' ? 'Armando…' : 'Un archivo'} {...(exporting === 'busy' ? {} : { onPress: () => setExporting('ask') })} />
            <LinkRow label="Borrar tu cuenta" value={deleting ? 'Borrando…' : ''} danger {...(deleting ? {} : { onPress: removeAccount })} />
          </Group>

          <Muted style={styles.foot}>
            Rolar {Constants.expoConfig?.version ?? ''}. No diagnostica: si algo duele fuerte o dura más de una semana, que lo vea un profesional.
          </Muted>
            </>
          )}
        </View>
      </ScrollView>
      <StatusBand color={color.grouped} />

      <BuddySheet visible={dressing} onClose={() => setDressing(false)} userId={userId} belt={prefs.belt} />

      {healthNotice.sheet}

      <BottomSheet visible={photoMenu} title="Tu foto" onClose={() => setPhotoMenu(false)}>
        <View style={styles.sheet}>
          <Button label="Cambiar foto" onPress={choosePhoto} />
          <Button variant="secondary" label="Quitar foto" onPress={dropPhoto} />
          <Muted>Tu foto se queda en este teléfono: no sube a la nube.</Muted>
        </View>
      </BottomSheet>

      <BottomSheet visible={exporting === 'ask'} title="Llevarte tus datos" onClose={() => setExporting('no')}>
        <View style={styles.sheet}>
          <Muted>Un archivo con todo lo que has anotado. Abre en Excel o en Hojas de cálculo de Google.</Muted>
          <Muted>Trae datos de salud: compártelo solo con quien confíes.</Muted>
          {waiting > 0 && <Muted>{waiting === 1 ? 'Una cosa aún no sube y no va en el archivo.' : `${waiting} cosas aún no suben y no van en el archivo.`}</Muted>}
          <Button label="Armar archivo" onPress={takeData} />
        </View>
      </BottomSheet>

      <BottomSheet visible={naming !== null} title="Tu nombre" onClose={() => setNaming(null)}>
        <View style={styles.sheet}>
          <Field value={naming ?? ''} onChangeText={setNaming} placeholder="Cómo te llamas" autoCapitalize="words" maxLength={40} accessibilityLabel="Tu nombre" autoFocus />
          <Button
            label="Guardar"
            onPress={() => {
              change({ name: (naming ?? '').trim() });
              setNaming(null);
            }}
          />
        </View>
      </BottomSheet>
    </View>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.grouped },
  title: { paddingHorizontal: space.xl, paddingBottom: space.lg },
  groups: { paddingHorizontal: space.lg, paddingTop: space.xl, gap: 26 },
  sheet: { gap: space.sm, paddingBottom: space.lg },
  beltHead: { flexDirection: 'row', justifyContent: 'space-between' },
  name: { ...type.body, color: color.text },
  value: { ...type.body, color: color.muted },
  belts: { flexDirection: 'row', justifyContent: 'space-between' },
  belt: { width: 46, height: 46, borderRadius: 23, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  beltDot: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: color.line },
  foot: { ...type.small, textAlign: 'center', paddingHorizontal: space.lg },
}));
