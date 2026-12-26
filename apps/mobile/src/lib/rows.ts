// Las filas que llegan de la nube y cómo se vuelven lo que usan las pantallas y la recomendación.
// Sin React Native, para probarlo con Vitest (rows.test.ts). Lo que aún espera en el buzón de salida se mezcla
// encima: lo que anotaste sin señal se ve al instante, como si ya estuviera arriba.
import type { BodyRegion, GymLog, GymSet, Joint } from '@rolar/catalog';
import {
  localDate,
  bjjToAsk,
  scheduledBjj,
  type Activity,
  type AthleteDay,
  type BjjKind,
  type BjjSchedule,
  type DayContext,
  type Energy,
  type Intensity,
  type LoggedSession,
  type NextBjj,
  type Pain,
  type PainLevel,
  type Template,
} from '@rolar/core';

interface SetRow extends GymSet {
  position: number;
  per_side: boolean;
  to_failure: boolean;
}

export interface SessionRow {
  id: string;
  parse_id: string | null;
  performed_at: string;
  duration_min: number | null;
  session_rpe: number | null;
  source?: 'voice' | 'guided' | 'manual';
  /** Cómo se planeó (decisión 0034). Null si no se sabe; falta en lo guardado antes de que existiera. */
  intensity?: Intensity | null;
  gym_exercises: { position: number; exercise_id: string; superset_group?: number | null; gym_sets: SetRow[] }[];
  /** Todavía en el buzón del teléfono: se ve, pero aún no está en la nube. */
  pending?: true;
}

export interface PendingParse {
  id: string;
  recording_id: string;
  created_at: string;
  log_json: { exercises: unknown[] } | null;
}

export interface BjjRow {
  id: string;
  performed_at: string;
  kind: BjjKind;
  duration_min: number | null;
  rpe: number | null;
  note: string | null;
  pending?: true;
}

export interface PainRow {
  id: string;
  joint: Joint;
  level: PainLevel;
  started_on: string;
  ended_on: string | null;
}

/** Lo que pide Hoy a la nube. */
export interface DayData {
  gym: SessionRow[];
  bjj: BjjRow[];
  nextBjj: NextBjj | null;
  /** Tu próximo torneo (YYYY-MM-DD) o null. Opcional: lo guardado antes de que existiera no lo trae. */
  tournamentOn?: string | null;
  /** Cómo llegas, por día (YYYY-MM-DD). */
  energy: Record<string, Energy>;
  /** Solo los abiertos. */
  pains: PainRow[];
  toReview: PendingParse[];
}

/** Lo que manda el buzón de salida, por tipo. */
export interface OutboxPayloads {
  gym_session: { p_id: string; p_log: GymLog & { intensity?: Intensity }; p_performed_at: string; p_source: 'guided' | 'manual' };
  bjj_session: Omit<BjjRow, 'pending'>;
  checkin: { day: string; energy: Energy };
  pain: PainRow;
  next_bjj: { next_bjj_on: string | null; next_bjj_kind: BjjKind | null };
  /** Tu próximo torneo (Tú > Tu plan); null es «ninguno». */
  tournament: { tournament_on: string | null };
  /**
   * Borrar una sesión. La de gym se busca por su id o, si fue de voz, por su parse: el parse queda «rejected» para que
   * no vuelva a pedir revisión. El audio no se toca (es inmutable).
   */
  delete: { type: 'gym'; id: string | null; parse_id: string | null } | { type: 'bjj'; id: string };
  /** Un ejercicio que no está en el catálogo (id u_*). */
  user_exercise: UserExerciseRow;
  /** Tus rutinas, la lista entera (decisión 0020): con la misma llave, sube solo la última. */
  routines: { templates: Template[]; updated_at: string };
  /** Un día de atleta entero (lo medido y lo comido): con la llave del día, sube solo lo último. */
  athlete_day: AthleteDay;
}

/** Un ejercicio propio, como se guarda en user_exercises. */
export interface UserExerciseRow {
  id: string;
  names: { es: string };
  /** Las zonas que carga (pierna, empuje, jalón, agarre, abdomen, cuello): con eso cuenta para la fatiga. */
  regions: BodyRegion[];
}

/** La llave del buzón de lo que ya espera para una sesión: borrarla también quita lo que aún no sube. */
export const pendingKeysOf = (d: OutboxPayloads['delete']): string[] => (d.type === 'bjj' ? [`bjj:${d.id}`] : d.id ? [d.id] : []);

/** ¿Esta fila es la que se borra? */
function isDeleted(d: OutboxPayloads['delete'], row: { id: string; parse_id?: string | null }, type: 'gym' | 'bjj'): boolean {
  if (d.type !== type) return false;
  if (row.id === d.id) return true;
  return d.type === 'gym' && !!d.parse_id && row.parse_id === d.parse_id;
}

export type OutboxEntry = { [K in keyof OutboxPayloads]: { kind: K; payload: OutboxPayloads[K] } }[keyof OutboxPayloads];

