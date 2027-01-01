// Llegar a tu peso para el torneo (decisión 0030): el campamento de camp.ts, ahora también con la báscula y la comida.
//
// Reglas de seguridad, que no se negocian:
// - Bajar a lo más 1 % de tu peso por semana: más rápido se pierde músculo y fuerza justo cuando más importan.
// - Nada de cortes de agua. En jiu jitsu te pesan con el kimono justo antes de tu primera lucha: lo que quites de agua
//   lo peleas deshidratado. En MMA el pesaje es un día antes, pero un corte de agua se hace con un profesional, no con una app.
// - A un menor de edad no se le arma plan para bajar, le falte lo que le falte: compite donde da el peso hoy. Si no se sabe la edad, primero se pregunta (decisión 0075).
// - A quien ya está bajo de peso, o su categoría lo dejaría ahí (IMC menor de 18.5), tampoco: compite con su peso de hoy. Sin altura no
//   se sabe, así que primero se pregunta (decisión 0084).
// - Lo que se quita de comida nunca pasa el piso (nutrition.ts); si con eso no alcanza, no se promete.
// - Con el último pesaje de hace más de dos semanas no se quita comida: primero, a la báscula.
// - Si no llegas sin riesgo, Rolar te dice la categoría de arriba en vez de apretarte más.
import { bodyLimitOf, currentTrend, cutCheck, divisionById, divisionsFor, FRESH_DAYS, kgIn, loseCheck, LOW_BMI, lowestNow, round1, weeklyRate, weighAge, type AthleteProfile, type Division, type LoseCheck, type TrendPoint } from './athlete';
import { daysBetween, longDate } from './dates';
import { dayEnergy, dayTargets, energyFloor, KCAL_PER_KG, MAX_KCAL, quietDay, roomToCut, type DayTraining, type Macros } from './nutrition';

/** Lo más rápido que se baja por semana, como parte de tu peso. */
export const MAX_WEEKLY_LOSS = 0.01;
/** Hasta aquí es cómodo; entre esto y el máximo, se puede sin aflojar. */
export const EASY_WEEKLY_LOSS = 0.005;
/** Lo más que se le quita a tu energía del día para bajar. */
export const MAX_DEFICIT = 0.25;
/** La última semana ya no se baja: se llega. */
export const HOLD_DAYS = 7;

export type WeighInStatus = 'made' | 'easy' | 'tight' | 'unsafe' | 'late' | 'minor' | 'age' | 'height' | 'low' | 'stale';
/** Aquí no hay plan para bajar: se come para mantener. */
const HELD: WeighInStatus[] = ['minor', 'age', 'height', 'low', 'stale'];
/** Lo que se acepta no alcanzar de lo prometido: lo que se mueve la báscula de un día a otro (criterio nuestro). */
const MISS_KG = 0.5;
/** Con un peso de hace más de esto, la cuenta ya no es la de hoy, quieras bajar o no. */
const OLD_DAYS = 45;

/** ¿Este plan está pidiendo comer menos? */
export const isCutting = (camp: WeighInPlan | null): boolean => !!camp && camp.status !== 'made' && !HELD.includes(camp.status);

export interface WeighInPlan {
  status: WeighInStatus;
  /** El peso de tu cuerpo que da tu categoría (con kimono, ya sin el kimono). */
  target: number;
  trend: number;
  /** Lo que falta bajar (kg); 0 si ya das el peso. */
  toLose: number;
  daysLeft: number;
  /** Lo que hay que bajar por semana para llegar una semana antes. */
  weeklyNeeded: number;
  /** Lo que estás bajando por semana (negativo es bajar), o null si aún no se sabe. */
  weeklyNow: number | null;
  /** Dónde llegas al ritmo de ahora, o null si aún no se sabe. */
  projected: number | null;
  /** Cuánto quitarle a tu energía del día (kcal), o 0. */
  deficit: number;
  /** Tu peso de hoy ya es bajo para tu altura. */
  low: boolean;
  /** Si no llegas sin riesgo, eres menor o ese peso es bajo para ti: la categoría de arriba. */
  above: Division | null;
}

