// Lo que comes (decisión 0030), contado en porciones del Sistema Mexicano de Alimentos Equivalentes (SMAE), como lo
// hacen los nutriólogos en México: «una tortilla es un cereal, 30 g de pollo son una proteína». Contar porciones es
// más rápido que contar calorías y se aprende en una semana.
//
// Cuánto toca comer cambia con el día, como el gym (lo de Rolar): más en día de jiu jitsu, menos en descanso.
// 1. Lo que gastas en reposo: Mifflin-St Jeor (la fórmula que más acierta en adultos), o 22 kcal por kilo si faltan datos.
// 2. Tu día normal: reposo × 1.35 (trabajo, caminar, vida).
// 3. Lo que gastas entrenando: METs del Compendio de actividad física: gym 5 y jiu jitsu 7, menos el reposo que ya se contó.
// 4. Tu meta: bajar quita 20 %, subir suma 10 %; en campamento manda el plan del pesaje (weigh-in.ts).
//    Un menor, quien no dijo su año o su altura, y quien ya está bajo de peso, no bajan: comen lo que gastan (decisiones 0075 y 0084).
//    Nunca abajo del piso (energyFloor) ni arriba del tope (MAX_KCAL).
// 5. Proteína por kilo (2.2 al bajar, 2.0 al mantener, 1.8 al subir); grasa, 25 % de la energía; lo demás, carbohidrato.
// Esto es una guía de entrenamiento, no un plan clínico: quien tenga una condición de salud, con su nutriólogo.
import type { Food } from '@rolar/catalog';

import { addDays, daysBetween } from './dates';
import { ageOf, loseCheck, type AthleteProfile, type Sex, type WeightGoal } from './athlete';

export type FoodGroup = 'verduras' | 'frutas' | 'cereales' | 'leguminosas' | 'proteina' | 'lacteos' | 'grasas' | 'azucares';

export interface GroupInfo {
  id: FoodGroup;
  name: string;
  /** Por porción (un equivalente): kcal y gramos de proteína, carbohidrato y grasa. */
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  /** Qué es una porción, como se sirve. */
  examples: string[];
}

// Valores por equivalente del SMAE. Proteína: los de origen animal con poca grasa; lácteos: semidescremados.
export const FOOD_GROUPS: GroupInfo[] = [
  {
    id: 'proteina',
    name: 'Proteína',
    kcal: 55,
    protein: 7,
    carbs: 0,
    fat: 3,
    examples: ['30 g de pechuga de pollo o de bistec', '40 g de pescado o atún', '2 claras de huevo', '40 g de queso panela'],
  },
  {
    id: 'cereales',
    name: 'Cereales',
    kcal: 70,
    protein: 2,
    carbs: 15,
    fat: 0,
    examples: ['1 tortilla de maíz', '1/3 de taza de arroz cocido', '1/2 taza de pasta cocida', '1/3 de taza de avena', '1/2 bolillo sin migajón'],
  },
  {
    id: 'verduras',
    name: 'Verduras',
    kcal: 25,
    protein: 2,
    carbs: 4,
    fat: 0,
    examples: ['1 taza cruda o 1/2 cocida', 'nopales, brócoli, calabacita, jitomate, espinaca'],
  },
  {
    id: 'frutas',
    name: 'Frutas',
    kcal: 60,
    protein: 0,
    carbs: 15,
    fat: 0,
    examples: ['1 manzana chica', '1/2 plátano', '1 taza de papaya o melón', '1 naranja'],
  },
  {
    id: 'leguminosas',
    name: 'Leguminosas',
    kcal: 120,
    protein: 8,
    carbs: 20,
    fat: 1,
    examples: ['1/2 taza de frijoles, lentejas o garbanzos cocidos'],
  },
  {
    id: 'lacteos',
    name: 'Lácteos',
    kcal: 110,
    protein: 9,
    carbs: 12,
    fat: 4,
    examples: ['1 taza de leche semidescremada', '3/4 de taza de yogur natural'],
  },
  {
    id: 'grasas',
    name: 'Grasas',
    kcal: 45,
    protein: 0,
    carbs: 0,
    fat: 5,
    examples: ['1 cucharadita de aceite', '1/3 de aguacate', '1 cucharadita de mantequilla'],
  },
  {
    id: 'azucares',
    name: 'Azúcares',
    kcal: 40,
    protein: 0,
    carbs: 10,
    fat: 0,
    examples: ['2 cucharaditas de azúcar o de miel', '1/2 pan dulce cuenta como 2'],
  },
];

