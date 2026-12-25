// La guía del gym: calentar, estirar, recuperarte y volver de un dolor, dicho corto. Lo de músculo y fuerza son los
// principios del libro (PRINCIPLES). De dónde sale cada cosa y qué es criterio nuestro: docs/research/guia-de-gym.md.
import type { Joint } from '@rolar/catalog';

import { catalogItem, JOINT, type Focus } from './body';
import { exerciseName } from './confirm';
import { avoidedJoints, type Pain } from './health';
import type { Part, PartState } from './panel';
import { BAR } from './plates';

export interface GuideStep {
  name: string;
  /** Cuánto: «10 por lado». */
  dose: string;
  how: string;
  /** El ejercicio del libro, si lo hay: abre su ficha. */
  exercise?: string;
  /** El dibujo (apps/mobile/src/figures/moves.ts). */
  art?: string;
  /** Con reloj: segundos de cada vez, si va por lados y cuántas veces. */
  seconds?: number;
  sides?: boolean;
  times?: number;
  /** Lo que carga o fuerza: con eso lastimado, no sale. En un ejercicio del libro lo dice el libro. Criterio nuestro. */
  joints?: Joint[];
}

// ============ CALENTAR ============

const step = (name: string, dose: string, how: string, more: Pick<GuideStep, 'art' | 'seconds' | 'sides' | 'times' | 'joints'> = {}): GuideStep => ({ name, dose, how, ...more });
const DRAWN = new Set(['band_pull_apart', 'push_up', 'glute_bridge', 'bodyweight_squat']);
/** Un ejercicio del libro: el nombre sale de ahí y se puede abrir su ficha. */
const move = (exercise: string, dose: string, how: string): GuideStep => ({ name: exerciseName(exercise), dose, how, exercise, joints: catalogItem(exercise)?.joints ?? [], ...(DRAWN.has(exercise) ? { art: exercise } : {}) });

const EASY = step('Entrar en calor', '3 a 5 min', 'Bici, remo, cuerda o caminar rápido, hasta sentir el cuerpo caliente. Todavía puedes platicar.', { art: 'cardio', seconds: 180 });

export const WARMUP: Record<Focus, GuideStep[]> = {
  push: [
    EASY,
    step('Círculos de brazos', '10 por lado', 'De chicos a grandes, hacia adelante y hacia atrás.', { art: 'arm_circles', joints: ['shoulder'] }),
    move('band_pull_apart', '15', 'Con una liga ligera. Sin liga, junta las escápulas con los brazos al frente.'),
    move('push_up', '8 a 10', 'Lejos de cansarte. Con las manos en un banco si hace falta.'),
  ],
  pull: [
    EASY,
    step('Gato y camello', '8', 'En cuatro puntos, redondea y arquea la espalda despacio.', { art: 'cat_camel', joints: ['lower_back', 'shoulder', 'wrist', 'hand'] }),
    step('Colgarte y juntar escápulas', '6 a 8', 'Brazos rectos: baja los hombros lejos de las orejas y suelta.', { art: 'scap_pull', joints: ['shoulder', 'elbow', 'wrist', 'hand'] }),
    move('band_pull_apart', '15', 'Con una liga ligera.'),
  ],
  legs: [
    EASY,
    step('Balanceos de pierna', '10 por lado', 'Al frente y atrás, y luego de lado, agarrado de algo.', { art: 'leg_swing', joints: ['hip'] }),
    move('glute_bridge', '12', 'Sin peso. Aprieta arriba un segundo.'),
    move('bodyweight_squat', '10', 'Baja despacio y quédate abajo dos segundos en las últimas.'),
  ],
};

/** Antes de rolar: lo que el tapete pide mover. */
export const MAT_WARMUP: GuideStep[] = [
  step('Entrar en calor', '3 a 5 min', 'Trote, desplazamientos o cuerda.', { art: 'cardio', seconds: 180 }),
  step('Escapes de cadera', '10 por lado', 'Camarones a lo largo del tapete, sin prisa.', { art: 'hip_escape', joints: ['neck', 'shoulder', 'lower_back', 'hip', 'knee', 'ankle'] }),
  move('glute_bridge', '10', 'Con giro al hombro en las últimas, como al salir de la montada.'),
  step('Cuello', '5 por lado', 'Di que sí, di que no y lleva la oreja al hombro, despacio y sin forzar.', { art: 'neck_tilt', joints: ['neck'] }),
  step('Muñecas y tobillos', '10 círculos', 'Los dos lados.', { art: 'wrists_ankles', joints: ['wrist', 'hand', 'ankle'] }),
  step('Primera rola suave', '1 ronda', 'A medio ritmo, para que lo duro no te agarre frío.', { art: 'roll' }),
];

