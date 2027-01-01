// Tus datos de atleta (decisión 0030): tu altura, tu edad, tu categoría y tu peso de cada día, con su tendencia.
// Con ellos Rolar calcula lo que comes (nutrition.ts) y, si compites, cómo llegar a tu peso (weigh-in.ts).
//
// El peso de un día miente: agua, sal, comida en la panza. Por eso se lee la tendencia, un promedio que se mueve poco a
// poco (cada día cuenta 10 %), como hacen las apps serias de peso. Lo que dice Rolar sale de la tendencia, no del día.
import { addDays, daysBetween } from './dates';
import type { FoodEntry } from './nutrition';

export type Sex = 'male' | 'female';

/** Lo que dices una vez (Tú > Atleta). Se guarda con tu cuenta, como cómo entrenas. */
export interface AthleteProfile {
  /** En centímetros. */
  height_cm: number | null;
  /** El año en que naciste: para la edad basta. */
  born_year: number | null;
  /** Para la cuenta de la energía (la fórmula cambia) y para tus categorías. Null: un punto medio. */
  sex: Sex | null;
  /** Tu categoría (id de DIVISIONS) o 'custom' con tu límite. Null si no compites. */
  division: string | null;
  /** El límite, si tu torneo usa otro: en kilos. */
  custom_limit_kg: number | null;
  /** Las reglas de ese límite propio (con kimono se pesa con él puesto). Null en las categorías de la lista. */
  custom_ruleset?: Ruleset | null;
  /** Lo que quieres con tu peso cuando no hay torneo. */
  weight_goal: WeightGoal;
}

export type WeightGoal = 'keep' | 'lose' | 'gain';
export const WEIGHT_GOALS: WeightGoal[] = ['keep', 'lose', 'gain'];
export const WEIGHT_GOAL_NAME: Record<WeightGoal, string> = { keep: 'Mantener', lose: 'Bajar', gain: 'Subir' };

export const EMPTY_ATHLETE: AthleteProfile = {
  height_cm: null,
  born_year: null,
  sex: null,
  division: null,
  custom_limit_kg: null,
  custom_ruleset: null,
  weight_goal: 'keep',
};

/** Tus medidas de un día. Todo opcional: anotas lo que quieras. Peso en kilos, lo demás en centímetros. */
export interface BodyEntry {
  weight_kg?: number;
  /** 1 si ese peso se salía de lo normal y dijiste que sí es (decisión 0084). */
  weight_sure?: number;
  /** Porcentaje de grasa, si lo sabes (báscula, plicómetro o la cuenta de la Marina, navyBodyFat). */
  fat_pct?: number;
  waist_cm?: number;
  neck_cm?: number;
  hips_cm?: number;
  chest_cm?: number;
  arm_cm?: number;
  thigh_cm?: number;
}

export type Measure = Exclude<keyof BodyEntry, 'weight_kg' | 'weight_sure' | 'fat_pct'>;
export const MEASURES: Measure[] = ['waist_cm', 'chest_cm', 'arm_cm', 'thigh_cm', 'neck_cm', 'hips_cm'];
export const MEASURE_NAME: Record<Measure, string> = {
  waist_cm: 'Cintura',
  chest_cm: 'Pecho',
  arm_cm: 'Brazo',
  thigh_cm: 'Muslo',
  neck_cm: 'Cuello',
  hips_cm: 'Cadera',
};

/** Límites de lo que se puede anotar: fuera de ahí es un error de dedo. */
export const LIMITS = {
  weight_kg: [30, 250],
  fat_pct: [3, 60],
  height_cm: [120, 230],
  measure_cm: [15, 200],
} as const;

export const validWeight = (kg: number) => Number.isFinite(kg) && kg >= LIMITS.weight_kg[0] && kg <= LIMITS.weight_kg[1];

// ── Categorías ────────────────────────────────────────────────────────────────────────────────────────────────────
// IBJJF, adultos (2026): con kimono el límite es con el kimono puesto y el pesaje es justo antes de tu primera lucha,
// así que no hay tiempo de recuperar nada. Sin kimono, el límite es sin él. MMA: los límites de las reglas unificadas,
// con pesaje el día anterior. Cada torneo puede cambiarlos: por eso existe 'custom'.

