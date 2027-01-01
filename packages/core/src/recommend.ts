// Qué entrenar hoy. Las reglas deciden (docs/decisions/0010): cuánto queda de fatiga en cada zona, cuándo es el
// próximo jiu jitsu, cómo llegas y qué te duele. Devuelve las opciones en orden: la primera es la recomendación y las
// demás son «Otra opción». Cada una dice por qué, en dos frases como máximo.
import { BJJ_KIND_NAME, dateOf, newestFirst, streakDays, type Activity, type BjjKind } from './activity';
import { campFor, campLine, campRules } from './camp';
import { FOCI, FOCUS, isWhole, JOINT, sessionFocus, sessionTitle, WHOLE_TITLE, type Focus } from './body';
import { addDays, capitalize, dayName, daysBetween, futureDay, mondayIndex, relativeDay, weekday, weekStart } from './dates';
import { fatigueAt, LOADED, RECOVERING, type ZoneLoad } from './fatigue';
import { avoidedJoints, hardInARow, loadSpike, type Pain } from './health';
import { alarmDay, type DayAlarm } from './alarm';
import { joinParts, PART_NAME, partOfMuscle, tiredParts, type Part } from './panel';
import { remainingShare } from './routine';
import { sickLines, sickPhase, type Sick } from './sick';
import { deloadDue, easyWeekDue } from './week';

export type Energy = 'low' | 'normal' | 'high';

export interface NextBjj {
  /** YYYY-MM-DD. */
  date: string;
  kind: BjjKind;
}

export interface DayContext {
  /** Milisegundos epoch: la fatiga se calcula a esta hora. */
  now: number;
  /** La fecha local de `now`, YYYY-MM-DD. */
  today: string;
  activities: Activity[];
  /** El próximo jiu jitsu, hoy o después. */
  nextBjj: NextBjj | null;
  /** El que ya pasó y no se anotó: Hoy pregunta «¿Fuiste ayer?» (`bjjToAsk`). No cambia lo que toca. */
  askBjj?: NextBjj | null;
  energy: Energy | null;
  pains: Pain[];
  /**
   * Tus días de gym en la semana (0 = domingo), de la bienvenida o de Tú. Con ellos, un día que no es de gym va a
   * descanso, y si ya hiciste los de la semana, también. Sin ellos, cada día se decide solo por cómo vienes.
   */
  gymDays?: number[] | null;
  /** Tus días fijos de jiu jitsu (0 = domingo). Deciden si el gym va de cuerpo completo. */
  matDays?: number[] | null;
  /** Tu próximo torneo (YYYY-MM-DD), de Tú > Tu plan: campamento, puesta a punto y recuperación (camp.ts). */
  tournamentOn?: string | null;
  /** Si te enfermaste (sick.ts): mientras dure, nada más descanso; al volver, suave. */
  sick?: Sick | null;
  /** Desde cuándo tienes cuenta (YYYY-MM-DD): los días de gym de antes no quedan pendientes. */
  startedOn?: string | null;
  /** Una señal de alarma que contaste (alarm.ts): ese día no se propone entreno. */
  alarm?: DayAlarm | null;
}

/**
 * Cómo va tu semana de gym contra tus días: los que ya hiciste (días distintos, de lunes a hoy), los que tocaban
 * antes de hoy y si hoy es de gym. Con cuenta nueva solo cuentan los días desde que llegaste (`startedOn`): a quien se registra en
 * domingo no le quedó nada pendiente (decisión 0085).
 */
export function gymWeek(activities: Activity[], today: string, gymDays: number[], startedOn?: string | null) {
  const from = weekStart(today);
  const done = new Set(activities.filter((a) => a.type === 'gym' && dateOf(a) >= from && dateOf(a) <= today).map(dateOf)).size;
  const todayIndex = mondayIndex(weekday(today));
  const due = gymDays.filter((d) => mondayIndex(d) < todayIndex && (!startedOn || addDays(from, mondayIndex(d)) >= startedOn)).length;
  return { done, planned: gymDays.length, due, isGymDay: gymDays.includes(weekday(today)) };
}

/** La semana ligera de quien rueda mucho (`easyWeekDue`), si no toca ya una descarga ni manda el torneo. */
const isEasyWeek = (activities: Activity[], today: string, tournamentOn: string | null | undefined, deload: ReturnType<typeof deloadDue>): boolean =>
  deload === null && !campRules(today, tournamentOn) && easyWeekDue(activities, today);

/** Cuántos días de gym bastan. En la semana ligera sobra uno: sus sesiones ya son cortas, y quitarles más series no descansaría a nadie. */
const enoughDays = (planned: number, easyWeek: boolean): number => (easyWeek && planned >= 3 ? planned - 1 : planned);

