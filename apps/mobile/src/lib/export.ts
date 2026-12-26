// Llevarte tus datos (Tú > Cuenta, decisión 0076): baja todo lo tuyo de la nube, arma el archivo (core/export.ts) y abre el menú de
// compartir. Son datos de salud: el archivo vive en la memoria de paso del teléfono y se borra pasada una hora, al volver a la app;
// y enseguida, al pedir otro, al salir y al borrar la cuenta (`clearExports`).
import { BELT_NAME, divisionById, EXPERIENCE_NAME, exportCsv, GOAL_NAME, levelInfo, localDate, PLACE_NAME, RULESET_NAME, techniqueById, WEIGHT_GOAL_NAME, type ExportData } from '@rolar/core';
import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import type { Prefs } from './prefs';
import { errorMessage, supabase, timeoutSignal } from './supabase';

const PREFIX = 'mis-datos-';
/** La nube da como mucho mil filas por pregunta: se piden por páginas, en un orden fijo, hasta que se acaban. */
const PAGE = 1000;

async function all<T>(table: string, columns: string, order: string): Promise<T[]> {
  const out: T[] = [];
  for (;;) {
    const { data, error } = await supabase.from(table).select(columns).order(order).range(out.length, out.length + PAGE - 1).abortSignal(timeoutSignal(30_000));
    if (error) throw error;
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < PAGE) return out;
  }
}

const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const days = (xs: number[] | null | undefined) => (xs ?? []).map((d) => DAYS[d]).join(', ');

/** Lo de tu perfil con palabras. Tu nombre y tu foto no van: solo viven en este teléfono. */
export function profileRows(p: Prefs, tournamentOn: string | null = null): [string, string][] {
  const a = p.athlete;
  const rows: [string, string | null | undefined][] = [
    ['Cinta', BELT_NAME[p.belt]],
    ['Para qué entrenas', p.goal && GOAL_NAME[p.goal]],
    ['Cuánto llevas', p.experience && EXPERIENCE_NAME[p.experience]],
    ['Dónde entrenas', p.place && PLACE_NAME[p.place]],
    ['Minutos por sesión', p.minutes ? String(p.minutes) : null],
    ['Días de gym', days(p.gymDays)],
    ['Días de jiu jitsu', days(p.bjj?.days)],
    ['Año en que naciste', a.born_year ? String(a.born_year) : null],
    ['Altura', a.height_cm ? `${a.height_cm} cm` : null],
    ['Sexo', a.sex && { male: 'Hombre', female: 'Mujer' }[a.sex]],
    ['Tu peso', WEIGHT_GOAL_NAME[a.weight_goal]],
    ['Tu categoría', a.division === 'custom' ? [a.custom_limit_kg && `Hasta ${a.custom_limit_kg} kg`, a.custom_ruleset && RULESET_NAME[a.custom_ruleset]].filter(Boolean).join(', ') : divisionById(a.division)?.name],
    ['Tu próximo torneo', tournamentOn],
    ['Enfermo', p.sick && `Desde el ${p.sick.since}${p.sick.until ? ` hasta el ${p.sick.until}` : ''}`],
    ['Permiso de tu mamá, papá o tutor', p.guardianAt && localDate(new Date(p.guardianAt))],
    ...Object.entries(p.techLevels).map(([id, level]): [string, string | undefined] => [`Técnica: ${techniqueById(id)?.name ?? id}`, levelInfo(level)?.label]),
  ];
  return rows.filter((r): r is [string, string] => !!r[1]);
}

/** Todo lo tuyo de la nube, sin ids ni nada interno. */
export async function fetchMine(prefs: Prefs): Promise<ExportData> {
  const [gym, bjj, checkins, pains, athlete, routines, parses, recordings, turns, profiles] = await Promise.all([
    all<ExportData['gym'][number]>('gym_sessions', 'performed_at, duration_min, session_rpe, gym_exercises(position, exercise_id, gym_sets(position, reps, weight, unit, per_side, duration_s, to_failure, rpe, rir, set_type))', 'id'),
    all<ExportData['bjj'][number]>('bjj_sessions', 'performed_at, duration_min, rpe, kind, note', 'id'),
    all<ExportData['checkins'][number]>('checkins', 'day, energy', 'day'),
    all<ExportData['pains'][number]>('pains', 'joint, level, started_on, ended_on', 'id'),
    all<ExportData['days'][number]>('athlete_days', 'day, body, food', 'day'),
    all<{ templates: ExportData['routines'] }>('user_routines', 'templates', 'user_id'),
    all<{ recording_id: string; transcript: string | null; created_at: string }>('parses', 'recording_id, transcript, created_at', 'id'),
    all<{ id: string; recorded_at: string }>('recordings', 'id, recorded_at', 'id'),
    all<{ created_at: string; said: string }>('coach_turns', 'created_at, said', 'id'),
    all<{ tournament_on: string | null }>('profiles', 'tournament_on', 'user_id'),
  ]);
  // Una grabación pudo entenderse varias veces: va lo último que se escuchó.
  const heard = new Map<string, { transcript: string; created_at: string }>();
  for (const { recording_id: id, transcript, created_at } of parses) if (transcript && created_at >= (heard.get(id)?.created_at ?? '')) heard.set(id, { transcript, created_at });
  const recorded = new Map(recordings.map((r) => [r.id, r.recorded_at]));
  return {
    profile: profileRows(prefs, profiles[0]?.tournament_on ?? null),
    gym,
    bjj,
    checkins,
    pains,
    days: athlete,
    routines: routines.flatMap((r) => r.templates ?? []),
    said: [
      ...[...heard].map(([id, h]) => ({ at: recorded.get(id) ?? h.created_at, how: 'Voz' as const, text: h.transcript })),
      ...turns.map((t) => ({ at: t.created_at, how: 'Entrenador' as const, text: t.said })),
    ],
  };
}

/** Lo que se le da a la otra app para terminar de leerlo: borrarlo antes puede dejar a medias lo que compartiste. */
const KEEP_MS = 3_600_000;

/** Borra los archivos que hayan quedado en el teléfono: todos, o solo los de hace más de una hora. */
export function clearExports(which: 'all' | 'old' = 'all') {
  if (Platform.OS === 'web') return;
  try {
    for (const x of Paths.cache.list()) if (x instanceof Directory && x.name.startsWith(PREFIX) && (which === 'all' || !(Date.now() - Number(x.name.slice(PREFIX.length).split('-')[0]) < KEEP_MS))) x.delete();
  } catch {
    // Sin permiso o ya no estaba: el sistema limpia esa carpeta.
  }
}

/** Arma el archivo y abre el menú de compartir. Null si salió bien; si no, por qué. */
export async function shareMine(prefs: Prefs): Promise<string | null> {
  try {
    const csv = exportCsv(await fetchMine(prefs));
    const name = `rolar-${localDate(new Date())}.csv`;
    if (Platform.OS === 'web') {
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: name });
      a.click();
      return null;
    }
    if (!(await Sharing.isAvailableAsync())) return 'Este teléfono no deja compartir desde aquí.';
    clearExports();
    const dir = new Directory(Paths.cache, `${PREFIX}${Date.now()}-${Crypto.randomUUID()}`);
    dir.create();
    const file = new File(dir, name);
    file.create();
    await file.write(csv);
    await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Tus datos de Rolar', UTI: 'public.comma-separated-values-text' });
    return null;
  } catch (e) {
    return await errorMessage(e);
  }
}