export type Ruleset = 'gi' | 'nogi' | 'mma';
export interface Division {
  id: string;
  ruleset: Ruleset;
  sex: Sex | null;
  name: string;
  /** En kilos; null es sin límite (la última). */
  limit_kg: number | null;
}

const D = (ruleset: Ruleset, sex: Sex | null, rows: [string, number | null][]): Division[] =>
  rows.map(([name, limit_kg]) => ({ id: `${ruleset}${sex ? `_${sex[0]}` : ''}_${name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, '_')}`, ruleset, sex, name, limit_kg }));

const MEN_GI: [string, number | null][] = [
  ['Gallo', 57.5],
  ['Pluma ligero', 64],
  ['Pluma', 70],
  ['Ligero', 76],
  ['Medio', 82.3],
  ['Medio pesado', 88.3],
  ['Pesado', 94.3],
  ['Superpesado', 100.5],
  ['Pesadísimo', null],
];
const MEN_NOGI: [string, number | null][] = [
  ['Gallo', 55.5],
  ['Pluma ligero', 61.5],
  ['Pluma', 67.5],
  ['Ligero', 73.5],
  ['Medio', 79.5],
  ['Medio pesado', 85.5],
  ['Pesado', 91.5],
  ['Superpesado', 97.5],
  ['Pesadísimo', null],
];
const WOMEN_GI: [string, number | null][] = [
  ['Gallo', 48.5],
  ['Pluma ligero', 53.5],
  ['Pluma', 58.5],
  ['Ligero', 64],
  ['Medio', 69],
  ['Medio pesado', 74],
  ['Pesado', 79.3],
  ['Superpesado', null],
];
const WOMEN_NOGI: [string, number | null][] = [
  ['Gallo', 46.5],
  ['Pluma ligero', 51.5],
  ['Pluma', 56.5],
  ['Ligero', 61.5],
  ['Medio', 66.5],
  ['Medio pesado', 71.5],
  ['Pesado', 76.5],
  ['Superpesado', null],
];
const MMA: [string, number | null][] = [
  ['Paja', 52.2],
  ['Mosca', 56.7],
  ['Gallo', 61.2],
  ['Pluma', 65.8],
  ['Ligero', 70.3],
  ['Wélter', 77.1],
  ['Medio', 83.9],
  ['Semipesado', 93],
  ['Pesado', 120.2],
];

export const DIVISIONS: Division[] = [
  ...D('gi', 'male', MEN_GI),
  ...D('nogi', 'male', MEN_NOGI),
  ...D('gi', 'female', WOMEN_GI),
  ...D('nogi', 'female', WOMEN_NOGI),
  ...D('mma', null, MMA),
];

export const RULESET_NAME: Record<Ruleset, string> = { gi: 'Jiu jitsu con kimono', nogi: 'Jiu jitsu sin kimono', mma: 'MMA' };

/** Lo que pesa un kimono de competencia, más o menos: con kimono, tu cuerpo tiene que dar este margen. */
export const GI_KG = 2;

export const divisionById = (id: string | null | undefined): Division | null => DIVISIONS.find((d) => d.id === id) ?? null;

/** Las categorías que te tocan: las de tu sexo (o todas si no lo dijiste) y las de MMA. */
export function divisionsFor(sex: Sex | null, ruleset: Ruleset): Division[] {
  return DIVISIONS.filter((d) => d.ruleset === ruleset && (d.sex === null || sex === null || d.sex === sex));
}

/** El límite de tu categoría en kilos, o null si no compites o es sin límite. */
export function limitOf(p: Pick<AthleteProfile, 'division' | 'custom_limit_kg'>): number | null {
  if (p.division === 'custom') return p.custom_limit_kg;
  return divisionById(p.division)?.limit_kg ?? null;
}

/** Las reglas con las que compites: las de tu categoría o las de tu límite propio. Null si no compites. */
export function rulesetOf(p: Pick<AthleteProfile, 'division' | 'custom_ruleset'>): Ruleset | null {
  if (p.division === 'custom') return p.custom_ruleset ?? null;
  return divisionById(p.division)?.ruleset ?? null;
}