/** Si con lo anotado ya cumpliste tus días de gym de la semana de `day`: Hoy manda a descansar y el aviso de gym se salta (decisión 0089). */
export const gymWeekDone = (activities: Activity[], day: string, gymDays: number[], tournamentOn?: string | null): boolean =>
  gymWeek(activities, day, gymDays).done >= enoughDays(gymDays.length, isEasyWeek(activities, day, tournamentOn, deloadDue(activities, day)));

/**
 * Si cada día de gym lleva todo el cuerpo: `gym` días fijos de gym (0 es que no marcaste) y `mat` de jiu jitsu por semana
 * (decisiones 0063, 0071 y 0072).
 */
export const goesWhole = (gym: number, mat: number): boolean => mat >= 2 || gym === 1 || gym === 2;

export type OptionKind = 'train' | 'light' | 'rest';

/** Cómo va el día, en una palabra. */
export type Effort = 'strong' | 'normal' | 'light';

export interface DayOption {
  kind: OptionKind;
  /** Null en descanso. */
  focus: Focus | null;
  title: string;
  /** Cuerpo completo: `focus` es por dónde empieza (decisión 0063). */
  whole?: true;
  /** Una rutina tuya que es de cuerpo completo: no cambia cómo se arma la hoja (es tuya), solo cómo se ve tu Atleta (look.ts). */
  ownWhole?: true;
  /** Por qué, en frases cortas. Hasta dos. */
  reasons: string[];
  /**
   * Suave solo por el jiu jitsu de ayer o el que viene: menos series y sin fallo, pero sí puede tocar subir el peso (decisión 0035).
   * Cansado, en descarga, con un pico de carga, recién entrenada esa zona o cerca de un torneo, no.
   */
  grow?: true;
  /**
   * Suave: se quita un tercio de las series, no la mitad (decisión 0037). Fuerte: van todas, pero ninguna al fallo, porque
   * después hay clase (decisión 0073).
   */
  trim?: 'third';
  /**
   * Suave solo por una clase o solo por el campamento: cabe un ejercicio de cuello, tronco, cadera o agarre (matwork.ts). En el
   * campamento salían semanas sin nada de eso, justo antes de competir (decisión 0077). En la puesta a punto, no.
   */
  matwork?: true;
  /**
   * Lo que «Tu cuerpo» marca con descanso en este momento: en la hoja va una vez, con pocas series. Se calcula una vez, aquí, para que
   * Hoy, la hoja y «Tu cuerpo» no se contradigan (decisión 0086).
   */
  care?: Part[];
  /** Si es una rutina de tu plan (`withPlan`), su id: se empieza esa. */
  template?: string;
  /** Hoy ni gym ni tapete: una señal de alarma o dolor en demasiadas zonas. Va sola, sin otra opción. */
  stop?: true;
  /** Cuántos ejercicios caben, si dijiste cuánto tiempo tienes hoy (`withTime`). */
  size?: number;
}

/**
 * Fuerte, normal o suave (decisión 0086). Normal: un tercio menos de series solo por el tapete, y puede tocar subir. Antes eso también
 * se llamaba suave, y a quien rueda dos veces le salía suave casi siempre. Lo guardado no cambia: sigue siendo `train` o `light`.
 */
export const effortOf = (o: Pick<DayOption, 'kind' | 'grow' | 'trim'>): Effort => (o.kind === 'train' ? 'strong' : o.grow && o.trim ? 'normal' : 'light');

/** Arriba de lo que toca: «Hoy toca, fuerte», «Hoy toca», «Hoy toca, suave». */
export const dayLabel = (o: DayOption): string => (o.kind === 'rest' ? 'Hoy' : { strong: 'Hoy toca, fuerte', normal: 'Hoy toca', light: 'Hoy toca, suave' }[effortOf(o)]);

/** Desde cuántas zonas con dolor (o con dolor fuerte) ya no se busca qué entrenar. Cuatro son comunes en quien rueda. Es criterio nuestro. */
const TOO_MANY_PAINS = 5;
const TOO_MANY_STRONG = 3;

/** Descanso porque no queda qué entrenar sin cargar lo que duele, y cuándo ver a alguien. */
export function painRest(pains: Pain[]): DayOption {
  const hurt = avoidedJoints(pains).size;
  return {
    kind: 'rest',
    focus: null,
    title: 'Descanso',
    stop: true,
    reasons: [
      hurt > 1 ? `Te duelen ${hurt} zonas: hoy, ni gym ni tapete.` : 'Con lo que te duele no queda qué entrenar hoy.',
      'Si no mejora en dos días, tienes fiebre o la orina sale oscura, que te vea un médico.',
    ],
  };
}