/**
 * El plan para llegar a tu categoría el día del torneo. Null si no hay torneo por delante, no compites, tu categoría
 * es sin límite o nunca te has pesado.
 */
export function weighInPlan(args: { profile: AthleteProfile; trend: TrendPoint[]; tournamentOn: string | null; today: string; energy: number }): WeighInPlan | null {
  const { profile, tournamentOn, today } = args;
  const target = bodyLimitOf(profile);
  const trend = currentTrend(args.trend);
  if (!tournamentOn || target === null || trend === null) return null;
  const daysLeft = daysBetween(today, tournamentOn);
  if (daysLeft < 0) return null;
  const toLose = Math.max(0, round1(trend - target));
  const weeklyNow = weeklyRate(args.trend);
  const projected = weeklyNow === null ? null : round1(trend + (weeklyNow * daysLeft) / 7);
  const weeksToLose = Math.max(0, daysLeft - HOLD_DAYS) / 7;
  // Sin redondear: «1 kg en 23 semanas» redondeado daba 0, y no se quitaba nada.
  const need = toLose === 0 ? 0 : weeksToLose > 0 ? toLose / weeksToLose : toLose;
  const weeklyNeeded = round1(need);
  const nowKg = lowestNow(args.trend);
  const low = loseCheck(profile, today, nowKg) === 'low';
  const may = loseCheck(profile, today, nowKg, target);
  // Lo que de verdad se puede bajar por semana: 1 % de tu peso, o menos si la comida ya no da para más: el piso, o lo más que se quita en un día.
  const weekFromFood = (Math.min(roomToCut(trend, profile, today), quietDay(trend, profile, today) * MAX_DEFICIT) * 7) / KCAL_PER_KG;
  const weekMax = Math.min(trend * MAX_WEEKLY_LOSS, weekFromFood);
  let status: WeighInStatus;
  if (weighAge(args.trend, today) > FRESH_DAYS && (toLose === 0 || may === 'yes')) status = 'stale';
  else if (toLose === 0) status = 'made';
  // A días del torneo ya no se baja, con altura o sin ella.
  else if (may === 'height' && weeksToLose === 0) status = 'late';
  else if (may !== 'yes') status = may === 'unknown' ? 'age' : may;
  else if (weeksToLose === 0) status = 'late';
  else if ((need - weekFromFood) * weeksToLose > MISS_KG) status = 'unsafe';
  else if (need <= trend * EASY_WEEKLY_LOSS) status = 'easy';
  else if (need <= trend * MAX_WEEKLY_LOSS) status = 'tight';
  else status = 'unsafe';
  const deficit = status === 'easy' || status === 'tight' ? Math.round(Math.min((need * KCAL_PER_KG) / 7, args.energy * MAX_DEFICIT) / 10) * 10 : 0;
  // Adonde sí llega: un menor, quien está bajo de peso o quien ya no tiene tiempo, con el peso de hoy; los demás, con lo que sí se baja sin riesgo.
  const healthy = profile.height_cm ? LOW_BMI * (profile.height_cm / 100) ** 2 : 0;
  const reach = status === 'unsafe' ? Math.max(trend - weekMax * weeksToLose, healthy) : trend;
  const above = ['unsafe', 'late', 'minor', 'low'].includes(status) ? divisionAbove(profile, reach) : null;
  return { status, low, target, trend, toLose, daysLeft, weeklyNeeded, weeklyNow, projected, deficit, above };
}

/**
 * La primera categoría arriba de la tuya (en las mismas reglas) en la que cabe un cuerpo de `kg`; sin peso, la siguiente. Null si ya
 * es la última o es un límite propio. Antes daba siempre la siguiente, y a quien le sobraban muchos kilos le seguía pidiendo bajar.
 */
export function divisionAbove(p: Pick<AthleteProfile, 'division' | 'sex'>, kg = 0): Division | null {
  const d = divisionById(p.division);
  if (!d) return null;
  const list = divisionsFor(d.sex ?? p.sex, d.ruleset);
  const i = list.findIndex((x) => x.id === d.id);
  return list.slice(i + 1).find((x) => (bodyLimitOf({ division: x.id, custom_limit_kg: null, custom_ruleset: null }) ?? Infinity) >= round1(kg)) ?? null;
}

