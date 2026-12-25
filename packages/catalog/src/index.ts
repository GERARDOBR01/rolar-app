import { z } from 'zod';

import exercisesData from '../data/exercises.json';
import foodsData from '../data/foods.json';
import gymTermsData from '../data/gym-terms.json';
import principlesData from '../data/principles.json';
import programsData from '../data/programs.json';

import { Joint } from './joint';

export * from './gym-log';

// Se sube cada vez que cambia el contenido del catálogo, para saber con qué versión se parseó cada registro.
// 2: cada ejercicio dice su grupo principal (`muscle`) y qué articulaciones carga (`joints`).
// 3: de 42 a 99 ejercicios: máquinas, poleas, glúteo, abdomen, y agarre y cuello para el jiu jitsu.
// 4: cómo se cuenta el peso de cada ejercicio (`load`): total, por mano o por lado.
// 5: el libro (decisión 0016). De 99 a 154 ejercicios, y cada uno dice sus grupos secundarios, su patrón de movimiento,
//    cuánta técnica pide, cómo se anota y cómo se hace. Más los programas y los principios.
// 6: siete para el jiu jitsu (decisión 0021): caminatas Zercher y con costal, rotación en landmine, arrastre de trineo,
//    nórdico inverso, pies a la barra y zancada lateral. De 154 a 161.
// 7: «Tres de gym y jiu jitsu» deja de ser una copia de empuje, jalón y pierna: agarre, cuello, cadera y menos volumen.
// 8: trece para entrenar con un dolor, casi todos con liga o sin equipo: empuje sin cargar la muñeca, tríceps sin cargar el
//    hombro y espalda sin cargar el codo o la mano (decisión 0041). De 161 a 174.
export const CATALOG_VERSION = 8;

/**
 * Hasta qué versión del catálogo conoce la voz (`since`). Los ejercicios que entraron después existen en toda la app,
 * pero no van en el prompt ni en el anclaje: la voz se midió con estos 99, y más líneas cambian lo que cuesta y lo que
 * acierta. Subirlo es cambiar el parser: sube `PARSER_VERSION` y vuelve a medir en el Lab.
 */
export const VOICE_CATALOG_VERSION = 3;

export const Lang = z.enum(['es', 'en', 'pt']);

export const CatalogKind = z.enum(['position', 'technique', 'exercise']);

// Zonas del cuerpo que acumulan fatiga por separado.
export const BodyRegion = z.enum(['legs', 'push', 'pull', 'grip', 'core', 'neck']);
export type BodyRegion = z.infer<typeof BodyRegion>;