/** Las series de aproximación: [parte del peso, repeticiones]. Criterio nuestro: no hay una receta probada. */
const RAMP: [number, number][] = [
  [0.5, 8],
  [0.7, 5],
  [0.85, 2],
];

export interface RampSet {
  weight: number;
  reps: number;
}

/** Cómo subir hasta tu peso del primer ejercicio, en pesos que se pueden poner. Vacío si es muy ligero para necesitarlo. */
export function rampSets(weight: number, unit: 'kg' | 'lb', barbell: boolean): RampSet[] {
  if (!Number.isFinite(weight) || weight <= 0) return [];
  const jump = unit === 'kg' ? 2.5 : 5;
  const floor = barbell ? BAR[unit] : jump;
  const out: RampSet[] = [];
  for (const [part, reps] of RAMP) {
    const w = Math.max(floor, Math.round((weight * part) / jump) * jump);
    // Ni el mismo peso dos veces, ni tan cerca del tuyo que ya sea una serie de trabajo.
    if (w <= weight * 0.9 && w > (out.at(-1)?.weight ?? 0)) out.push({ weight: w, reps });
  }
  return out;
}

/** El ejercicio con que conviene hacerlas: el primer básico con peso. */
export function rampFor(exercises: { exercise_id: string; sets: { weight?: number; unit?: 'kg' | 'lb'; set_type?: string }[] }[]) {
  for (const e of exercises) {
    const item = catalogItem(e.exercise_id);
    const set = e.sets.find((s) => s.weight !== undefined && s.set_type !== 'warmup');
    if (item?.mechanic !== 'compound' || set?.weight === undefined) continue;
    const unit = set.unit ?? 'kg';
    const sets = rampSets(set.weight, unit, item.equipment === 'barbell');
    return sets.length ? { exercise_id: e.exercise_id, unit, sets } : null;
  }
  return null;
}

// ============ ESTIRAR ============

export const STRETCHES: GuideStep[] = [
  step('Cadera al frente', '30 s por lado, 2 veces', 'Una rodilla en el piso, la otra al frente. Aprieta el glúteo de atrás y avanza la cadera.', { art: 'hip_flexor', joints: ['hip', 'knee'], seconds: 30, sides: true, times: 2 }),
  step('Femoral', '30 s por lado, 2 veces', 'Boca arriba, sube una pierna con una toalla o tu cinta. La rodilla casi recta.', { art: 'hamstring', joints: ['hip', 'lower_back'], seconds: 30, sides: true, times: 2 }),
  step('Aductor', '45 s, 2 veces', 'Rana: rodillas abiertas en el tapete y la cadera hacia atrás. Ayuda a la guardia.', { art: 'frog', joints: ['hip', 'knee'], seconds: 45, times: 2 }),
  step('Glúteo', '30 s por lado, 2 veces', 'Boca arriba, cruza un tobillo sobre la otra rodilla y jala el muslo. No fuerces la rodilla.', { art: 'figure_four', joints: ['hip', 'knee'], seconds: 30, sides: true, times: 2 }),
  step('Espalda alta', '8 por lado', 'De lado, rodillas dobladas: abre el brazo de arriba hasta el otro lado y sigue la mano con la vista.', { art: 'open_book', joints: ['shoulder', 'neck', 'lower_back'] }),
  step('Dorsal', '30 s, 2 veces', 'Manos en un banco, cadera atrás y deja caer el pecho.', { art: 'lat_bench', joints: ['shoulder', 'lower_back'], seconds: 30, times: 2 }),
  step('Pecho', '30 s por lado, 2 veces', 'Antebrazo en el marco de una puerta y gira el cuerpo hacia el otro lado.', { art: 'chest_door', joints: ['shoulder', 'elbow'], seconds: 30, sides: true, times: 2 }),
  step('Pantorrilla', '30 s por lado, 2 veces', 'Manos en la pared, talón de atrás en el piso.', { art: 'calf_wall', joints: ['ankle'], seconds: 30, sides: true, times: 2 }),
  step('Antebrazo', '30 s por lado, 2 veces', 'Brazo recto, jala los dedos hacia ti y luego hacia abajo. Bien después de rolar con kimono.', { art: 'forearm', joints: ['wrist', 'hand', 'elbow'], seconds: 30, sides: true, times: 2 }),
];