/** Una fila de gym_sets como serie del registro (sin los campos vacíos). */
export function toSet(r: SetRow): GymSet {
  return {
    ...(r.reps != null ? { reps: r.reps } : {}),
    ...(r.weight != null ? { weight: Number(r.weight), unit: r.unit ?? 'kg' } : {}),
    ...(r.duration_s != null ? { duration_s: Number(r.duration_s) } : {}),
    ...(r.per_side ? { per_side: true } : {}),
    ...(r.to_failure ? { to_failure: true } : {}),
    ...(r.set_type ? { set_type: r.set_type } : {}),
    ...(r.rpe != null ? { rpe: Number(r.rpe) } : {}),
    ...(r.rir != null ? { rir: r.rir } : {}),
  };
}

/** Los ejercicios de una sesión en el orden en que se dijeron, con sus series en orden. */
export function exercisesOf(s: SessionRow): LoggedSession['exercises'] {
  return [...s.gym_exercises]
    .sort((a, b) => a.position - b.position)
    .map((e) => ({
      exercise_id: e.exercise_id,
      ...(e.superset_group ? { superset_group: e.superset_group } : {}),
      sets: [...e.gym_sets].sort((a, b) => a.position - b.position).map(toSet),
    }));
}

export function toLogged(s: SessionRow): LoggedSession {
  return { date: localDate(new Date(s.performed_at)), exercises: exercisesOf(s), ...(s.duration_min ? { minutes: Number(s.duration_min) } : {}) };
}

/** «45 min · esfuerzo 7», o vacío si no se dijo ninguno. */
export function sessionMeta(s: Pick<SessionRow, 'duration_min' | 'session_rpe'>): string {
  return [s.duration_min && `${s.duration_min} min`, s.session_rpe && `esfuerzo ${s.session_rpe}`].filter(Boolean).join(' · ');
}

/** Una sesión guardada como registro, para corregirla en Entreno. */
export function logOf(s: SessionRow): GymLog {
  return {
    exercises: exercisesOf(s),
    unknown: [],
    ...(s.duration_min != null ? { duration_min: Number(s.duration_min) } : {}),
    ...(s.session_rpe != null ? { session_rpe: Number(s.session_rpe) } : {}),
  };
}

/** Lo que muestra Diario: gym y jiu jitsu. */
export interface HistoryData {
  gym: SessionRow[];
  bjj: BjjRow[];
  /** Todos tus dolores, abiertos y cerrados (el historial de Tu cuerpo). Falta en lo guardado antes de que existiera. */
  pains?: PainRow[];
}

/** Tus dolores con lo que espera en el buzón encima: un cambio reemplaza al de su id, uno nuevo se suma. */
export function painsWithPending(pains: PainRow[], outbox: OutboxEntry[]): PainRow[] {
  let out = pains;
  for (const e of outbox) if (e.kind === 'pain') out = [e.payload, ...out.filter((p) => p.id !== e.payload.id)];
  return out;
}

export type HistoryItem = { type: 'gym'; at: string; gym: SessionRow } | { type: 'bjj'; at: string; bjj: BjjRow };

/** Gym y jiu jitsu con lo que espera en el buzón encima. */
export function historyWithPending(d: HistoryData, outbox: OutboxEntry[]): HistoryData {
  const { gym, bjj } = withPending({ ...d, nextBjj: null, energy: {}, pains: [], toReview: [] }, outbox);
  return { gym, bjj };
}