/** El peso de tu cuerpo que da el límite: con kimono, el límite menos el kimono (también en un límite propio). */
export function bodyLimitOf(p: Pick<AthleteProfile, 'division' | 'custom_limit_kg' | 'custom_ruleset'>): number | null {
  const limit = limitOf(p);
  if (limit === null) return null;
  return rulesetOf(p) === 'gi' ? round1(limit - GI_KG) : limit;
}

/**
 * La categoría de la lista en la que caes hoy con tu tendencia, en tus reglas. Null si no compites, si nunca te has
 * pesado o si tu límite es propio.
 */
export function divisionNow(p: Pick<AthleteProfile, 'division' | 'custom_ruleset' | 'sex'>, trendKg: number | null): Division | null {
  const ruleset = rulesetOf(p);
  if (trendKg === null || ruleset === null || p.division === 'custom') return null;
  return divisionForWeight(trendKg, p.sex, ruleset);
}

/** La categoría en la que caes con un peso (del cuerpo), en las reglas de tu categoría. */
export function divisionForWeight(kg: number, sex: Sex | null, ruleset: Ruleset): Division | null {
  const list = divisionsFor(sex === null && ruleset !== 'mma' ? 'male' : sex, ruleset);
  const extra = ruleset === 'gi' ? GI_KG : 0;
  return list.find((d) => d.limit_kg === null || kg + extra <= d.limit_kg) ?? null;
}

// ── El peso y su tendencia ────────────────────────────────────────────────────────────────────────────────────────

/** Cuánto cuenta cada día nuevo en la tendencia. */
export const TREND_ALPHA = 0.1;

export interface WeighIn {
  day: string;
  kg: number;
  /** Se salía de lo normal y dijiste que sí es. */
  sure?: boolean;
}

export interface TrendPoint {
  day: string;
  /** Lo que marcó la báscula ese día (si te pesaste). */
  kg: number | null;
  trend: number;
  /** Un cambio grande confirmado: la tendencia empezó de nuevo en ese peso. */
  reset?: true;
}

/** Lo que un peso puede moverse sin que se pregunte: 5 % (o 3 kg), y 1 % más por cada semana sin pesarte, hasta 25 %. Criterio nuestro. */
const isJump = (from: WeighIn, to: WeighIn): boolean => {
  const weeks = Math.abs(daysBetween(from.day, to.day)) / 7;
  return Math.abs(to.kg - from.kg) > Math.max(3, from.kg * Math.min(0.25, 0.05 + 0.01 * weeks));
};

/**
 * Los pesajes que cuentan, en orden, y los que se salen de lo normal y nadie confirmó (decisión 0084). Uno raro cuenta si dijiste que
 * sí es, o si el siguiente pesaje dice lo mismo: entonces el cambio es de verdad.
 */
export function splitWeighIns(weighIns: WeighIn[]): { counts: WeighIn[]; odd: WeighIn[] } {
  const list = [...new Map(weighIns.filter((w) => validWeight(w.kg)).map((w) => [w.day, w])).values()].sort((a, b) => (a.day < b.day ? -1 : 1));
  const counts: WeighIn[] = [];
  const odd: WeighIn[] = [];
  list.forEach((w, i) => {
    const last = counts[counts.length - 1];
    const next = list[i + 1];
    if (last && !w.sure && isJump(last, w) && !(next && !isJump(w, next))) odd.push(w);
    else counts.push(w);
  });
  return { counts, odd };
}

/** El pesaje con el que no cuadra `kg` ese día (el de antes; si no hay, el que sigue), para preguntar antes de guardar. Null: guarda sin más. */
export function oddWeight(kg: number, day: string, weighIns: WeighIn[]): WeighIn | null {
  const { counts } = splitWeighIns(weighIns.filter((w) => w.day !== day));
  const near = [...counts].reverse().find((w) => w.day < day) ?? counts.find((w) => w.day > day);
  return near && isJump(near, { day, kg }) ? near : null;
}