/** Qué estirar según lo que hiciste: con tres o cuatro basta. */
const STRETCH_FOR: Record<Focus | 'bjj', string[]> = {
  push: ['Pecho', 'Dorsal', 'Espalda alta'],
  pull: ['Dorsal', 'Antebrazo', 'Espalda alta'],
  legs: ['Cadera al frente', 'Femoral', 'Glúteo', 'Pantorrilla'],
  bjj: ['Cadera al frente', 'Aductor', 'Glúteo', 'Antebrazo'],
};

// ============ CON LO QUE TE DUELE ============

/** Lo mismo que aparta la rutina: «Duele» y «Fuerte». Con una molestia, la guía va completa. */
const clear = (steps: readonly GuideStep[], avoid: Set<Joint>) => steps.filter((s) => !(s.joints ?? []).some((j) => avoid.has(j)));

/** Lo que entra a calentar si lo de siempre cargaba lo que duele: suave y sin equipo. */
const GENTLE = [WARMUP.pull[1]!, WARMUP.push[1]!, WARMUP.legs[2]!, WARMUP.legs[1]!];
const LOWER: Joint[] = ['lower_back', 'hip', 'knee', 'ankle'];

// ============ CON LO QUE TRAES CARGADO (decisión 0052) ============

/** Los estiramientos de cada parte, el que más le toca primero. El abdomen no lleva. Criterio nuestro. */
const STRETCH_PART: Record<Part, string[]> = {
  legs: ['Cadera al frente', 'Femoral', 'Glúteo', 'Pantorrilla'],
  chest: ['Pecho'],
  shoulder: ['Pecho', 'Dorsal'],
  back: ['Dorsal', 'Espalda alta'],
  arm: ['Antebrazo'],
  grip: ['Antebrazo'],
  neck: ['Espalda alta'],
  core: [],
};
const MAX_LOADED = 4;

/** Lo que ya no está fresco y tiene qué estirar, de lo más cargado a lo menos. */
export const loadedParts = (parts: PartState[]): Part[] =>
  parts
    .filter((p) => p.state !== 'fresh' && STRETCH_PART[p.part].length > 0)
    .sort((a, b) => b.level - a.level)
    .map((p) => p.part);

/** Hasta cuatro: el principal de cada parte cargada y luego los demás, en ese orden. */
function stretchesForLoaded(loaded: Part[], avoid: Set<Joint>): GuideStep[] {
  const open = clear(STRETCHES, avoid);
  const out: GuideStep[] = [];
  for (let turn = 0; turn < MAX_LOADED; turn++)
    for (const part of loaded) {
      const s = open.find((x) => x.name === STRETCH_PART[part][turn]);
      if (s && out.length < MAX_LOADED && !out.includes(s)) out.push(s);
    }
  return out;
}

/** Un movimiento suave para la parte más cargada, si ese día no la calienta ya. */
const WARM_PART: Partial<Record<Part, GuideStep>> = {
  legs: WARMUP.legs[1]!,
  back: WARMUP.pull[1]!,
  shoulder: WARMUP.push[1]!,
  chest: WARMUP.push[1]!,
  neck: MAT_WARMUP[3]!,
  grip: MAT_WARMUP[4]!,
};
const DAY_PARTS: Record<Focus | 'bjj', Part[]> = {
  push: ['chest', 'shoulder', 'arm'],
  pull: ['back', 'arm', 'grip', 'shoulder'],
  legs: ['legs'],
  bjj: ['legs', 'neck', 'grip', 'back', 'shoulder', 'chest'],
};

/** Solo de lo que ese día vas a usar: calentar lo que no toca no ayuda. Null si nada, o si ya está. */
export function extraWarmup(day: Focus | 'bjj', loaded: Part[], avoid: Set<Joint> = new Set()): { part: Part; step: GuideStep } | null {
  const base = day === 'bjj' ? MAT_WARMUP : WARMUP[day];
  for (const part of loaded) {
    const s = WARM_PART[part];
    if (s && DAY_PARTS[day].includes(part) && !base.some((x) => x.name === s.name) && clear([s], avoid).length) return { part, step: s };
  }
  return null;
}

/**
 * Cómo calentar ese día sin cargar lo que te duele. Entrar en calor siempre va, sin saltos si es de la espalda baja para abajo y sin remo si es de arriba;
 * si quedan menos de dos movimientos, entran otros suaves. Si vas a usar algo que traes cargado, entra un movimiento más. Antes de rolar, el último paso es avisarle a tu compañero.
 */