const fmt = (kg: number, unit: 'kg' | 'lb') => `${kgIn(kg, unit)} ${unit}`;

/**
 * Lo que dice el campamento de tu peso, en dos o tres líneas, como lo diría tu coach. La primera es la que importa.
 */
export function weighInLines(plan: WeighInPlan, args: { unit: 'kg' | 'lb'; tournamentOn: string; today: string; ruleset: 'gi' | 'nogi' | 'mma' | null }): string[] {
  const { unit } = args;
  const out: string[] = [];
  const each = kgIn(plan.weeklyNeeded, unit) ? `${fmt(plan.weeklyNeeded, unit)} por semana` : 'muy poco cada semana';
  const when = longDate(args.tournamentOn, args.today);
  switch (plan.status) {
    case 'made':
      out.push(`Ya das el peso: ${fmt(plan.trend, unit)} para ${fmt(plan.target, unit)}. Come para entrenar, no para bajar.`);
      if (plan.low) out.push('Tu peso está bajo para tu altura. Vale la pena verlo con un médico o un nutriólogo.');
      break;
    case 'easy':
      out.push(`Te faltan ${fmt(plan.toLose, unit)} para el ${when}: ${each}. Va tranquilo.`);
      break;
    case 'tight':
      out.push(`Te faltan ${fmt(plan.toLose, unit)} para el ${when}: ${each}. Se puede, sin aflojar.`);
      break;
    case 'unsafe':
      out.push(`Te faltan ${fmt(plan.toLose, unit)} y no da tiempo de bajarlos sin perder fuerza.`);
      if (plan.above) out.push(`Piensa en ${plan.above.name.toLowerCase()}: llegas fuerte y sin cortar.`);
      break;
    case 'minor':
      out.push(`Estás creciendo: no bajes de peso para competir${plan.above ? `. Ve en ${plan.above.name.toLowerCase()}` : ''}.`);
      out.push('Si tu profe te pide bajar, háblalo antes en tu casa y con un médico.');
      break;
    case 'age':
      out.push('Para armarte un plan de peso falta el año en que naciste. Mientras, tu comida va para mantener.');
      break;
    case 'stale':
      out.push('Hace más de dos semanas que no te pesas. Pésate y vemos cómo vas para tu torneo. Mientras, tu comida va para mantener.');
      if (plan.low) out.push('Tu último peso estaba bajo para tu altura. Vale la pena verlo con un médico o un nutriólogo.');
      break;
    case 'height':
      out.push('Para armarte un plan de peso falta tu altura. Mientras, tu comida va para mantener.');
      break;
    case 'low': {
      const go = plan.above ? ` Ve en ${plan.above.name.toLowerCase()}, con lo que pesas hoy.` : ' Compite con lo que pesas hoy.';
      out.push(`${plan.low ? 'Tu peso ya está bajo para tu altura: no te conviene bajar.' : 'Esa categoría te dejaría con un peso bajo para tu altura.'}${go}`);
      out.push('Si te piden bajar, háblalo antes con un médico o un nutriólogo.');
      break;
    }
    case 'late':
      out.push(`Faltan ${plan.daysLeft} días y te sobran ${fmt(plan.toLose, unit)}. A estas alturas no se baja: se llega.`);
      if (plan.above) out.push(`Si se puede, cámbiate a ${plan.above.name.toLowerCase()}.`);
      break;
  }
  if (plan.weeklyNow !== null && !['unsafe', 'late', ...HELD].includes(plan.status)) {
    const pace = plan.weeklyNow;
    if (plan.status === 'made') {
      if (pace < -0.2) out.push(`Vas bajando ${fmt(-pace, unit)} por semana: ya no hace falta, sube un poco la comida.`);
    } else if (-pace >= plan.weeklyNeeded * 0.8) out.push(`Vas bajando ${fmt(-pace, unit)} por semana: así llegas.`);
    else if (plan.projected !== null) out.push(`Al ritmo de ahora llegas con ${fmt(plan.projected, unit)}: sigue lo que toca en Comida, sin comer menos que eso.`);
  }
  if (plan.daysLeft <= HOLD_DAYS && args.ruleset === 'gi') out.push('Te pesan con el kimono antes de tu primera lucha: no recortes agua.');
  return out.slice(0, 3);
}