/**
 * La tendencia día por día desde tu primer pesaje hasta `today`: cada día que te pesas, la tendencia se acerca 10 % a
 * lo que marcó la báscula; los días sin pesaje se queda igual. Tras un hueco el pesaje nuevo cuenta por todos esos días (con una
 * semana, 52 %): si no, quien se pesa cada semana iba kilos atrás. Un cambio grande que confirmaste, o que repite el siguiente pesaje,
 * es tu peso: la tendencia empieza ahí. Los pesajes fuera de rango y los raros sin confirmar se ignoran.
 */
export function weightTrend(weighIns: WeighIn[], today: string): TrendPoint[] {
  const { counts } = splitWeighIns(weighIns.filter((x) => x.day <= today));
  const byDay = new Map(counts.map((w) => [w.day, w]));
  let last = counts[0];
  if (!last) return [];
  const out: TrendPoint[] = [];
  let trend = last.kg;
  for (let d = last.day; d <= today; d = addDays(d, 1)) {
    const w = byDay.get(d);
    const reset = !!w && isJump(last, w);
    if (w) {
      trend = reset ? w.kg : trend + (1 - (1 - TREND_ALPHA) ** Math.max(1, daysBetween(last.day, d))) * (w.kg - trend);
      last = w;
    }
    out.push({ day: d, kg: w?.kg ?? null, trend: round2(trend), ...(reset ? { reset: true as const } : {}) });
  }
  return out;
}

/** Con el último pesaje de hace más de esto no se pide comer menos: no se sabe si ya bajaste de más (decisión 0084). */
export const FRESH_DAYS = 14;

/** El día de tu último pesaje que cuenta, o null. */
export const lastWeighDay = (points: TrendPoint[]): string | null => [...points].reverse().find((p) => p.kg !== null)?.day ?? null;

/** Hace cuántos días te pesaste. Sin pesajes, infinito. */
export const weighAge = (points: TrendPoint[], today: string): number => {
  const day = lastWeighDay(points);
  return day === null ? Infinity : daysBetween(day, today);
};

/** Lo más bajo entre tu tendencia y tu último pesaje: si vas bajando rápido, la tendencia tarda en verlo. */
export function lowestNow(points: TrendPoint[]): number | null {
  const last = [...points].reverse().find((p) => p.kg !== null)?.kg ?? null;
  const trend = currentTrend(points);
  return trend === null ? null : Math.min(trend, last ?? trend);
}

/** La tendencia de hoy, o null si nunca te pesaste. */
export const currentTrend = (points: TrendPoint[]): number | null => (points.length ? points[points.length - 1]!.trend : null);

/**
 * Cuánto cambia tu tendencia por semana (kg), mirando los últimos `days` días. Null si hay menos de 7 días de datos o
 * menos de 4 pesajes en ese tramo: con menos no se puede decir.
 */
export function weeklyRate(points: TrendPoint[], days = 14): number | null {
  if (points.length < 8) return null;
  const span = Math.min(days, points.length - 1);
  const recent = points.slice(-(span + 1));
  if (recent.filter((p) => p.kg !== null).length < 4) return null;
  // Un cambio grande de golpe no es un ritmo.
  if (recent.slice(1).some((p) => p.reset)) return null;
  const first = recent[0]!;
  const last = recent[recent.length - 1]!;
  return round2(((last.trend - first.trend) / daysBetween(first.day, last.day)) * 7);
}

// ── Lo demás ──────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * La edad mínima para usar Rolar: 18 (decisión 0097). Se cambia solo aquí; la regla `misma-edad` de Leyes falla hasta que la
 * política, los términos y la ficha de Play digan lo mismo. Bajo 18 vuelve solo el permiso de quien cuida a un menor.
 */
export const MIN_AGE = 18;
/** El año más reciente que se acepta: con solo el año, el único que asegura la edad mínima cumplida. */
export const lastBornYear = (today: string, minAge = MIN_AGE) => Number(today.slice(0, 4)) - minAge - 1;
/** Hasta esta edad Rolar no pide comer menos, ni para una categoría (decisión 0075). */
export const ADULT_AGE = 18;
/**
 * Si se le puede pedir que coma menos: solo a quien se sabe que es mayor de edad. Solo se guarda el año, así que en el que
 * cumple 18 cuenta todavía como menor; y sin año no se sabe, así que tampoco.
 */