/** El historial con lo que espera en el buzón encima, todo junto de lo más reciente a lo más antiguo. */
export function historyItems(d: HistoryData, outbox: OutboxEntry[]): HistoryItem[] {
  const merged = historyWithPending(d, outbox);
  const items: HistoryItem[] = [
    ...merged.gym.map((g) => ({ type: 'gym' as const, at: g.performed_at, gym: g })),
    ...merged.bjj.map((b) => ({ type: 'bjj' as const, at: b.performed_at, bjj: b })),
  ];
  return items.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

/** Una sesión que espera en el buzón, con la forma de las que llegan de la nube. */
function pendingSession(p: OutboxPayloads['gym_session']): SessionRow {
  return {
    id: p.p_id,
    parse_id: null,
    performed_at: p.p_performed_at,
    duration_min: p.p_log.duration_min ?? null,
    session_rpe: p.p_log.session_rpe ?? null,
    source: p.p_source,
    intensity: p.p_log.intensity ?? null,
    pending: true,
    gym_exercises: p.p_log.exercises.map((e, i) => ({
      position: i + 1,
      exercise_id: e.exercise_id,
      superset_group: e.superset_group ?? null,
      gym_sets: e.sets.map((s, j) => ({ ...s, position: j + 1, per_side: !!s.per_side, to_failure: !!s.to_failure })),
    })),
  };
}

const byDateDesc = <T extends { performed_at: string }>(rows: T[]) =>
  [...rows].sort((a, b) => Date.parse(b.performed_at) - Date.parse(a.performed_at));

/** Lo de la nube con lo que espera en el buzón encima, en el orden en que se guardó. */
export function withPending(d: DayData, outbox: OutboxEntry[]): DayData {
  let { gym, bjj, nextBjj, pains } = d;
  let tournamentOn = d.tournamentOn ?? null;
  const energy = { ...d.energy };
  for (const e of outbox) {
    if (e.kind === 'gym_session') gym = [pendingSession(e.payload), ...gym.filter((s) => s.id !== e.payload.p_id)];
    if (e.kind === 'bjj_session') bjj = [{ ...e.payload, pending: true }, ...bjj.filter((b) => b.id !== e.payload.id)];
    if (e.kind === 'checkin') energy[e.payload.day] = e.payload.energy;
    if (e.kind === 'pain') {
      const rest = pains.filter((p) => p.id !== e.payload.id);
      pains = e.payload.ended_on ? rest : [...rest, e.payload];
    }
    if (e.kind === 'tournament') tournamentOn = e.payload.tournament_on;
    if (e.kind === 'next_bjj') {
      const { next_bjj_on: date, next_bjj_kind: kind } = e.payload;
      nextBjj = date && kind ? { date, kind } : null;
    }
    if (e.kind === 'delete') {
      const d = e.payload;
      gym = gym.filter((s) => !isDeleted(d, s, 'gym'));
      bjj = bjj.filter((b) => !isDeleted(d, b, 'bjj'));
    }
  }
  return { ...d, gym: byDateDesc(gym), bjj: byDateDesc(bjj), nextBjj, tournamentOn, energy, pains };
}

/**
 * Lo que el buzón acaba de subir, aplicado a la copia guardada del día: así no desaparece de la pantalla hasta la
 * siguiente lectura de la nube. Como ya llegó, no lleva la marca «por subir».
 */
export function settleDelivered(d: DayData, entry: OutboxEntry): DayData {
  const next = withPending(d, [entry]);
  const id = entry.kind === 'gym_session' ? entry.payload.p_id : entry.kind === 'bjj_session' ? entry.payload.id : null;
  if (!id) return next;
  return {
    ...next,
    gym: next.gym.map(({ pending, ...s }) => (s.id === id ? s : { ...s, ...(pending ? { pending } : {}) })),
    bjj: next.bjj.map(({ pending, ...b }) => (b.id === id ? b : { ...b, ...(pending ? { pending } : {}) })),
  };
}

/** Lo mismo para la copia de Diario: sin esto, lo recién subido faltaba ahí hasta la siguiente lectura. */
export function settleHistory(h: HistoryData, entry: OutboxEntry): HistoryData {
  const { gym, bjj } = settleDelivered({ ...h, nextBjj: null, energy: {}, pains: [], toReview: [] }, entry);
  return { ...h, gym, bjj, ...(h.pains ? { pains: painsWithPending(h.pains, [entry]) } : {}) };
}

/** Gym y jiu jitsu como actividades, para la fatiga y la recomendación. */
export function activitiesOf(d: Pick<DayData, 'gym' | 'bjj'>): Activity[] {
  const gym = d.gym.map(
    (s): Activity => ({
      type: 'gym',
      at: s.performed_at,
      exercises: exercisesOf(s),
      ...(s.session_rpe != null ? { rpe: Number(s.session_rpe) } : {}),
      ...(s.duration_min != null ? { minutes: Number(s.duration_min) } : {}),
      ...(s.intensity ? { intensity: s.intensity } : {}),
    }),
  );
  const bjj = d.bjj.map(
    (b): Activity => ({
      type: 'bjj',
      at: b.performed_at,
      kind: b.kind,
      ...(b.rpe != null ? { rpe: Number(b.rpe) } : {}),
      ...(b.duration_min != null ? { minutes: Number(b.duration_min) } : {}),
      ...(b.note ? { note: b.note } : {}),
    }),
  );
  return [...gym, ...bjj];
}

/** Tus dolores abiertos para las reglas, con el último día en que dijiste que siguen (`checks`, por id). */
export const painsOf = (d: Pick<DayData, 'pains'>, checks: Record<string, string> = {}): Pain[] =>
  d.pains.map((p) => ({ joint: p.joint, level: p.level, since: p.started_on, checked: checks[p.id] ?? null }));

/**
 * Todo lo que necesita `recommend` para hoy. El próximo jiu jitsu es el que llegue primero entre el que marcaste y tus
 * días fijos (Tú), hoy incluido (`scheduledBjj`); el que ya pasó sin anotar va aparte, para preguntar (`bjjToAsk`).
 */
export function dayContext(
  d: DayData,
  now: Date,
  bjj?: { schedule: BjjSchedule | null; answered: string | null },
  painChecks?: Record<string, string>,
): DayContext {
  const today = localDate(now);
  const activities = activitiesOf(d);
  return {
    now: now.getTime(),
    today,
    activities,
    nextBjj: scheduledBjj(d.nextBjj, bjj?.schedule, activities, today),
    askBjj: bjjToAsk(d.nextBjj, bjj?.schedule, activities, today, bjj?.answered),
    energy: d.energy[today] ?? null,
    pains: painsOf(d, painChecks),
    tournamentOn: d.tournamentOn ?? null,
    matDays: bjj?.schedule?.days ?? null,
  };
}