export const Equipment = z.enum(['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'kettlebell', 'smith', 'band', 'medicine_ball', 'other']);
export type Equipment = z.infer<typeof Equipment>;

// Cómo se cuenta el peso que dices de un ejercicio. Sin `load`, es el total.
// - total: lo que levantas entero (barra con sus discos, la pila de la máquina, una mancuerna con las dos manos).
// - per_hand: lo de cada mancuerna, con una en cada mano.
// - per_side: lo de un lado, cuando se hace un lado a la vez (remo a una mano, polea a un brazo).
export const LoadMode = z.enum(['total', 'per_hand', 'per_side']);
export type LoadMode = z.infer<typeof LoadMode>;

// El grupo que más trabaja un ejercicio: con él se nombra una sesión («Espalda y bíceps») y se arma una rutina.
export const Muscle = z.enum([
  'chest',
  'shoulders',
  'triceps',
  'back',
  'traps',
  'biceps',
  'forearms',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'abs',
  'adductors',
  'lower_back',
  'neck',
]);
export type Muscle = z.infer<typeof Muscle>;

// El patrón de movimiento: con él se arma una rutina equilibrada y se busca un reemplazo que haga lo mismo.
// `carry` es cargar o sostener (paseos, colgarse); `power`, lo que se hace rápido (saltos, lanzamientos, cargadas).
export const Pattern = z.enum([
  'squat',
  'hinge',
  'lunge',
  'push_horizontal',
  'push_vertical',
  'pull_horizontal',
  'pull_vertical',
  'carry',
  'core',
  'isolation',
  'power',
]);
export type Pattern = z.infer<typeof Pattern>;

// Básico (mueve varias articulaciones) o aislado.
export const Mechanic = z.enum(['compound', 'isolation']);
export type Mechanic = z.infer<typeof Mechanic>;

// Cuánta técnica pide, no qué tan pesado es.
export const Level = z.enum(['beginner', 'intermediate', 'advanced']);
export type Level = z.infer<typeof Level>;

// Cómo se anota una serie: con peso, solo repeticiones (se puede lastrar) o por tiempo.
export const Tracking = z.enum(['weight', 'bodyweight', 'time']);
export type Tracking = z.infer<typeof Tracking>;

// Dónde puede doler: con esto se apartan los ejercicios que cargan una articulación lastimada.
// `hand` es mano y dedos, lo que más se lastima en jiu jitsu.
export { Joint } from './joint';

export const CatalogItem = z.object({
  // Estable para siempre: los registros guardan este id, nunca el nombre.
  id: z.string().regex(/^[a-z0-9_]+$/),
  kind: CatalogKind,
  names: z.object({ es: z.string(), en: z.string(), pt: z.string().optional() }),
  // Formas en que la gente lo dice al hablar, en cualquier idioma.
  aliases: z.array(z.string()).default([]),
  // Solo ejercicios: a qué zonas carga (la primera es la principal), su grupo, sus articulaciones y con qué se hace.
  regions: z.array(BodyRegion).optional(),
  muscle: Muscle.optional(),
  joints: z.array(Joint).optional(),
  equipment: Equipment.optional(),
  load: LoadMode.optional(),
  // Lo hace y lo nombra casi todo el mundo: solo estos entran en la pista del oído, que tiene poco espacio.
  common: z.boolean().optional(),
  // En qué versión del catálogo entró. La voz conoce hasta `VOICE_CATALOG_VERSION`.
  since: z.number().int().positive().optional(),
  // Los otros grupos que trabaja, del que más al que menos.
  secondary: z.array(Muscle).optional(),
  pattern: Pattern.optional(),
  mechanic: Mechanic.optional(),
  level: Level.optional(),
  tracking: Tracking.optional(),
  // Se hace un lado a la vez.
  unilateral: z.boolean().optional(),
  // Cómo se hace, en dos a cinco frases cortas, y lo que hay que evitar. En el tono de la app (docs/ESENCIA.md).
  cues: z.array(z.string().min(1)).optional(),
  avoid: z.array(z.string().min(1)).optional(),
});
export type CatalogItem = z.infer<typeof CatalogItem>;

/** Un ejercicio del libro: todo lo que un ejercicio debe decir. Las posiciones y técnicas (después) no lo llevan. */
export const Exercise = CatalogItem.required({
  regions: true,
  muscle: true,
  joints: true,
  equipment: true,
  since: true,
  secondary: true,
  pattern: true,
  mechanic: true,
  level: true,
  tracking: true,
  unilateral: true,
  cues: true,
  avoid: true,
}).extend({ kind: z.literal('exercise') });
export type Exercise = z.infer<typeof Exercise>;

/** Minúsculas y sin acentos, para comparar alias sin importar cómo se escribieron. */
export function normalizeTerm(term: string): string {
  return term.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

export const Catalog = z.array(CatalogItem).superRefine((items, ctx) => {
  const ids = new Set<string>();
  // Un alias que apunta a dos ítems confundiría al parser: si es ambiguo, no se pone como alias.
  const terms = new Map<string, string>();
  for (const item of items) {
    if (ids.has(item.id)) ctx.addIssue({ code: 'custom', message: `id duplicado: ${item.id}` });
    ids.add(item.id);
    for (const term of [item.names.es, item.names.en, ...item.aliases]) {
      const key = normalizeTerm(term);
      const owner = terms.get(key);
      if (owner && owner !== item.id) {
        ctx.addIssue({ code: 'custom', message: `alias "${term}" repetido en ${owner} y ${item.id}` });
      }
      terms.set(key, item.id);
    }
  }
});

// Primero las reglas de todo el catálogo (ids y alias sin repetir); luego, que cada ejercicio venga completo.
Catalog.parse(exercisesData);
export const EXERCISES: Exercise[] = z.array(Exercise).parse(exercisesData);

/** Los ejercicios que la voz conoce (ver `VOICE_CATALOG_VERSION`), en el orden del catálogo. */
export const VOICE_EXERCISES: Exercise[] = EXERCISES.filter((e) => e.since <= VOICE_CATALOG_VERSION);

/** Palabras de gym que no son ejercicios, para el vocabulario del reconocimiento de voz. */
export const GYM_TERMS: string[] = z.array(z.string()).parse(gymTermsData);

const exerciseIds = new Set(EXERCISES.map((e) => e.id));
export function isExerciseId(id: string): boolean {
  return exerciseIds.has(id);
}
export * from './coach-read';

// ============ PROGRAMAS ============
// Rutinas completas para empezar: de aquí sale tu plan al contestar la bienvenida, y desde ahí son tuyas.

export const Goal = z.enum(['muscle', 'strength', 'general', 'combat']);
export type Goal = z.infer<typeof Goal>;

// Lo que hace falta para seguirlo: un gym, mancuernas, una pesa rusa o nada.
export const ProgramEquipment = z.enum(['gym', 'dumbbells', 'kettlebell', 'bodyweight']);
export type ProgramEquipment = z.infer<typeof ProgramEquipment>;

const ProgramExercise = z
  .object({
    exercise_id: z.string(),
    sets: z.number().int().min(1).max(10),
    // Repeticiones a las que se apunta, o segundos si el ejercicio va por tiempo.
    reps: z.number().int().min(1).max(100).optional(),
    seconds: z.number().int().min(5).max(600).optional(),
  })
  .strict();

const ProgramDay = z.discriminatedUnion('type', [
  z.object({ type: z.literal('gym'), id: z.string(), name: z.string(), exercises: z.array(ProgramExercise).min(1) }).strict(),
  z
    .object({
      type: z.literal('combat'),
      id: z.string(),
      name: z.string(),
      discipline: z.enum(['bjj', 'mma', 'striking', 'wrestling']),
      kind: z.enum(['technique', 'sparring', 'mixed', 'competition']),
      minutes: z.number().int().optional(),
    })
    .strict(),
]);
export type ProgramDay = z.infer<typeof ProgramDay>;

export const Program = z
  .object({
    id: z.string().regex(/^[a-z0-9_]+$/),
    name: z.string(),
    // Para quién es, en una frase.
    blurb: z.string(),
    goal: Goal,
    level: Level,
    equipment: ProgramEquipment,
    // Por qué está armado así y cómo se avanza en él.
    why: z.string(),
    progression: z.string(),
    plan: z
      .object({
        perWeek: z.object({ gym: z.number().int().min(0).max(7), combat: z.number().int().min(0).max(14) }).strict(),
        days: z.array(ProgramDay).min(1),
      })
      .strict(),
  })
  .strict();
export type Program = z.infer<typeof Program>;

export const PROGRAMS: Program[] = z.array(Program).parse(programsData);

// ============ PRINCIPIOS ============
// Lo que hay detrás de los programas, en corto: cuántas series, qué tan duro, cuánto descansar.

export const Principle = z.object({ id: z.string().regex(/^[a-z0-9_]+$/), title: z.string(), body: z.string() }).strict();
export type Principle = z.infer<typeof Principle>;

export const PRINCIPLES: Principle[] = z.array(Principle).parse(principlesData);

// ============ ALIMENTOS ============
// Para la comida (decisión 0030): lo más común en México, con sus valores por 100 g (o 100 ml) y una porción como se
// sirve. Vienen de la base propia de Grind001 (del mismo autor), tomada de tablas públicas de composición: son
// aproximados. Rolar no cuenta calorías: un alimento se vuelve porciones del SMAE (`portionsOfFood` en core).

export const FoodCategory = z.enum(['protein', 'dairy', 'cereal', 'legume', 'fruit', 'vegetable', 'fat', 'drink', 'sweet', 'dish', 'supplement', 'other']);
export type FoodCategory = z.infer<typeof FoodCategory>;

export const Food = z
  .object({
    id: z.string().regex(/^[a-z0-9_]+$/),
    name: z.string().min(1),
    kcal: z.number().min(0).max(900),
    protein: z.number().min(0).max(100),
    carbs: z.number().min(0).max(100),
    fat: z.number().min(0).max(100),
    /** Lo que pesa la porción de `serving`, en gramos (o ml). */
    serving_g: z.number().positive().max(1000),
    serving: z.string().min(1),
    category: FoodCategory,
  })
  .strict();
export type Food = z.infer<typeof Food>;

export const FOODS: Food[] = z.array(Food).parse(foodsData);

// ============ PROGRAMAS DE LA NUBE ============
// Los programas se pueden cambiar sin sacar otra versión de la app (decisión 0031): la tabla remote_programs trae
// cambios (mismo id), nuevos (otro id) o escondidos (`hidden`). Lo que llega pasa por el mismo esquema que el libro y
// sus ejercicios tienen que existir en este catálogo; si no, se ignora y queda el de la app.

export interface RemoteProgram {
  id: string;
  data: unknown;
  hidden: boolean;
}

/** Un programa que llegó de la nube, si está bien escrito y todos sus ejercicios existen. Si no, null. */
export function validProgram(id: string, data: unknown): Program | null {
  const parsed = Program.safeParse(data);
  if (!parsed.success || parsed.data.id !== id) return null;
  const days = parsed.data.plan.days;
  if (new Set(days.map((d) => d.id)).size !== days.length) return null;
  for (const d of days) if (d.type === 'gym' && !d.exercises.every((e) => isExerciseId(e.exercise_id))) return null;
  return parsed.data;
}

/**
 * Los programas que se ven: los de la app con los de la nube encima. Un id que ya existe se cambia en su lugar; uno
 * nuevo va al final; `hidden` lo quita. Lo mal escrito se ignora.
 */
export function mergePrograms(bundled: Program[], remote: RemoteProgram[]): Program[] {
  const hidden = new Set(remote.filter((r) => r.hidden).map((r) => r.id));
  const fresh = new Map<string, Program>();
  for (const r of remote) {
    if (r.hidden) continue;
    const p = validProgram(r.id, r.data);
    if (p) fresh.set(p.id, p);
  }
  const out = bundled.filter((p) => !hidden.has(p.id)).map((p) => fresh.get(p.id) ?? p);
  const known = new Set(bundled.map((p) => p.id));
  for (const p of fresh.values()) if (!known.has(p.id)) out.push(p);
  return out;
}