export const mayLose = (bornYear: number | null, today: string): 'yes' | 'minor' | 'unknown' => {
  const age = ageOf(bornYear, today);
  return age === null ? 'unknown' : age <= ADULT_AGE ? 'minor' : 'yes';
};

/** Abajo de este índice de masa corporal, un adulto tiene bajo peso (OMS). Rolar no ayuda a bajar ahí ni hacia ahí (decisión 0084). */
export const LOW_BMI = 18.5;
export const bmiOf = (kg: number, heightCm: number): number => kg / (heightCm / 100) ** 2;

/** Con «Bajar» se para antes de llegar al bajo peso: así, entre un pesaje y otro, nadie cruza (criterio nuestro). */
export const STOP_BMI = 19;

/** Si se le puede ayudar a bajar, o por qué no: es menor, falta su año, falta su altura, o ese peso es bajo para su altura. */
export type LoseCheck = 'yes' | 'minor' | 'unknown' | 'height' | 'low';

/** Con `kg` cada peso que importa: el de hoy y, si hay, el de la meta. Basta que uno sea bajo. Sin peso solo se ve la edad y la altura. */
export function loseCheck(p: Pick<AthleteProfile, 'born_year' | 'height_cm'>, today: string, ...kg: (number | null)[]): LoseCheck {
  const age = mayLose(p.born_year, today);
  if (age !== 'yes') return age;
  if (!p.height_cm) return 'height';
  return kg.some((k) => k !== null && bmiOf(k, p.height_cm!) < LOW_BMI) ? 'low' : 'yes';
}

/** Lo mismo, pero con tus pesajes: también hace falta que el último sea reciente y que no estés por llegar al bajo peso. */
export function cutCheck(p: Pick<AthleteProfile, 'born_year' | 'height_cm'>, today: string, trend: TrendPoint[]): LoseCheck | 'stale' | 'near' {
  const now = lowestNow(trend);
  const check = loseCheck(p, today, now, currentTrend(trend));
  if (check !== 'yes' || now === null) return check;
  if (weighAge(trend, today) > FRESH_DAYS) return 'stale';
  return bmiOf(now, p.height_cm!) < STOP_BMI ? 'near' : 'yes';
}

/**
 * Cambiar tu año de menor a mayor de edad quita lo que cuida a un menor: se pregunta antes (decisión 0084). El permiso de tu mamá, papá
 * o tutor vive aparte y cambiar el año no lo toca.
 */
export const asksBornYear = (before: number | null, after: number, today: string): boolean => mayLose(before, today) === 'minor' && mayLose(after, today) === 'yes';

/**
 * Lo que contestaste a «¿En qué año naciste?» (decisión 0076): `young` aún no puede usar Rolar, `minor` necesita el permiso de su mamá,
 * papá o tutor, y `empty` no es un año.
 */
export function readBornYear(answer: string | number | null, today: string, minAge = MIN_AGE): 'empty' | 'young' | 'minor' | 'adult' {
  const text = String(answer ?? '').trim();
  const year = Number(text);
  const now = Number(today.slice(0, 4));
  if (!/^\d{4}$/.test(text) || year > now || year < now - 100) return 'empty';
  if (year > lastBornYear(today, minAge)) return 'young';
  return mayLose(year, today) === 'yes' ? 'adult' : 'minor';
}

export const ageOf = (bornYear: number | null, today: string): number | null => (bornYear ? Number(today.slice(0, 4)) - bornYear : null);

/**
 * Grasa corporal con la cuenta de la Marina de EUA (cuello, cintura, altura; en mujeres también cadera). Es una
 * estimación de ±3 a 4 puntos: sirve para ver si sube o baja, no como verdad. Null si falta una medida.
 */
export function navyBodyFat(sex: Sex | null, m: { height_cm?: number | null; neck_cm?: number; waist_cm?: number; hips_cm?: number }): number | null {
  const { height_cm: h, neck_cm: n, waist_cm: w, hips_cm: hip } = m;
  if (!sex || !h || !n || !w) return null;
  let pct: number;
  if (sex === 'male') {
    if (w <= n) return null;
    pct = 495 / (1.0324 - 0.19077 * Math.log10(w - n) + 0.15456 * Math.log10(h)) - 450;
  } else {
    if (!hip || w + hip <= n) return null;
    pct = 495 / (1.29579 - 0.35004 * Math.log10(w + hip - n) + 0.221 * Math.log10(h)) - 450;
  }
  return pct >= LIMITS.fat_pct[0] && pct <= LIMITS.fat_pct[1] ? round1(pct) : null;
}

