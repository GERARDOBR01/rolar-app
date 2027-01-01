// El cuerpo como lo dice la app: grupos musculares, articulaciones y los tres días de gym (empuje, jalón y pierna).
// Lo que sabe de cada ejercicio sale del catálogo (packages/catalog); aquí solo se nombra y se agrupa.
import { EXERCISES, type BodyRegion, type Exercise, type Joint, type Muscle } from '@rolar/catalog';

const BY_ID = new Map(EXERCISES.map((e) => [e.id, e]));

/** El ejercicio del catálogo, o null si es propio (u_*) o ya no existe. */
export const catalogItem = (id: string): Exercise | null => BY_ID.get(id) ?? null;

export const MUSCLE_NAME: Record<Muscle, string> = {
  chest: 'pecho',
  shoulders: 'hombro',
  triceps: 'tríceps',
  back: 'espalda',
  traps: 'trapecio',
  biceps: 'bíceps',
  forearms: 'antebrazo',
  quads: 'cuádriceps',
  hamstrings: 'femoral',
  glutes: 'glúteo',
  calves: 'pantorrilla',
  abs: 'abdomen',
  adductors: 'aductor',
  lower_back: 'espalda baja',
  neck: 'cuello',
};

const LEG_MUSCLES = new Set<Muscle>(['quads', 'hamstrings', 'glutes', 'calves', 'adductors']);

/** Con artículo, para las frases: «la rodilla», «el hombro». `it` es el pronombre: «nada que la cargue». */
export const JOINT: Record<Joint, { name: string; the: string; it: 'lo' | 'la' }> = {
  neck: { name: 'cuello', the: 'el cuello', it: 'lo' },
  shoulder: { name: 'hombro', the: 'el hombro', it: 'lo' },
  elbow: { name: 'codo', the: 'el codo', it: 'lo' },
  wrist: { name: 'muñeca', the: 'la muñeca', it: 'la' },
  hand: { name: 'mano y dedos', the: 'la mano', it: 'la' },
  lower_back: { name: 'espalda baja', the: 'la espalda baja', it: 'la' },
  hip: { name: 'cadera', the: 'la cadera', it: 'la' },
  knee: { name: 'rodilla', the: 'la rodilla', it: 'la' },
  ankle: { name: 'tobillo', the: 'el tobillo', it: 'lo' },
};

/** Las zonas que acumulan fatiga, en palabras: «agarre y espalda cargados». */
export const ZONE_NAME: Record<BodyRegion, string> = {
  legs: 'pierna',
  push: 'empuje',
  pull: 'espalda',
  grip: 'agarre',
  core: 'abdomen',
  neck: 'cuello',
};

/** Los tres días de gym. */
export type Focus = 'push' | 'pull' | 'legs';
export const FOCI: Focus[] = ['push', 'pull', 'legs'];

export interface FocusInfo {
  title: string;
  /** En la frase: «Hace 5 días que no entrenas pierna». */
  short: string;
  /** Los grupos que entran, en el orden en que importan para armar la rutina. */
  muscles: Muscle[];
  /** Cuánto pesa cada zona al decidir si está fresca para este día. */
  zones: Partial<Record<BodyRegion, number>>;
  /** Lo que se propone primero si no hay historia, y el orden del día: básicos primero, aislados al final. */
  order: string[];
}

export const FOCUS: Record<Focus, FocusInfo> = {
  push: {
    title: 'Pecho, hombro y tríceps',
    short: 'pecho y hombro',
    muscles: ['chest', 'shoulders', 'triceps'],
    zones: { push: 1 },
    order: [
      'bench_press',
      'overhead_press',
      'incline_dumbbell_press',
      'lateral_raise',
      'triceps_pushdown',
      'dips',
      'dumbbell_shoulder_press',
      'cable_crossover',
      'incline_bench_press',
      'dumbbell_bench_press',
      'chest_fly',
      'push_up',
      'face_pull',
      'skull_crusher',
      'overhead_triceps_extension',
    ],
  },
  pull: {
    title: 'Espalda y bíceps',
    short: 'espalda',
    // El cuello va con la espalda: antes de la versión 5 del catálogo sus ejercicios eran de trapecio.
    muscles: ['back', 'biceps', 'forearms', 'traps', 'neck'],
    zones: { pull: 1, grip: 0.5 },
    order: [
      'pull_up',
      'barbell_row',
      'lat_pulldown',
      'seated_cable_row',
      'barbell_curl',
      'hammer_curl',
      'dumbbell_row',
      'chin_up',
      'dumbbell_curl',
      'shrug',
    ],
  },
  legs: {
    title: 'Pierna',
    short: 'pierna',
    // La espalda baja va con la pierna: es bisagra, como el peso muerto y la hiperextensión.
    muscles: ['quads', 'hamstrings', 'glutes', 'calves', 'adductors', 'lower_back'],
    zones: { legs: 1, core: 0.3 },
    order: [
      'back_squat',
      'romanian_deadlift',
      'leg_press',
      'leg_curl',
      'calf_raise',
      'hip_thrust',
      'bulgarian_split_squat',
      'leg_extension',
      'lunge',
      'goblet_squat',
      'hack_squat',
      'front_squat',
      'deadlift',
    ],
  },
};