export const FOOD_GROUP_IDS = FOOD_GROUPS.map((g) => g.id);
const GROUP = new Map(FOOD_GROUPS.map((g) => [g.id, g]));
export const groupInfo = (id: FoodGroup): GroupInfo => GROUP.get(id)!;

export type Portions = Partial<Record<FoodGroup, number>>;

/** Lo que comiste un día: porciones por grupo y vasos de agua (250 ml). */
export interface FoodEntry {
  portions: Portions;
  water_glasses?: number;
}

export interface Macros {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

/** Un entreno del día, para la cuenta: lo que toca o lo que hiciste. */
export interface DayTraining {
  kind: 'gym' | 'bjj';
  minutes: number;
}

/** METs netos (sin el reposo, que ya se cuenta). */
const NET_MET: Record<DayTraining['kind'], number> = { gym: 4, bjj: 6 };
const LIFE = 1.35;

/**
 * El peso para la proteína, el agua y lo que gastas entrenando. Arriba de un IMC de 30 el peso de más pide poco de las tres, así que se
 * cuenta hasta ahí; sin altura, hasta 100 kg. Abajo de eso es tu peso, tal cual (decisión 0084; criterio nuestro).
 */
export const referenceKg = (kg: number, heightCm: number | null): number => Math.min(kg, heightCm ? 30 * (heightCm / 100) ** 2 : 100);

/** Lo que gastas en reposo, en kcal. */
export function restingEnergy(kg: number, p: Pick<AthleteProfile, 'height_cm' | 'born_year' | 'sex'>, today: string): number {
  const age = ageOf(p.born_year, today);
  if (!p.height_cm || age === null) return Math.round(Math.min(kg, 150) * 22);
  const s: Record<Sex | 'none', number> = { male: 5, female: -161, none: -78 };
  return Math.round(10 * kg + 6.25 * p.height_cm - 5 * age + s[p.sex ?? 'none']);
}

/** Lo que gastas en todo el día, con lo que entrenas. */
export function dayEnergy(kg: number, p: Pick<AthleteProfile, 'height_cm' | 'born_year' | 'sex'>, today: string, training: DayTraining[]): number {
  const base = restingEnergy(kg, p, today) * LIFE;
  return Math.round(base + sportEnergy(kg, p, training));
}

const sportEnergy = (kg: number, p: Pick<AthleteProfile, 'height_cm'>, training: DayTraining[]) =>
  training.reduce((acc, t) => acc + NET_MET[t.kind] * referenceKg(kg, p.height_cm) * (Math.max(0, t.minutes) / 60), 0);

/**
 * Lo menos que se come al día sin supervisión: 1,200 kcal en mujeres y 1,500 en hombres (AHA/ACC/TOS 2013, decisión 0084). Sin saber el
 * sexo, el más alto.
 */
export const MIN_KCAL: Record<Sex | 'none', number> = { female: 1200, male: 1500, none: 1500 };
/** Lo más que pide Rolar en un día. Arriba de esto la cuenta ya no es confiable (criterio nuestro). */
export const MAX_KCAL = 4500;

type Body = Pick<AthleteProfile, 'height_cm' | 'born_year' | 'sex'>;
const restFloor = (kg: number, p: Body, today: string) => Math.max(restingEnergy(kg, p, today), MIN_KCAL[p.sex ?? 'none']);

/** El piso del día: el mínimo o tu reposo, lo que sea más, y encima todo lo que entrenas. El entreno siempre se come. */
export const energyFloor = (kg: number, p: Body, today: string, training: DayTraining[]): number =>
  Math.min(MAX_KCAL, Math.ceil((restFloor(kg, p, today) + sportEnergy(kg, p, training)) / 10) * 10);

/** Lo que gastas en un día sin entreno. */
export const quietDay = (kg: number, p: Body, today: string): number => restingEnergy(kg, p, today) * LIFE;

/** Cuánto se le puede quitar a tu día sin pasar el piso, entrenes o no. */
export const roomToCut = (kg: number, p: Body, today: string): number => Math.max(0, restingEnergy(kg, p, today) * LIFE - restFloor(kg, p, today));

const GOAL_FACTOR: Record<WeightGoal, number> = { keep: 1, lose: 0.8, gain: 1.1 };
const PROTEIN_PER_KG: Record<WeightGoal, number> = { keep: 2, lose: 2.2, gain: 1.8 };

/** Lo más de proteína y de carbohidrato en un día, en gramos: lo demás se completa con grasa. La proteína tampoco pasa de 40 % de la energía. */
const MAX_PROTEIN = 250;
const MAX_CARBS = 600;

/**
 * Lo que toca comer hoy. `kcal` puede venir ya decidido (el plan del pesaje); si no, sale de lo que gastas y tu meta.
 * Nunca por debajo del piso (energyFloor). `lowKg`: tu último pesaje si es menor que la tendencia (lowestNow).
 */
export function dayTargets(args: { kg: number; profile: AthleteProfile; today: string; training: DayTraining[]; goal?: WeightGoal; kcal?: number; lowKg?: number }): Macros {
  const wanted = args.goal ?? args.profile.weight_goal;
  // Un menor está creciendo y quien está bajo de peso no tiene de dónde: comen lo que gastan, aunque su meta diga bajar o el plan traiga
  // menos. Sin saber la edad o la altura, también.
  const hold = loseCheck(args.profile, args.today, args.kg, args.lowKg ?? null) !== 'yes';
  const goal = hold && wanted === 'lose' ? 'keep' : wanted;
  const floor = energyFloor(args.kg, args.profile, args.today, args.training);
  const spend = dayEnergy(args.kg, args.profile, args.today, args.training);
  const kcal = Math.min(MAX_KCAL, Math.max(floor, Math.round(Math.max(hold ? spend : 0, args.kcal ?? spend * GOAL_FACTOR[goal]) / 10) * 10));
  const ref = referenceKg(args.kg, args.profile.height_cm);
  const protein = Math.round(Math.min(MAX_PROTEIN, (kcal * 0.4) / 4, Math.max(ref * PROTEIN_PER_KG[goal], (kcal * 0.15) / 4)));
  const fat = Math.round(Math.max(ref * 0.6, (kcal * 0.25) / 9, (kcal - protein * 4 - MAX_CARBS * 4) / 9));
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { kcal, protein, carbs, fat };
}

/** Lo más que se puede anotar de un grupo en un día: ninguna meta pide más. */
export const MAX_PORTIONS = 30;

/** Las porciones que dan esas metas: verduras, fruta, una de frijoles y un lácteo fijos; cereal, proteína y grasa a la medida. */
export function portionsFor(t: Macros): Required<Portions> {
  const p: Required<Portions> = { verduras: 4, frutas: 2, leguminosas: 1, lacteos: 1, cereales: 0, proteina: 0, grasas: 0, azucares: 0 };
  const sum = (k: 'protein' | 'carbs' | 'fat') => FOOD_GROUPS.reduce((acc, g) => acc + g[k] * p[g.id], 0);
  // Con poca energía, la fruta baja a una.
  if (t.carbs - sum('carbs') < 30) p.frutas = 1;
  // Con mucha energía no todo va en cereal: más fruta, frijoles y leche.
  if (t.carbs - sum('carbs') > 24 * 15) Object.assign(p, { frutas: 5, leguminosas: 3, lacteos: 3 });
  p.cereales = Math.max(2, Math.round((t.carbs - sum('carbs')) / 15));
  p.proteina = Math.max(2, Math.round((t.protein - sum('protein')) / 7));
  p.grasas = Math.max(1, Math.round((t.fat - sum('fat')) / 5));
  // Con poca energía las fijas ya traen casi todo: primero sobra el aceite y luego una de proteína, sin bajar de 9 de cada 10 gramos.
  const over = () => macrosOf(p).kcal > t.kcal * 1.06;
  if (over() && sum('fat') > t.fat) p.grasas = 0;
  while (over() && p.proteina > 2 && sum('protein') - 7 >= t.protein * 0.9) p.proteina--;
  return p;
}

/** 2600 → «2,600»: kcal y gramos en pantalla. */
export const thousands = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** Lo que dan unas porciones. */
export function macrosOf(portions: Portions): Macros {
  const out: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  for (const [id, n] of Object.entries(portions) as [FoodGroup, number][]) {
    const g = GROUP.get(id);
    if (!g || !n) continue;
    out.kcal += g.kcal * n;
    out.protein += g.protein * n;
    out.carbs += g.carbs * n;
    out.fat += g.fat * n;
  }
  return out;
}

/** Lo más de agua que pide Rolar: 4 litros. De más también hace daño, y con sed o calor cada quien toma lo que le pida el cuerpo. */
export const MAX_GLASSES = 16;

/** Vasos de agua de 250 ml al día: 35 ml por kilo (del peso de referencia) y medio litro más por hora de entreno. */
export function waterGlasses(kg: number, training: DayTraining[], heightCm: number | null = null): number {
  const ml = referenceKg(kg, heightCm) * 35 + training.reduce((acc, t) => acc + (t.minutes / 60) * 500, 0);
  return Math.min(MAX_GLASSES, Math.round(ml / 250));
}

/** Días con comida anotada: lo mínimo para que cuente es haber anotado algo de tres grupos. */
export const foodLogged = (f: Partial<FoodEntry> | undefined): boolean => !!f?.portions && Object.values(f.portions).filter((n) => (n ?? 0) > 0).length >= 3;

/** Kcal por kilo de cambio de peso: lo que se usa para pasar de la báscula a la energía. */
export const KCAL_PER_KG = 7700;

/**
 * Lo que de verdad gastas, a partir de lo que comiste y de cómo se movió tu tendencia (lo que hacen las apps que
 * aprenden de ti): si comiste 2,500 al día y tu tendencia no se movió, gastas 2,500. Necesita 14 días con comida
 * anotada en las últimas 3 semanas y la tendencia de esos días; si no, null.
 */
export function learnedEnergy(days: { day: string; food?: Partial<FoodEntry> }[], trend: { day: string; trend: number; kg?: number | null; reset?: true }[], today: string, window = 21): number | null {
  // De pesaje a pesaje: los días sin pesarte la tendencia no se mueve, y parecería que tu peso tampoco.
  const weighed = trend.filter((t) => t.kg !== null && t.day >= addDays(today, -window + 1));
  const from = weighed[0];
  const to = weighed[weighed.length - 1];
  if (!from || !to || from.day === to.day || weighed.slice(1).some((t) => t.reset)) return null;
  const eaten = days.filter((d) => d.day >= from.day && d.day <= to.day && foodLogged(d.food)).map((d) => macrosOf(d.food!.portions!).kcal);
  if (eaten.length < 14) return null;
  const span = daysBetween(from.day, to.day);
  const avg = eaten.reduce((a, b) => a + b, 0) / eaten.length;
  return Math.round((avg - ((to.trend - from.trend) * KCAL_PER_KG) / span) / 10) * 10;
}

/**
 * Qué dice lo que anotaste contra la cuenta de la meta, en una línea y sin otro total que la contradiga (decisión 0084). La meta no se
 * mueve sola: si faltó anotar comida, lo aprendido sale bajo y bajaría la meta de quien ya come poco. `trainingOn` es lo que entrenaste ese día.
 */
export function learnedLine(args: { learned: number; kg: number; profile: Body; today: string; trainingOn: (day: string) => DayTraining[]; window?: number }): string {
  const { learned, kg, profile, today } = args;
  const n = args.window ?? 21;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += dayEnergy(kg, profile, today, args.trainingOn(addDays(today, -i)));
  const counted = Math.min(MAX_KCAL, sum / n);
  const gap = Math.round((learned - counted) / 50) * 50;
  if (Math.abs(learned - counted) <= counted * 0.1) return 'Lo que anotaste estas 3 semanas y tu báscula cuadran con esta cuenta.';
  if (gap < 0) return `Por lo que anotaste estas 3 semanas, gastarías unas ${thousands(-gap)} kcal menos al día que en esta cuenta. Muchas veces es comida que faltó anotar: por eso la meta no baja sola.`;
  return `Por lo que anotaste estas 3 semanas, gastarías unas ${thousands(gap)} kcal más al día que en esta cuenta. Si llegas sin fuerza o bajas sin querer, come un poco más.`;
}

/** Minutos de partida si no se dijeron: una clase de jiu jitsu y una sesión de gym. */
export const BJJ_MINUTES = 90;
export const GYM_MINUTES = 60;

/**
 * Lo que entrenas un día, para la cuenta de la comida: lo que ya anotaste ese día; si no hay nada, lo que te toca
 * (jiu jitsu si es tu día de tapete; gym si es uno de tus días de gym). Un descanso es una lista vacía.
 */
export function trainingFor(args: {
  activities: { type: 'gym' | 'bjj'; at: string; minutes?: number }[];
  day: string;
  /** La fecha local de un instante (para no depender aquí de la zona del teléfono). */
  dateOf: (at: string) => string;
  matDay: boolean;
  gymDays: number[] | null;
  gymMinutes: number | null;
}): DayTraining[] {
  const done = args.activities.filter((a) => args.dateOf(a.at) === args.day);
  if (done.length) return done.map((a) => ({ kind: a.type, minutes: a.minutes ?? (a.type === 'bjj' ? BJJ_MINUTES : GYM_MINUTES) }));
  const out: DayTraining[] = [];
  if (args.matDay) out.push({ kind: 'bjj', minutes: BJJ_MINUTES });
  const weekday = new Date(`${args.day}T12:00:00Z`).getUTCDay();
  if (args.gymDays?.includes(weekday)) out.push({ kind: 'gym', minutes: args.gymMinutes ?? GYM_MINUTES });
  return out;
}

/** Cómo se llama el día para la comida: «Día de jiu jitsu», «Día de gym», «Gym y jiu jitsu» o «Descanso». */
export function foodDayName(training: DayTraining[]): string {
  const bjj = training.some((t) => t.kind === 'bjj');
  const gym = training.some((t) => t.kind === 'gym');
  return bjj && gym ? 'Gym y jiu jitsu' : bjj ? 'Día de jiu jitsu' : gym ? 'Día de gym' : 'Descanso';
}

// ── De un alimento a porciones ────────────────────────────────────────────────────────────────────────────────────
// Como lo hace un nutriólogo con el SMAE: el carbohidrato dice el grupo de la base (cereal, fruta, verdura, lácteo,
// azúcar), la proteína que sobra es proteína y la grasa que sobra es grasa. Medias porciones, nada más fino: es una guía.

const half = (n: number) => Math.round(n * 2) / 2;

/** El grupo que pone el carbohidrato, según la categoría. Null: el carbohidrato de ese alimento no cuenta. */
function carbGroup(f: Food, protein: number, carbs: number): FoodGroup | null {
  switch (f.category) {
    case 'fruit':
      return 'frutas';
    case 'vegetable':
      // Elote, papa y camote se cuentan como cereal en el SMAE: tienen el almidón de uno.
      return f.carbs >= 12 ? 'cereales' : 'verduras';
    case 'sweet':
    case 'drink':
      return 'azucares';
    case 'dairy':
      // El queso casi no tiene carbohidrato: cuenta como proteína, como en el SMAE.
      return carbs >= protein * 0.5 ? 'lacteos' : null;
    case 'fat':
    case 'protein':
      return null;
    default:
      return 'cereales';
  }
}

/** Las porciones del SMAE que da un alimento en `grams` gramos (o ml). */
export function portionsOfFood(f: Food, grams: number): Portions {
  const k = Math.max(0, grams) / 100;
  const m = { kcal: f.kcal * k, protein: f.protein * k, carbs: f.carbs * k, fat: f.fat * k };
  const out: Portions = {};
  const add = (g: FoodGroup, n: number) => {
    const r = half(n);
    if (r > 0) out[g] = (out[g] ?? 0) + r;
  };
  if (f.category === 'fat') {
    add('grasas', m.fat / 5);
    return out;
  }
  // El tofu y la soya texturizada casi no tienen almidón: son proteína, como en el SMAE.
  if (f.category === 'legume' && f.carbs >= f.protein * 0.8) {
    add('leguminosas', m.carbs / 20);
  } else {
    const g = carbGroup(f, m.protein, m.carbs);
    if (g) add(g, m.carbs / (g === 'verduras' ? 4 : g === 'azucares' ? 10 : g === 'lacteos' ? 12 : 15));
  }
  // Lo que el grupo de la base ya trae de proteína y grasa no se cuenta dos veces.
  const counted = macrosOf(out);
  add('proteina', Math.max(0, m.protein - counted.protein) / 7);
  const withProtein = macrosOf(out);
  add('grasas', Math.max(0, m.fat - withProtein.fat) / 5);
  // El alcohol no es carbohidrato ni grasa, pero sí energía: en bebidas, lo que sobra cuenta como azúcar.
  if (f.category === 'drink') {
    const unexplained = m.kcal - (m.protein * 4 + m.carbs * 4 + m.fat * 9);
    if (unexplained > 40) add('azucares', unexplained / 40);
  }
  return out;
}

/** Suma porciones a las de un día. */
export function addPortions(a: Portions, b: Portions): Portions {
  const out: Portions = { ...a };
  for (const [g, n] of Object.entries(b) as [FoodGroup, number][]) if (n) out[g] = Math.min(MAX_PORTIONS, (out[g] ?? 0) + n);
  return out;
}

/** Sin acentos ni mayúsculas, para buscar (las marcas que deja NFD van de U+0300 a U+036F). */
const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Busca alimentos por nombre, sin acentos: primero los que empiezan con lo escrito. */
export function searchFoods(foods: Food[], query: string, limit = 8): Food[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const hits = foods.filter((f) => {
    const n = plain(f.name);
    return words.every((w) => n.includes(w));
  });
  const first = plain(query).trim();
  return hits.sort((a, b) => Number(plain(b.name).startsWith(first)) - Number(plain(a.name).startsWith(first))).slice(0, limit);
}