/** Tu última medida de cada cosa, con su día: para «Medidas» y para la cuenta de grasa. */
export function latestMeasures(days: { day: string; body?: BodyEntry }[]): Partial<Record<keyof BodyEntry, { day: string; value: number }>> {
  const out: Partial<Record<keyof BodyEntry, { day: string; value: number }>> = {};
  for (const d of [...days].sort((a, b) => (a.day < b.day ? -1 : 1))) {
    for (const [k, v] of Object.entries(d.body ?? {}) as [keyof BodyEntry, number | undefined][]) {
      if (typeof v === 'number' && Number.isFinite(v)) out[k] = { day: d.day, value: v };
    }
  }
  return out;
}

/**
 * Tu fuerza contra tu peso: el 1RM estimado entre tu tendencia, con un decimal (1.5 es «vez y media tu peso»). En el
 * tapete eso es lo que cuenta: mover tu cuerpo y el de alguien de tu categoría. Null si falta uno de los dos.
 */
export function relativeStrength(oneRmKg: number | null, bodyKg: number | null): number | null {
  if (!oneRmKg || !bodyKg || oneRmKg <= 0 || !validWeight(bodyKg)) return null;
  return round1(oneRmKg / bodyKg);
}

export const round1 = (n: number) => Math.round(n * 10) / 10;
export const round2 = (n: number) => Math.round(n * 100) / 100;

/** Kilos a la unidad que usas, con un decimal. */
export const kgIn = (kg: number, unit: 'kg' | 'lb') => (unit === 'kg' ? round1(kg) : round1(kg * 2.20462));
/** De la unidad que usas a kilos. */
export const toKg = (n: number, unit: 'kg' | 'lb') => (unit === 'kg' ? n : n / 2.20462);

// ── Tus días guardados ────────────────────────────────────────────────────────────────────────────────────────────

/** Un día de atleta como se guarda (athlete_days): lo medido, lo comido y cuándo cambió. */
export interface AthleteDay {
  day: string;
  body: BodyEntry;
  food: Partial<FoodEntry>;
  updated_at: string;
}

/**
 * Junta lo del teléfono con lo de la nube, día por día: gana lo más nuevo, salvo los días que aún esperan en el buzón
 * (esos son del teléfono, aunque la nube parezca más nueva).
 */
export function mergeAthleteDays(
  phone: AthleteDay[],
  cloud: AthleteDay[],
  waiting: Set<string>,
  /** Desde qué día se leyó la nube: lo de antes no vino, pero no se perdió; no se vuelve a subir. */
  since = '',
): { days: AthleteDay[]; push: AthleteDay[] } {
  const byDay = new Map(phone.map((d) => [d.day, d]));
  const push: AthleteDay[] = [];
  const cloudDays = new Set<string>();
  for (const c of cloud) {
    cloudDays.add(c.day);
    const p = byDay.get(c.day);
    if (!p || (!waiting.has(c.day) && c.updated_at > p.updated_at)) byDay.set(c.day, c);
    else if (p.updated_at > c.updated_at && !waiting.has(c.day)) push.push(p);
  }
  // Lo que solo está en el teléfono y no espera en el buzón se perdió en el camino: se sube otra vez.
  for (const p of phone) if (p.day >= since && !cloudDays.has(p.day) && !waiting.has(p.day)) push.push(p);
  return { days: [...byDay.values()].sort((a, b) => (a.day < b.day ? -1 : 1)), push };
}

/** Los pesajes de tus días, para la tendencia. */
export const weighInsOf = (days: Pick<AthleteDay, 'day' | 'body'>[]): WeighIn[] =>
  days.filter((d) => typeof d.body.weight_kg === 'number').map((d) => ({ day: d.day, kg: d.body.weight_kg!, ...(d.body.weight_sure ? { sure: true } : {}) }));