export function warmupFor(day: Focus | 'bjj', pains: Pain[] = [], loaded: Part[] = []): GuideStep[] {
  const avoid = avoidedJoints(pains);
  const extra = extraWarmup(day, loaded, avoid)?.step;
  const base = day === 'bjj' ? MAT_WARMUP : WARMUP[day];
  // Después de entrar en calor, y antes de lo más movido.
  const steps = extra ? [base[0]!, extra, ...base.slice(1)] : base;
  if (!avoid.size) return steps;
  const [heat, ...rest] = steps;
  const low = LOWER.some((j) => avoid.has(j));
  const easy = { ...heat!, how: low ? 'Bici suave o caminar, lo que no te moleste. Sin saltar ni trotar.' : 'Bici o caminar rápido, hasta sentir el cuerpo caliente. Sin remo ni cuerda.' };
  const roll = rest.find((s) => s.art === 'roll');
  const kept = clear(rest.filter((s) => s !== roll), avoid);
  for (const s of clear(GENTLE, avoid)) if (kept.length < 2 && !kept.some((k) => k.name === s.name)) kept.push(s);
  return [easy, ...kept, ...(roll ? [{ ...roll, how: 'Dile a tu compañero qué te duele. A medio ritmo, y si molesta, paras.' }] : [])];
}

/** Qué estirar después de ese día (null: todos) sin forzar lo que te duele; se completa con otros para que no quede en uno. */
export function stretchesFor(day: Focus | 'bjj' | 'loaded' | null, pains: Pain[] = [], loaded: Part[] = []): GuideStep[] {
  const avoid = avoidedJoints(pains);
  if (day === 'loaded') return stretchesForLoaded(loaded, avoid);
  const steps = day ? STRETCHES.filter((s) => STRETCH_FOR[day].includes(s.name)) : STRETCHES;
  if (!avoid.size) return steps;
  const kept = clear(steps, avoid);
  for (const s of clear(STRETCHES, avoid)) if (kept.length < 3 && !kept.includes(s)) kept.push(s);
  return kept;
}

/** «Sin lo que carga el hombro ni la rodilla.», para decir por qué no sale lo de siempre. Null si no duele nada. */
export function guideWithout(pains: Pain[]): string | null {
  const names = [...avoidedJoints(pains)].map((j) => JOINT[j].the);
  return names.length ? `Sin lo que carga ${names.join(' ni ')}.` : null;
}

// ============ PASO A PASO ============

/** Una pantalla del paso a paso: un ejercicio, o una vez de un estiramiento con su lado y su reloj. */
export interface GuidePhase {
  step: GuideStep;
  /** «Un lado · 1 de 2», o vacío. */
  label: string;
  /** Null: sin reloj, avanzas tú. */
  seconds: number | null;
}

export function guidePhases(steps: GuideStep[]): GuidePhase[] {
  return steps.flatMap((s): GuidePhase[] => {
    if (!s.seconds) return [{ step: s, label: '', seconds: null }];
    const times = s.times ?? 1;
    return Array.from({ length: times }, (_, k) => k + 1).flatMap((n) =>
      (s.sides ? ['Un lado', 'El otro lado'] : ['']).map((side) => ({ step: s, label: [side, times > 1 && `${n} de ${times}`].filter(Boolean).join(' · '), seconds: s.seconds! })),
    );
  });
}

/** Lo que dura más o menos, en minutos: el reloj y medio minuto por lo que va contado. */
export const guideMinutes = (steps: GuideStep[]): number => Math.max(1, Math.round(guidePhases(steps).reduce((n, p) => n + (p.seconds ?? 30), 0) / 60));

// ============ RECUPERARTE ============

export const RECOVERY: { title: string; body: string }[] = [
  { title: 'Dormir', body: 'Es lo primero. Una noche entera sin dormir baja el rendimiento, y dormir menos de siete horas seguido se considera poco. Cuánto necesitas tú cambia: si despiertas cansado, te falta.' },
  { title: 'Comer', body: 'Para el músculo alcanza con cerca de 1.6 gramos de proteína por kilo de peso al día, sumando todas las comidas. En Atleta ves tus porciones.' },
  { title: 'Moverte suave', body: 'Al día siguiente de algo duro, caminar o hacer bici ligera de 20 a 30 minutos. Quita algo de lo adolorido, por un rato.' },
  { title: 'Masaje', body: 'De lo que se ha medido, es lo que más ayuda con las agujetas. El rodillo es la versión barata.' },
  { title: 'Agua fría', body: 'Baja las agujetas, pero justo después de las pesas puede quitarte algo de músculo y fuerza. Guárdala para torneos o semanas de mucho tapete.' },
  { title: 'La piel', body: 'Báñate pronto después de rolar y lava el kimono cada vez. Si te sale una mancha, un grano o una herida que no conoces, no ruedes hasta que te la vean.' },
  { title: 'Estirar', body: 'Sirve para moverte mejor, no para quitar agujetas.' },
];