/** Cómo termina la frase de lo cargado: en la hoja de Rolar y en una rutina tuya. */
export const CARE_END = ': de eso, pocas series.';
export const CARE_OWN = ': ahí, lejos del fallo.';
/** De lo que viene cargado, lo que sí lleva gym ese día (agarre, cuello, tronco y brazo van con el tapete). Lo dice la razón y lo enseña tu Atleta (look.ts). */
export const trainedCare = (care: readonly Part[], foci: readonly Focus[]): Part[] =>
  care.filter((p) => p !== 'grip' && p !== 'core' && p !== 'neck' && p !== 'arm' && foci.some((f) => FOCUS[f].muscles.slice(0, 2).some((m) => partOfMuscle(m) === p)));
/** Días duros seguidos, o una semana con mucho más que tu costumbre: «Vienes de días duros». */
export const hardDays = (activities: Activity[], today: string): boolean => hardInARow(activities, today) || loadSpike(activities, today);
/** Empuje, espalda y pierna, los tres cargados: no queda qué entrenar descansado. */
export const allLoaded = (activities: Activity[], now: number): boolean => {
  const fatigue = fatigueAt(activities, now);
  return FOCI.every((f) => focusFatigue(fatigue, f) >= LOADED);
};
/** Para concordar: «la pierna viene cargada», «el pecho viene cargado». */
const CARGADA = new Set<Part>(['legs', 'back']);
const HARD_BJJ: BjjKind[] = ['sparring', 'competition'];
/** Si lo que duele deja menos de esta parte de un día, ese día va al final. */
const MOSTLY_GONE = 0.5;
/** Y si deja menos de esta, ni aunque lleve semanas: con el hombro mal salía un «Pecho, hombro y tríceps» de dos ejercicios de tríceps. */
const GONE = 0.25;
/** Con cuántos días sin gym se vuelve con un día suave: el cuerpo pierde la costumbre antes que la fuerza (decisión 0037). */
export const COMEBACK_DAYS = 14;
/**
 * El mismo día: las pesas primero y con horas en medio. Sale de estudios de fuerza con resistencia, no de jiu jitsu: por eso
 * es un consejo y no cambia lo que toca (docs/research/que-sigue.md).
 */
/** Qué hacer en la clase con algo que duele, o null si nada pasa de molestia. Habla de lo que más duele. */
export function matWithPain(pains: Pain[]): string | null {
  const worst = pains.filter((p) => p.level >= 2).sort((a, b) => b.level - a.level)[0];
  if (!worst) return null;
  const j = JOINT[worst.joint].the;
  return worst.level === 3 ? `Hoy hay jiu jitsu, pero ${j} te duele fuerte: no ruedes.` : `Hoy hay jiu jitsu y te duele ${j}: técnica suave, sin rolas duras.`;
}

const BEFORE_MAT = 'Hoy también hay jiu jitsu: pesas primero y, si puedes, tres horas o más en medio.';
/** El día fuerte de quien no tiene uno lejos del tapete (decisión 0073). */
const STRONG_BEFORE_MAT = 'Tu día fuerte: pesas primero y, si puedes, seis horas antes de la clase.';
const AFTER_MAT = 'Ya fuiste a jiu jitsu: si haces pesas, mejor unas horas después.';
/** Cuántos días antes de una competencia empieza la puesta a punto. */
export const TAPER_DAYS = 14;

/** Cuánto estorba el jiu jitsu que viene a cada día de gym. Pierna y agarre al fallo un día antes de rolar son lo peor. */
function bjjPenalty(focus: Focus, until: number | null, kind: BjjKind | null): number {
  if (until === null || kind === null || until < 0 || until > 2) return 0;
  const hard = HARD_BJJ.includes(kind) ? 1 : kind === 'mixed' ? 2 / 3 : 1 / 3;
  if (until <= 1) return { legs: 6, pull: 3, push: 0 }[focus] * hard;
  return { legs: 3, pull: 0, push: 0 }[focus] * hard;
}

const focusFatigue = (fatigue: ZoneLoad, f: Focus) =>
  Object.entries(FOCUS[f].zones).reduce((n, [z, w]) => n + fatigue[z as keyof ZoneLoad] * (w ?? 0), 0);