/** Lo que toca comer un día y por qué: con torneo y categoría manda el plan del pesaje (`camp`); si no, tu meta. */
export interface FoodPlan {
  targets: Macros;
  camp: WeighInPlan | null;
  /** Lo que hay que saber de esa meta, si algo la cambió: no se baja y por qué, el piso o el tope. */
  notes: string[];
}

/** Por qué «Bajar» no baja, según a quién (decisiones 0075 y 0084). Lo dicen Atleta y Comida. */
export const HOLD_WHY: Record<Exclude<LoseCheck, 'yes'> | 'stale' | 'near', string> = {
  minor: 'Estás creciendo: aunque digas bajar, tu comida va para mantener. Es un aproximado.',
  unknown: 'Para bajar hace falta el año en que naciste. Mientras, tu comida va para mantener.',
  height: 'Para bajar hace falta tu altura: con ella se ve si te conviene. Mientras, tu comida va para mantener.',
  low: 'Tu peso está bajo para tu altura, así que tu comida va para mantener. Si quieres cambiarlo, háblalo con un médico o un nutriólogo.',
  near: 'Ya estás cerca de lo menos que conviene pesar con tu altura, así que tu comida va para mantener.',
  stale: 'Hace más de dos semanas que no te pesas. Para bajar hace falta un peso reciente: mientras, tu comida va para mantener.',
};

/**
 * Lo que toca comer un día, lo mismo en Hoy que en Comida. Null si nunca te has pesado: sin peso no hay cuenta.
 * En campamento: si aún falta bajar, la energía del día menos el déficit del plan (con la proteína de bajar); si ya das
 * el peso, mantener.
 */
export function foodPlan(args: { profile: AthleteProfile; trend: TrendPoint[]; today: string; training: DayTraining[]; tournamentOn: string | null }): FoodPlan | null {
  const kg = currentTrend(args.trend);
  if (kg === null) return null;
  const { profile, today, training } = args;
  const energy = dayEnergy(kg, profile, today, training);
  const lowKg = lowestNow(args.trend) ?? kg;
  const camp = args.tournamentOn ? weighInPlan({ profile, trend: args.trend, tournamentOn: args.tournamentOn, today, energy }) : null;
  const cutting = isCutting(camp);
  const check = cutCheck(profile, today, args.trend);
  const wished = cutting ? 'lose' : camp ? 'keep' : profile.weight_goal;
  // Sin torneo, «Bajar» pide un peso reciente y que no estés por llegar al bajo peso. Con torneo, eso ya lo vio el plan.
  const goal = wished === 'lose' && !cutting && check !== 'yes' ? 'keep' : wished;
  const targets = dayTargets({ kg, lowKg, profile, today, training, goal, ...(cutting ? { kcal: energy - camp!.deficit } : {}) });

  const notes: string[] = [];
  if (camp && HELD.includes(camp.status)) notes.push(weighInLines(camp, { unit: 'kg', tournamentOn: args.tournamentOn!, today, ruleset: null })[0]!);
  else if (wished === 'lose' && !cutting && check !== 'yes') notes.push(HOLD_WHY[check]);
  else if (weighAge(args.trend, today) > OLD_DAYS) notes.push('Tu último peso ya tiene tiempo. Anota el de hoy en Atleta para que esta cuenta sea la tuya.');
  // El piso se comió casi todo lo que se iba a quitar: se dice, en vez de dejar esperando un cambio que no llega.
  const wanted = cutting ? camp!.deficit > 0 : goal === 'lose';
  if (wanted && targets.kcal === energyFloor(kg, profile, today, training) && energy - targets.kcal < energy * 0.1)
    notes.push('Casi no hay de dónde quitar: esto es lo menos que te conviene comer. Tu peso bajaría muy despacio, y está bien.');
  if (targets.kcal === MAX_KCAL) notes.push('Hasta aquí llega la cuenta. Si necesitas comer más, que un nutriólogo te la ajuste.');
  return { targets, camp, notes };
}