// ============ VOLVER DE UN DOLOR ============

/** Para todas las zonas. La medida del dolor es criterio nuestro. */
export const RETURN_RULES = [
  'Empieza cuando ya baje, no cuando está fuerte.',
  'Una molestia leve mientras lo haces está bien. Si sube, o al otro día amaneces peor, baja el peso o las repeticiones.',
  'Dos o tres días por semana. Sube un poco solo si dos veces seguidas salió bien.',
];

/** Esto no se entrena: se atiende. */
export const SEE_SOMEONE = [
  'Tronó y se hinchó, no puedes apoyar o mover, o se ve deforme.',
  'Se te duerme o pierdes fuerza en un brazo o una pierna.',
  'Dolor de espalda y se duerme la entrepierna, o te cuesta orinar o aguantarte: ve a urgencias ese mismo día.',
  'Un golpe en la cabeza o el cuello con mareo, vómito, confusión o dolor fuerte: a urgencias.',
  'Dura más de una semana o te despierta de noche.',
];

export const COMEBACK: Record<Joint, GuideStep[]> = {
  neck: [move('neck_isometric', '3 de 10 s por lado', 'Fuerza media contra tu mano, sin que se mueva la cabeza.'), move('band_pull_apart', '2 de 15', 'Ligera: la espalda alta ayuda al cuello.')],
  shoulder: [
    move('shoulder_external_rotation', '3 de 12 a 15 por lado', 'Codo pegado al cuerpo y peso ligero.'),
    move('band_pull_apart', '3 de 15', 'Con los hombros lejos de las orejas.'),
    move('incline_push_up', '3 de 8 a 12', 'Manos en un banco. Baja la altura conforme deje de molestar.'),
  ],
  elbow: [
    move('reverse_wrist_curl', '3 de 12 a 15', 'Si molesta por fuera. Baja en tres segundos.'),
    move('wrist_curl', '3 de 12 a 15', 'Si molesta por dentro. Baja en tres segundos.'),
    move('hammer_curl', '2 de 12', 'Ligero, sin balancearte.'),
  ],
  wrist: [move('wrist_curl', '2 de 15', 'Muy ligero y con todo el recorrido.'), move('reverse_wrist_curl', '2 de 15', 'Muy ligero.')],
  hand: [
    step('Abrir los dedos contra una liga', '3 de 15', 'Una liga alrededor de los dedos: ábrelos y regresa despacio.'),
    step('Apretar una pelota suave', '3 de 10', 'Aguanta tres segundos. Sin dolor en la articulación.'),
  ],
  lower_back: [
    move('bird_dog', '3 de 6 por lado', 'Aguanta cinco segundos sin que gire la cadera.'),
    move('dead_bug', '3 de 6 por lado', 'La espalda baja pegada al piso.'),
    move('side_plank', '3 de 15 a 20 s por lado', 'Con las rodillas en el piso si hace falta.'),
    move('glute_bridge', '3 de 12', 'Sube con el glúteo, no con la espalda.'),
  ],
  hip: [
    move('glute_bridge', '3 de 12', 'Aprieta arriba dos segundos.'),
    move('banded_lateral_walk', '2 de 10 por lado', 'Pasos cortos, sin que se junten las rodillas.'),
    move('copenhagen_plank', '2 de 10 a 15 s por lado', 'Para la ingle. Empieza con la rodilla apoyada, no el pie.'),
  ],
  knee: [
    move('wall_sit', '3 de 30 s', 'Solo hasta donde no moleste.'),
    move('step_up', '3 de 8 por lado', 'Cajón bajo; baja en tres segundos.'),
    move('glute_bridge', '3 de 12', 'La cadera también cuida la rodilla.'),
  ],
  ankle: [
    step('Pararte en un pie', '3 de 30 s por lado', 'Cuando sea fácil, con los ojos cerrados y cerca de una pared.'),
    move('single_leg_calf_raise', '3 de 10 por lado', 'Con las dos piernas primero. Baja despacio.'),
    move('tibialis_raise', '3 de 15', 'Espalda en la pared y levanta las puntas.'),
  ],
};

/** Los de esa zona, sin los que cargan otra que también te duele. */
export const comebackSteps = (joint: Joint, pains: Pain[] = []): GuideStep[] => clear(COMEBACK[joint], avoidedJoints(pains));