/** Con uno o dos días de gym por semana, cada sesión lleva de todo (decisión 0063). */
export const WHOLE_TITLE = 'Cuerpo completo';

export function focusOfMuscle(m: Muscle): Focus | null {
  for (const f of FOCI) if (FOCUS[f].muscles.includes(m)) return f;
  return null;
}

interface Logged {
  exercise_id: string;
  sets: unknown[];
}

/** Series por grupo en una sesión. Un ejercicio sin series cuenta como una, para que se note. */
function setsByMuscle(exercises: Logged[]): Map<Muscle, number> {
  const out = new Map<Muscle, number>();
  for (const e of exercises) {
    const m = catalogItem(e.exercise_id)?.muscle;
    if (m) out.set(m, (out.get(m) ?? 0) + Math.max(1, e.sets.length));
  }
  return out;
}

/** Los grupos que nombra el título de cada día. Pierna ya tiene su propia regla. */
const TITLE_MUSCLES: Partial<Record<Focus, Muscle[]>> = {
  push: ['chest', 'shoulders', 'triceps'],
  pull: ['back', 'biceps'],
};

/** Si una sesión trabajó empuje, espalda y pierna, cada uno con dos series o más y al menos una décima parte. */
export function isWhole(exercises: Logged[]): boolean {
  const by = new Map<Focus, number>();
  let total = 0;
  for (const [m, n] of setsByMuscle(exercises)) {
    total += n;
    const f = focusOfMuscle(m);
    if (f) by.set(f, (by.get(f) ?? 0) + n);
  }
  // Una décima parte y dos series: con lo del tapete al final y la espalda cuidada (dos series, decisión 0086) baja de un quinto,
  // y la sesión contaba solo como pierna.
  return total > 0 && FOCI.every((f) => (by.get(f) ?? 0) >= Math.max(2, total / 10));
}

/**
 * Cómo se llama una sesión por lo que trabajó: «Espalda y antebrazo», «Pecho, hombro y tríceps», «Pierna».
 * Entran los grupos con al menos una cuarta parte de las series, hasta tres. Null si no hay nada del catálogo.
 * Si hizo todo lo que nombra el día (dos series o más de cada grupo) y nada más destaca, se llama como el día: Hoy decía
 * «Pecho, hombro y tríceps» y al guardar salía «Pecho y hombro».
 */
export function sessionTitle(exercises: Logged[]): string | null {
  const counts = [...setsByMuscle(exercises)].sort((a, b) => b[1] - a[1]);
  const total = counts.reduce((n, [, c]) => n + c, 0);
  if (!total) return null;
  const top = counts.filter(([, c]) => c >= total / 4).slice(0, 3).map(([m]) => m);
  if (isWhole(exercises)) return WHOLE_TITLE;
  if (top.every((m) => LEG_MUSCLES.has(m))) return 'Pierna';
  for (const f of FOCI) {
    const named = TITLE_MUSCLES[f];
    const all = new Map(counts);
    if (named && top.every((m) => named.includes(m)) && named.every((m) => (all.get(m) ?? 0) >= 2)) return FOCUS[f].title;
  }
  const names = top.map((m) => MUSCLE_NAME[m]);
  const text = names.length === 1 ? names[0]! : `${names.slice(0, -1).join(', ')} y ${names.at(-1)}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Qué día de gym fue una sesión: el que suma más series. Null si nada del catálogo encaja. */
export function sessionFocus(exercises: Logged[]): Focus | null {
  const byFocus = new Map<Focus, number>();
  for (const [m, n] of setsByMuscle(exercises)) {
    const f = focusOfMuscle(m);
    if (f) byFocus.set(f, (byFocus.get(f) ?? 0) + n);
  }
  let best: Focus | null = null;
  for (const [f, n] of byFocus) if (best === null || n > byFocus.get(best)!) best = f;
  return best;
}
