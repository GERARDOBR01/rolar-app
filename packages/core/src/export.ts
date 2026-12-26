// Tus datos en un archivo (decisión 0076): una tabla que abre en cualquier hoja de cálculo, con una fila por serie, clase, dolor,
// medida o comida. Con palabras, no con ids. No lleva nada interno: ni ids, ni dónde está tu audio, ni lo que respondió la IA.
import { BJJ_KIND_NAME, type BjjKind } from './activity';
import { MEASURE_NAME, MEASURES, type BodyEntry } from './athlete';
import { JOINT } from './body';
import { exerciseName } from './confirm';
import { localDate } from './dates';
import { PAIN_LEVEL_NAME, type PainLevel } from './health';
import { FOOD_GROUPS, type FoodEntry } from './nutrition';
import type { Joint } from '@rolar/catalog';

interface ExportSet {
  position: number;
  set_type?: string | null;
  reps?: number | null;
  weight?: number | null;
  unit?: 'kg' | 'lb' | null;
  per_side?: boolean | null;
  duration_s?: number | null;
  to_failure?: boolean | null;
  rpe?: number | null;
  rir?: number | null;
}
interface ExportRoutineSet {
  reps?: number | undefined;
  weight?: number | undefined;
  unit?: 'kg' | 'lb' | undefined;
  per_side?: boolean | undefined;
  duration_s?: number | undefined;
}

export interface ExportData {
  /** Lo de tu perfil, ya con palabras: «Cinta» y «Azul». */
  profile: [string, string][];
  gym: { performed_at: string; duration_min: number | null; session_rpe: number | null; gym_exercises: { position: number; exercise_id: string; gym_sets: ExportSet[] }[] }[];
  bjj: { performed_at: string; duration_min: number | null; rpe: number | null; kind: BjjKind; note: string | null }[];
  checkins: { day: string; energy: 'low' | 'normal' | 'high' | null }[];
  pains: { joint: Joint; level: PainLevel; started_on: string; ended_on: string | null }[];
  days: { day: string; body: BodyEntry; food: FoodEntry }[];
  routines: { name: string; exercises: { exercise_id: string; sets: ExportRoutineSet[] }[] }[];
  /** Lo que contaste con la voz o le escribiste al entrenador. */
  said: { at: string; how: 'Voz' | 'Entrenador'; text: string }[];
}

export const EXPORT_COLUMNS = ['Fecha', 'Hora', 'Tipo', 'Qué', 'Serie', 'Reps', 'Peso', 'Unidad', 'Segundos', 'Esfuerzo (1 a 10)', 'Reps en reserva', 'Minutos', 'Detalle'] as const;
type Cell = string | number | null | undefined;
const ENERGY = { low: 'Con poca energía', normal: 'Normal', high: 'Con energía' } as const;

/**
 * Una celda. Un texto que empieza como fórmula lleva un apóstrofo: si no, la hoja de cálculo lo ejecuta al abrir el archivo.
 */
export function csvCell(v: Cell): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  const safe = /^\s*[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

const at = (iso: string): [string, string] => {
  const d = new Date(iso);
  return [localDate(d), `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`];
};
const row = (day: string, hour: string, type: string, what: string, rest: Partial<Record<'set' | 'reps' | 'weight' | 'unit' | 'seconds' | 'rpe' | 'rir' | 'minutes' | 'detail', Cell>> = {}): Cell[] => [
  day, hour, type, what, rest.set, rest.reps, rest.weight, rest.unit, rest.seconds, rest.rpe, rest.rir, rest.minutes, rest.detail,
];
const byPosition = <T extends { position: number }>(xs: T[]) => [...xs].sort((a, b) => a.position - b.position);

/** El archivo entero. Lo de cada día junto, del más viejo al más nuevo; tu perfil y tus rutinas, que no tienen fecha, primero. */
export function exportCsv(d: ExportData): string {
  const dated: Cell[][] = [];
  for (const s of d.gym) {
    const [day, hour] = at(s.performed_at);
    byPosition(s.gym_exercises).forEach((e) => {
      // Un ejercicio del que no dijiste series también es tuyo: va en su fila.
      if (!e.gym_sets.length) dated.push(row(day, hour, 'Gym', exerciseName(e.exercise_id), { rpe: s.session_rpe, minutes: s.duration_min, detail: 'Sin series anotadas' }));
      byPosition(e.gym_sets).forEach((x, k) =>
        dated.push(
          row(day, hour, 'Gym', exerciseName(e.exercise_id), {
            set: k + 1, reps: x.reps, weight: x.weight, unit: x.weight === null || x.weight === undefined ? null : x.unit, seconds: x.duration_s, rpe: x.rpe ?? (x.set_type === 'warmup' ? null : s.session_rpe), rir: x.rir, minutes: s.duration_min,
            detail: [x.set_type === 'warmup' ? 'Calentamiento' : x.set_type === 'drop' ? 'Descendente' : '', x.per_side ? 'Peso por lado' : '', x.to_failure ? 'Al fallo' : ''].filter(Boolean).join('. '),
          }),
        ),
      );
    });
  }
  for (const b of d.bjj) dated.push(row(...at(b.performed_at), 'Jiu jitsu', BJJ_KIND_NAME[b.kind] ?? b.kind, { rpe: b.rpe, minutes: b.duration_min, detail: b.note }));
  for (const c of d.checkins) if (c.energy) dated.push(row(c.day, '', 'Cómo llegas', ENERGY[c.energy] ?? c.energy));
  for (const p of d.pains) dated.push(row(p.started_on, '', 'Dolor', JOINT[p.joint]?.name ?? p.joint, { detail: `${PAIN_LEVEL_NAME[p.level] ?? p.level}. ${p.ended_on ? `Hasta el ${p.ended_on}` : 'Sigue'}` }));
  for (const { day, body, food } of d.days) {
    if (body.weight_kg !== undefined) dated.push(row(day, '', 'Cuerpo', 'Peso', { weight: body.weight_kg, unit: 'kg' }));
    if (body.fat_pct !== undefined) dated.push(row(day, '', 'Cuerpo', 'Grasa', { detail: `${body.fat_pct} %` }));
    for (const m of MEASURES) if (body[m] !== undefined) dated.push(row(day, '', 'Cuerpo', MEASURE_NAME[m], { detail: `${body[m]} cm` }));
    for (const g of FOOD_GROUPS) {
      const n = food.portions?.[g.id];
      if (n) dated.push(row(day, '', 'Comida', g.name, { detail: n === 1 ? '1 porción' : `${n} porciones` }));
    }
    if (food.water_glasses) dated.push(row(day, '', 'Comida', 'Agua', { detail: `${food.water_glasses} vasos` }));
  }
  for (const s of d.said) dated.push(row(...at(s.at), s.how === 'Voz' ? 'Lo que contaste' : 'Al entrenador', '', { detail: s.text }));
  const key = (r: Cell[]) => `${r[0]} ${r[1] || '00:00'}`;
  dated.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));

  const undated: Cell[][] = [
    ...d.profile.map(([what, detail]) => row('', '', 'Tu perfil', what, { detail })),
    ...d.routines.flatMap((r) =>
      r.exercises.flatMap((e) =>
        e.sets.map((x, k) => row('', '', 'Tu rutina', exerciseName(e.exercise_id), { set: k + 1, reps: x.reps, weight: x.weight, unit: x.weight === undefined ? null : x.unit, seconds: x.duration_s, detail: r.name })),
      ),
    ),
  ];
  // La marca del principio hace que Excel lea bien los acentos.
  return `\uFEFF${[[...EXPORT_COLUMNS], ...undated, ...dated].map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`;
}