/** «Ayer fue espalda y antebrazo, esfuerzo 8.», «Ayer rolaste, esfuerzo 8.» */
function lastActivityLine(a: Activity, today: string): string {
  const when = capitalize(relativeDay(dateOf(a), today));
  const rpe = a.rpe ? `, esfuerzo ${a.rpe}` : '';
  if (a.type === 'bjj') {
    if (a.kind === 'sparring') return `${when} rolaste${rpe}.`;
    if (a.kind === 'competition') return `${when} competiste${rpe}.`;
    return `${when} fue jiu jitsu, ${BJJ_KIND_NAME[a.kind]}${rpe}.`;
  }
  const title = sessionTitle(a.exercises);
  return `${when} fue ${title ? title.charAt(0).toLowerCase() + title.slice(1) : 'gym'}${rpe}.`;
}

/** «la rodilla», «el hombro y la muñeca». */
function joinNames(names: string[]): string {
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} y ${names.at(-1)}`;
}

export function recommend(ctx: DayContext): DayOption[] {
  const care = tiredParts(ctx.activities, ctx.now);
  return decide(ctx, care).map((o) => (o.focus && care.length ? { ...o, care } : o));
}

const fociLeft = (avoid: ReturnType<typeof avoidedJoints>) => FOCI.filter((f) => remainingShare(f, avoid) > 0);

/** Si lo que duele para el día entero: ni gym ni tapete. Lo usan Hoy y el aviso de gym, para que no digan cosas distintas. */
export function painStops(pains: Pain[]): boolean {
  const avoid = avoidedJoints(pains);
  return !fociLeft(avoid).length || avoid.size >= TOO_MANY_PAINS || pains.filter((p) => p.level === 3).length >= TOO_MANY_STRONG;
}

function decide(ctx: DayContext, care: Part[]): DayOption[] {
  const { now, today, activities, nextBjj, energy, pains } = ctx;
  const newest = newestFirst(activities.filter((a) => Date.parse(a.at) <= now));
  if (ctx.alarm?.day === today) return [{ kind: 'rest', focus: null, stop: true, ...alarmDay(ctx.alarm) }];
  const ill = sickPhase(ctx.sick, newest, today);
  if (ill?.phase === 'sick') return [{ kind: 'rest', focus: null, title: 'Recupérate', reasons: sickLines(ill.days) }];
  const fatigue = fatigueAt(newest, now);
  const avoid = avoidedJoints(pains);
  // Un día del que no queda ningún ejercicio no se ofrece: abría una hoja vacía (decisión 0085).
  const foci = fociLeft(avoid);
  if (painStops(pains)) return [painRest(pains)];
  const until = nextBjj ? daysBetween(today, nextBjj.date) : null;
  const bjjKind = nextBjj?.kind ?? null;
  const streak = streakDays(newest, today);
  const deload = deloadDue(newest, today);
  // Quien rueda mucho casi no tiene días fuertes de gym y nunca le tocaba aflojar (decisión 0072). Cerca de un torneo ya se baja.
  const easyWeek = isEasyWeek(newest, today, ctx.tournamentOn, deload);
  const tough = hardDays(newest, today) || deload !== null || easyWeek;
  // Puesta a punto: de 3 a 14 días antes de competir se baja el volumen. Los dos últimos días ya los cuidan las reglas de abajo.
  // Vale con tu próximo jiu jitsu marcado como competencia o con tu torneo de Tú > Tu plan.
  const camp = campFor(today, ctx.tournamentOn);
  const taper = (bjjKind === 'competition' && until !== null && until >= 3 && until <= TAPER_DAYS) || camp?.phase === 'taper';
  // En el campamento y la semana después del torneo el gym mantiene: suave (menos series, sin fallo, mismo peso).
  const campLight = camp?.phase === 'camp' || camp?.phase === 'recover';
  const doneToday = newest.find((a) => dateOf(a) === today) ?? null;
  const last = newest.find((a) => daysBetween(dateOf(a), today) <= 2) ?? null;

  const daysSince = (f: Focus) => {
    const s = newest.find((a) => a.type === 'gym' && (sessionFocus(a.exercises) === f || isWhole(a.exercises)));
    return s ? daysBetween(dateOf(s), today) : null;
  };
  // Lo que nunca has entrenado cuenta desde tu primera actividad (sin historia, como una semana).
  const oldest = newest.at(-1);
  const neglect = (f: Focus) => daysSince(f) ?? Math.max(7, oldest ? daysBetween(dateOf(oldest), today) : 7);
  // Hasta una semana, cada día suma poco; después, cada día pesa más. Sin esto, con jiu jitsu tres veces por semana
  // cada día de gym caía antes de rolar y solo salía empuje: espalda y pierna nunca.
  const owed = (f: Focus) => {
    const d = neglect(f);
    return 0.5 * Math.min(d, 7) + Math.max(0, d - 7);
  };
  // Lo que duele pesa: si deja menos de la mitad de los ejercicios de un día (rodilla y pierna, hombro y empuje), ese día
  // va al final, aunque toque. Es lo que esperas al decir «me duele la rodilla».
  const painPenalty = (f: Focus) => {
    const share = remainingShare(f, avoid);
    return (1 - share) * 8 + (share < GONE ? 200 : share < MOSTLY_GONE ? 20 : 0);
  };
  // Repartir la semana (decisión 0056): repetir el último día o cargar uno más de la cuenta en tus últimas seis sesiones resta.
  // Sin esto, con el tapete tres veces por semana más de la mitad de los días de gym eran de empuje.
  const lastFoci = newest.flatMap((a) => (a.type === 'gym' ? [sessionFocus(a.exercises)] : [])).slice(0, 2 * FOCI.length);
  const repeated = (f: Focus) => 2 * Math.max(0, lastFoci.filter((x) => x === f).length - 2) + (lastFoci[0] === f ? 2 : 0);
  const score = (f: Focus) => -focusFatigue(fatigue, f) + owed(f) - bjjPenalty(f, until, bjjKind) - painPenalty(f) - repeated(f);

  // Un día antes de rolar (sparring, competencia, o técnica con rolas), pierna y espalda van suaves: llegar con el
  // agarre y las piernas al fallo es lo peor. Solo técnica no lo pide.
  // Dos días antes de rolas fuertes (sparring o competencia), la pierna también.
  const bjjBefore = (f: Focus) =>
    bjjKind !== null &&
    ((until === 1 && bjjKind !== 'technique' && f !== 'push') || (until === 2 && HARD_BJJ.includes(bjjKind) && f === 'legs'));
  // Volver después de una pausa: el primer día, suave. Lo del jiu jitsu no cuenta: las agujetas son del gym.
  const lastGym = newest.find((a) => a.type === 'gym');
  const off = lastGym ? daysBetween(dateOf(lastGym), today) : 0;
  const comeback = off >= COMEBACK_DAYS;
  const wholeBody = energy === 'low' || tough || taper || campLight || comeback || ill !== null;
  const intensity = (f: Focus): OptionKind => (wholeBody || focusFatigue(fatigue, f) >= RECOVERING || bjjBefore(f) ? 'light' : 'train');
  // Suave solo por el jiu jitsu de ayer o el que viene: rodando tres veces por semana pierna y espalda siempre caen junto a
  // uno, y si no pudieran subir no avanzarían nunca. Que puedes lo dicen tus reps: solo toca si las
  // completaste todas. No si esa zona todavía se recupera de su día de gym.
  const gymFatigue = fatigueAt(newest.filter((a) => a.type === 'gym'), now);
  // Un tercio menos si la única razón es el campamento o el tapete (canGrow): quien rueda tres veces tiene casi todos sus días
  // junto a una clase, y a la mitad el femoral se quedaba en una serie y media por semana. Cansado, la mitad.
  const onlyCamp = (f: Focus) =>
    camp?.phase === 'camp' && energy !== 'low' && !tough && !taper && !comeback && !ill && focusFatigue(fatigue, f) < RECOVERING && !bjjBefore(f);
  const campMat = (f: Focus) =>
    camp?.phase === 'camp' && energy !== 'low' && !tough && !taper && !comeback && !ill && focusFatigue(gymFatigue, f) < RECOVERING;
  const canGrow = (f: Focus) => !wholeBody && focusFatigue(gymFatigue, f) < RECOVERING;

  const planned = new Set(ctx.gymDays ?? []).size;
  // Partir en empuje, espalda y pierna con uno o dos días de gym deja a cada grupo dos o tres semanas sin nada (decisión 0063).
  // Lo mismo si ruedas dos veces o más: la víspera de rolar solo cabía empuje, y pierna y espalda esperaban hasta dos semanas
  // (decisiones 0071 y 0072). Cuentan tus días fijos o, si no, las últimas tres semanas.
  const rolled = new Set(newest.filter((a) => a.type === 'bjj' && daysBetween(dateOf(a), today) <= 21).map(dateOf)).size / 3;
  const mat = Math.max(new Set(ctx.matDays ?? []).size, rolled);
  const wholeWeek = goesWhole(planned, mat);

  // Causa y efecto: qué viene cargado y qué le hace a la hoja. Solo lo que de verdad lleva gym (agarre y cuello van con el tapete).
  const careFor = (foci: readonly Focus[]): string | null => {
    const held = trainedCare(care, foci);
    return held.length ? `${capitalize(joinParts(held.map((p) => PART_NAME[p].toLowerCase())))} ${held.length > 1 ? (held.every((p) => CARGADA.has(p)) ? 'vienen cargadas' : 'vienen cargados') : CARGADA.has(held[0]!) ? 'viene cargada' : 'viene cargado'}${CARE_END}` : null;
  };
  const careLine = careFor(FOCI);

  // Las frases que pueden explicar una opción de gym, en orden de importancia.
  function gymReasons(f: Focus, kind: OptionKind, whole = false, eased = false): string[] {
    const out: string[] = [];
    if (last && !(last.type === 'gym' && sessionFocus(last.exercises) === f && !whole)) out.push(lastActivityLine(last, today));
    if (until !== null && until >= 1 && until <= 2 && bjjKind) {
      const when = capitalize(futureDay(nextBjj!.date, today));
      const what = bjjKind === 'sparring' ? 'rolas' : bjjKind === 'competition' ? 'competencia' : 'jiu jitsu';
      // «Suave» solo si de verdad lo es: antes lo decía en un día fuerte con la última serie al fallo.
      if ((whole || bjjPenalty(f, until, bjjKind) > 0) && kind === 'light') out.push(`${when} hay ${what}: ${eased ? 'menos series' : 'suave'} y sin llegar al fallo.`);
      else if (whole) out.push(`${when} hay ${what}.`);
      else if (until === 1) out.push(`${when} hay ${what}: pierna y agarre, mejor después.`);
      else out.push(`${when} hay ${what}: pierna, mejor después.`);
    }
    // Lo que duele va primero: es lo que acabas de decir y lo que cambió el día.
    const hurt = [...avoid].filter((j) => (whole ? FOCI : [f]).some((x) => remainingShare(x, new Set([j])) < 1));
    if (hurt.length) out.unshift(`Sin ejercicios que carguen ${joinNames(hurt.map((j) => JOINT[j].the))}.`);
    if (kind === 'light' && energy === 'low') out.push('Llegas con poca energía: sesión corta y suave.');
    if (!whole && kind === 'light' && focusFatigue(fatigue, f) >= RECOVERING) out.push(`${capitalize(FOCUS[f].short)}, todavía en recuperación: ${eased ? 'menos series' : 'suave'}.`);
    const since = daysSince(f);
    if (!whole && since !== null && since >= 4) out.push(`Hace ${since} días que no entrenas ${FOCUS[f].short}.`);
    if (kind === 'light' && deload !== null) out.unshift(`Llevas ${deload} semanas fuertes seguidas: esta, de descarga.`);
    else if (kind === 'light' && easyWeek) out.unshift('Llevas semanas seguidas de gym y tapete: esta, ligera. En clase, más técnica.');
    else if (kind === 'light' && tough) out.push('Vienes de días duros: hoy, suave.');
    if (comeback) out.unshift(`${off} días sin gym: hoy vuelves con menos series. La próxima, normal.`);
    else if (ill) out.unshift('Vienes de enfermarte: hoy, menos series y sin forzar.');
    if (taper) out.unshift(camp?.phase === 'taper' ? campLine(camp) : `Compites en ${until} días: puesta a punto, menos volumen y sin llegar al fallo.`);
    else if (camp && campLight) out.unshift(campLine(camp));
    else if (camp?.phase === 'build') out.push(campLine(camp));
    if (!activities.length) out.push('Para empezar. Rolar aprende de lo que anotes.');
    // Lo que de verdad cambió la hoja va antes que la explicación de siempre.
    const own = whole ? null : careFor([f]);
    if (own) out.push(own);
    if (whole && careLine) out.push(careLine);
    else if (whole) out.push(planned === 1 || planned === 2 ? `Vas al gym ${planned === 1 ? 'un día' : 'dos días'} por semana: cada vez, todo el cuerpo.` : 'Ruedas seguido: cada día de gym, un poco de todo.');
    // Nunca sin decir por qué.
    if (!out.length) out.push(since === null ? `Todavía no entrenas ${FOCUS[f].short}.` : since <= 1 ? `${capitalize(FOCUS[f].short)}, si quieres repetir.` : 'Es lo que sigue en tu semana.');
    return out.slice(0, 2);
  }

  const gym = [...foci]
    .sort((a, b) => score(b) - score(a))
    .map((f): DayOption => {
      const kind = intensity(f);
      return { kind, focus: f, title: FOCUS[f].title, reasons: gymReasons(f, kind, false, kind === 'light' && canGrow(f)), ...(kind === 'light' && canGrow(f) ? { grow: true as const } : {}), ...(kind === 'light' && (canGrow(f) || campMat(f)) ? { matwork: true as const } : {}), ...(onlyCamp(f) || (kind === 'light' && canGrow(f)) ? { trim: 'third' as const } : {}) };
    });

  // Va todo el cuerpo, y los días sueltos quedan como otra opción.
  if (wholeWeek) {
    const lead = gym[0]!.focus!;
    // Ninguna parte lleva mucho, así que cansa menos que un día entero de pierna: va suave si una viene cargada de verdad o si
    // mañana hay rolas, y entonces se quita un tercio, no la mitad.
    const loaded = FOCI.some((f) => focusFatigue(fatigue, f) >= LOADED);
    // Tu día fuerte de la semana: sin rolas mañana ni pasado y sin uno en los últimos seis días, lo que quedó de la clase de
    // ayer no lo hace suave. Quien rueda dos o tres veces no tenía ninguno en meses (decisión 0071).
    const strongDay =
      !wholeBody && loaded && (until === null || until >= 2) && FOCI.every((f) => focusFatigue(gymFatigue, f) < LOADED) &&
      !newest.some((a) => a.type === 'gym' && a.intensity !== 'light' && daysBetween(dateOf(a), today) < 6);
    const kind: OptionKind = wholeBody || (loaded && !strongDay) || (until === 1 && bjjKind !== 'technique') ? 'light' : 'train';
    // Lo cargado ya se cuida aparte (`care`): no vuelve suave lo demás. Suave es cuando todo el cuerpo lo pide.
    const held = (f: Focus) => FOCUS[f].muscles.slice(0, 1).some((m) => care.includes(partOfMuscle(m)));
    const onlyMat = kind === 'light' && !wholeBody && FOCI.every((f) => canGrow(f) || held(f));
    // La parte por la que ya empieza va al final: con el mismo monito, «Otra opción» parecía no hacer nada.
    gym.sort((a, b) => Number(a.focus === lead) - Number(b.focus === lead));
    gym.unshift({
      kind,
      focus: lead,
      whole: true,
      title: WHOLE_TITLE,
      reasons: strongDay ? [...gymReasons(lead, kind, true).filter((r) => r.startsWith('Sin ejercicios que carguen')), 'Mañana no ruedas: hoy es tu día fuerte de la semana.', ...(careLine ? [careLine] : last ? [lastActivityLine(last, today)] : [])].slice(0, 2) : gymReasons(lead, kind, true, onlyMat),
      ...(onlyMat ? { grow: true as const } : {}),
      ...(onlyMat || FOCI.every(campMat) ? { matwork: true as const } : {}),
      ...(onlyMat || FOCI.every(onlyCamp) ? { trim: 'third' as const } : {}),
    });
  }

  // Cuándo el descanso va primero, y por qué.
  const restWhy: string[] = [];
  if (doneToday) {
    restWhy.push(
      doneToday.type === 'bjj'
        ? 'Hoy ya fuiste a jiu jitsu.'
        : `Hoy ya entrenaste ${(sessionTitle(doneToday.exercises) ?? 'gym').toLowerCase()}.`,
    );
  }
  if (camp?.phase === 'fight') {
    restWhy.push(campLine(camp));
    const bad = pains.find((p) => p.level === 3);
    // Primero: solo se enseñan dos razones, y esta no se puede quedar fuera.
    if (bad) restWhy.unshift(`Te duele fuerte ${JOINT[bad.joint].the}: antes de competir, que te revise alguien de salud.`);
  }
  else if (until === 0) restWhy.push(ill ? 'Hoy hay jiu jitsu: vienes de enfermarte, mejor técnica y sin rolas duras.' : (matWithPain(pains) ?? 'Hoy hay jiu jitsu: llega fresco.'));
  if (streak >= 6) restWhy.push(`${streak} días seguidos: hoy, descanso.`);
  if (allLoaded(newest, now)) restWhy.push('Todo viene cargado: hoy, descanso o movilidad.');
  if (energy === 'low' && streak >= 2) restWhy.push(`Llegas con poca energía después de ${streak} días seguidos.`);

  // Tu semana: si ya hiciste tus días de gym, descanso; si hoy no es de gym, también, salvo que te haya quedado uno pendiente.
  const week = ctx.gymDays?.length && !doneToday ? gymWeek(newest, today, ctx.gymDays, ctx.startedOn) : null;
  const enough = week ? enoughDays(week.planned, easyWeek) : undefined;
  if (week && week.done >= enough!) restWhy.push(enough! < week.planned ? `Semana ligera: con ${enough} de gym basta.` : `Ya hiciste tus ${week.planned} de gym de la semana.`);

  // Tu día de gym también es de jiu jitsu (decisión 0059): escogiste los dos, así que va el gym, suave y antes de la clase.
  // Solo si la clase es la única razón para descansar; en competencia, no.
  if (week?.isGymDay && until === 0 && restWhy.length === 1 && bjjKind !== 'competition' && camp?.phase !== 'fight' && energy !== 'low') {
    const pain = (r: string) => r.startsWith('Sin ejercicios que carguen');
    // Lo duro con lo duro: si ningún día de gym cae lejos del tapete, el fuerte de la semana va el día de clase, con mañana
    // libre para reponerte. Pesado y sin llegar al fallo: lo que estorba en la clase es la pierna agotada (decisión 0073).
    const mats = new Set(ctx.matDays ?? []);
    const far = (ctx.gymDays ?? []).some((d) => ![d, (d + 1) % 7].some((x) => mats.has(x)));
    const strong =
      !wholeBody && !avoid.size && mats.size >= 2 && !far && !mats.has((weekday(today) + 1) % 7) && FOCI.every((f) => focusFatigue(gymFatigue, f) < LOADED) &&
      !newest.some((a) => a.type === 'gym' && a.intensity !== 'light' && daysBetween(dateOf(a), today) < 6);
    return [
      ...gym.map(({ trim: _t, grow: _g, ...o }): DayOption => strong && o.whole ? { ...o, kind: 'train', trim: 'third', reasons: [STRONG_BEFORE_MAT, 'Pesado, pero sin llegar al fallo.'] } : ({
        ...o,
        kind: 'light',
        reasons: [...o.reasons.filter(pain), matWithPain(pains) ?? BEFORE_MAT, ...o.reasons.filter((r) => !pain(r))].slice(0, 2),
        ...(canGrow(o.focus!) ? { grow: true as const, matwork: true as const } : {}),
      })),
      { kind: 'rest', focus: null, title: 'Descanso', reasons: ['Solo el jiu jitsu de hoy: también cuenta.'] },
    ];
  }

  if (restWhy.length) {
    const rest: DayOption = { kind: 'rest', focus: null, title: 'Descanso', reasons: restWhy.slice(0, 2) };
    // Gym y jiu jitsu el mismo día: qué va primero (decisión 0042). Lo que duele sigue yendo antes.
    const both = doneToday?.type === 'bjj' ? AFTER_MAT : !doneToday && until === 0 && bjjKind !== 'competition' && camp?.phase !== 'fight' ? BEFORE_MAT : null;
    const order = (reasons: string[]) => {
      if (!both) return reasons;
      const pain = reasons.filter((r) => r.startsWith('Sin ejercicios que carguen'));
      return [...pain, both, ...reasons.filter((r) => !pain.includes(r))].slice(0, 2);
    };
    // Si de todos modos quieres entrenar, que sea suave y sin subir: tocaba descansar.
    return [rest, ...gym.map(({ grow: _g, trim: _t, matwork: _m, ...o }) => ({ ...o, kind: 'light' as const, reasons: order(o.reasons) }))];
  }
  if (week && !week.isGymDay) {
    if (week.due > week.done) {
      // Te quedó uno pendiente: hoy, si puedes. Lo demás de la opción se queda igual.
      const first = gym[0]!;
      const pending = 'Te quedó un día de gym pendiente de esta semana.';
      const pain = first.reasons.filter((r) => r.startsWith('Sin ejercicios que carguen'));
      // Si algo viene cargado, eso es lo que cambió la hoja: va antes que «es tu día fuerte», que solo lo callaba (decisión 0087).
      const cared = first.reasons.filter((r) => r.endsWith(CARE_END));
      gym[0] = { ...first, reasons: [...pain, pending, ...cared, ...first.reasons.filter((r) => !pain.includes(r) && !cared.includes(r))].slice(0, 2) };
    } else {
      // No es tu día: descanso primero, pero el gym sigue a un toque, con su intensidad de siempre.
      const rest: DayOption = { kind: 'rest', focus: null, title: 'Descanso', reasons: [`Tu ${dayName(weekday(today))} es de descanso.`] };
      return [rest, ...gym];
    }
  }
  return [...gym, { kind: 'rest', focus: null, title: 'Descanso', reasons: ['Si el cuerpo lo pide, descansar también cuenta.'] }];
}

/**
 * Si el jiu jitsu que marcaste ya pasó y no está anotado: «¿Fuiste a jiu jitsu ayer?». Un toque lo anota.
 * Null si no hay nada que preguntar.
 */
export function bjjToConfirm(nextBjj: NextBjj | null, activities: Activity[], today: string): (NextBjj & { question: string }) | null {
  if (!nextBjj || nextBjj.date >= today) return null;
  if (activities.some((a) => a.type === 'bjj' && dateOf(a) === nextBjj.date)) return null;
  return { ...nextBjj, question: `¿Fuiste a jiu jitsu ${relativeDay(nextBjj.date, today)}?` };
}
