// La rutina de tu entrenador, pegada como texto (decisión 0018): días y ejercicios con sus series, como se escriben en un
// mensaje o una nota. Sin IA: reglas que se pueden probar y que funcionan sin señal. Lo que no se entiende no se adivina:
// queda marcado para que lo elijas tú.
//
//   Día 1 - Pecho y tríceps
//   Press banca 4x8-10 80kg
//   Aperturas: 3 series de 12
//   Plancha 3 x 30 s
import { EXERCISES, normalizeTerm, type GymSet } from '@rolar/catalog';

import { exactExercise } from './confirm';

export interface ReadLine {
  /** La línea como la escribiste. */
  raw: string;
  /** Lo que queda del nombre sin las series. */
  name: string;
  /** El ejercicio del catálogo, o null si no se reconoce. */
  exercise_id: string | null;
  /** Si es un parecido y no el nombre exacto: se muestra para confirmar. */
  guess: boolean;
  sets: GymSet[];
}

export interface ReadRoutine {
  name: string;
  lines: ReadLine[];
}

const GENERIC = /^(la )?(prescripcion|ejercicios?|rutina|entrenamiento|entreno|workout)$/;
// «A3 · Pierna»: la clave con que se nombra un día.
const CODE = /^\W*[A-Z]\d\b/;

/** Cuántas series si la línea no lo dice (solo el nombre). */
const DEFAULT_SETS = 3;
const DEFAULT_REPS = 10;
const MAX_SETS = 10;

// Encabezados: «Día 1», «Day A», «Rutina B», «Semana 2», un día de la semana o algo que termina en dos puntos.
const HEADER = /^(d[ií]a|day|rutina|sesi[oó]n|semana|entreno|workout|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)\b/i;
// «4x8», «4 x 8-10», «3×12», «3*10», «4x30s», «3 x 30 seg». En «4x8 - 80 kg», el 80 es el peso, no el rango.
const SETS_X = /(\d{1,2})\s*[x×*]\s*(\d{1,3})(?:\s*(?:-|–|a)\s*(\d{1,3})(?![\d.,]*\s*(?:kg|kilo|lb|libra)))?\s*(s|seg|segs|segundos|"|''|min)?\b/i;
// «4 series de 8», «3 series x 12», «3 series de 30 segundos», «4 series al fallo».
const SETS_WORDS = /(\d{1,2})\s*series?\s*(?:de|x|×)?\s*(?:(\d{1,3})(?:\s*(?:-|–|a)\s*(\d{1,3}))?\s*(reps?|repeticiones|s|seg|segundos|min)?)?/i;
// «3 x al fallo», «4x máximo», «3 x AMRAP»: series sin un número de repeticiones.
const SETS_FAIL = /(\d{1,2})\s*[x×*]\s*(?:al fallo|fallo|amrap|m[aá]x(?:imo|imas)?)\b/i;
const FAILURE = /al fallo|fallo|amrap/i;
// «80kg», «80 kg», «17.5 kilos», «135 lb», «@ 80».
const WEIGHT = /(?:@\s*)?(\d{1,3}(?:[.,]\d{1,2})?)\s*(kg|kgs|kilos?|lb|lbs|libras?)\b|@\s*(\d{1,3}(?:[.,]\d{1,2})?)/i;

// Lo que acompaña al nombre y no es el ejercicio: «por pierna», «c/brazo», «cada lado», «(lento)», «descanso 90 s»,
// «RIR 2», «RPE 8», «tempo 3-1-1». Se quita antes de buscar; antes «Zancadas 3x10 por pierna» salía como prensa de pierna.
const NOISE = [
  /\([^)]*\)|\[[^\]]*\]/g,
  /\b(?:por|cada)\s+(?:pierna|brazo|lado|mano|uno)s?\b/gi,
  /\b[cp]\/\s*(?:pierna|brazo|lado|mano|u)s?\b/gi,
  /\b(?:descanso|desc\.?|rest)\s*:?\s*\d[\d:'".,]*\s*(?:s|seg|segundos|min|minutos)?(?=\s|$)/gi,
  /\b(?:rir|rpe)\s*\d+(?:[.,]\d)?\b/gi,
  /\btempo\s*[\d-]+/gi,
  // «Plancha con peso» es una plancha: salía como peso muerto.
  /\bcon peso\b(?! corporal)/gi,
  /\bexplosiv[oa]s?\b/gi,
];
const unnoise = (s: string) => NOISE.reduce((acc, re) => acc.replace(re, ' '), s).replace(/\s+/g, ' ').trim();
// «Alterno» o «alternado» en el gym es con una mancuerna en cada mano («curl alternado» = curl con mancuernas).
const ALTERNATING = /\b(?:alternad[oa]s?|altern[oa]s?)\b/i;
function alternating(s: string): string {
  if (!ALTERNATING.test(s)) return s;
  const out = s.replace(ALTERNATING, /mancuerna/i.test(s) ? ' ' : ' con mancuerna ');
  return out.replace(/\s+/g, ' ').trim();
}

// Cómo se dice en el gym y el catálogo entiende otra cosa. «Sentadilla libre» es con barra, no sin peso (el alias de
// sentadilla sin peso es de la voz y no se cambia aquí: la voz se midió así).
const SLANG: [RegExp, string][] = [
  [/^sentadillas? libres?$/i, 'back_squat'],
  [/^press (militar|de hombros?)\b.*\bmancuernas?\b/i, 'dumbbell_shoulder_press'],
  [/^remo\b.*\b(apoyo (de|en el) pecho|pecho apoyado)\b/i, 'chest_supported_row'],
  [/^extension(es)? de triceps\b.*\bmancuernas?\b.*\bcabeza\b/i, 'overhead_triceps_extension'],
  [/^tibial(is|es)?\b/i, 'tibialis_raise'],
];

const STOP = new Set(['de', 'del', 'con', 'en', 'la', 'el', 'los', 'las', 'a', 'al', 'y', 'para', 'por', 'una', 'un']);
/** Las palabras que cuentan de un nombre: sin acentos, sin palabras vacías y en singular («mancuernas» = «mancuerna»). */
const words = (s: string) =>
  normalizeTerm(s)
    .replace(/[^a-z0-9ñ ]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map((w) => (w.length > 4 && w.endsWith('es') ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w));

/** Con qué se hace, no qué se hace: compartir solo esto no es parecerse («Máquina rara» salía como extensión de cuádriceps). */
const GEAR = new Set(['maquina', 'polea', 'cable', 'barra', 'mancuerna', 'banco', 'liga', 'banda', 'disco', 'smith', 'kettlebell', 'pesa', 'machine', 'barbell', 'dumbbell', 'band', 'bench']);

const TERMS = EXERCISES.map((e) => ({ id: e.id, terms: [e.names.es, e.names.en, ...e.aliases].map(words) }));

/**
 * El ejercicio que más se parece a un nombre: primero el exacto (nombre o alias); si no, el que comparte más palabras
 * (al menos la mitad de las de ambos). Null si nada se parece lo suficiente.
 */
export function matchExercise(raw: string): { id: string; guess: boolean } | null {
  const name = alternating(unnoise(raw) || raw);
  const slang = SLANG.find(([re]) => re.test(normalizeTerm(name)));
  if (slang) return { id: slang[1], guess: false };
  // Luego el nombre tal cual: un alias puede traer lo que de otro modo sería ruido («curl alterno»).
  const asWritten = exactExercise(raw.trim());
  if (asWritten) return { id: asWritten, guess: false };
  // Exacto con «con mancuerna»; si no, sin «alterno» («curl martillo alterno» es el curl martillo).
  const exact = exactExercise(name) ?? exactExercise(unnoise(raw).replace(ALTERNATING, ' ').replace(/\s+/g, ' ').trim());
  if (exact) return { id: exact, guess: false };
  const mine = words(name);
  if (!mine.length) return null;
  let best: { id: string; score: number } | null = null;
  for (const { id, terms } of TERMS) {
    for (const t of terms) {
      if (!t.length) continue;
      // La primera palabra dice qué ejercicio es: un remo no es un press, aunque los dos digan «pecho» y «máquina».
      if (!t.includes(mine[0]!) && !mine.includes(t[0]!)) continue;
      const same = mine.filter((w) => t.includes(w));
      const shared = same.length;
      // Lo mismo dicho igual pero en otro orden, o en plural, cuenta como exacto.
      if (shared === mine.length && shared === t.length) return { id, guess: false };
      const score = shared / Math.max(mine.length, t.length);
      if (score >= 0.5 && same.some((w) => !GEAR.has(w)) && (!best || score > best.score)) best = { id, score };
    }
  }
  return best ? { id: best.id, guess: true } : null;
}

const num = (s: string | undefined) => (s === undefined ? undefined : Number(s.replace(',', '.')));

/** Las series de una línea y lo que queda del nombre. Null si la línea no dice series. */
function readSets(line: string, unit: 'kg' | 'lb'): { sets: GymSet[]; rest: string } | null {
  let rest = line;
  let n: number | undefined;
  let reps: number | undefined;
  let seconds: number | undefined;
  const x = SETS_X.exec(rest) ?? SETS_FAIL.exec(rest) ?? SETS_WORDS.exec(rest);
  if (!x) return null;
  n = Math.min(MAX_SETS, Math.max(1, Number(x[1])));
  const low = num(x[2]);
  const kind = (x[4] ?? '').toLowerCase();
  if (low !== undefined) {
    if (kind === 'min') seconds = low * 60;
    else if (kind && !kind.startsWith('rep')) seconds = low;
    else reps = low;
  }
  // «Al fallo» puede venir dentro de las series («3 x al fallo») o después: se busca en toda la línea.
  const failure = FAILURE.test(line) || SETS_FAIL.test(x[0]);
  // Lo que sigue a la raya después de las series es una nota («3 x 10 — baja lento»), salvo que traiga el peso.
  const after = rest.slice(x.index + x[0].length);
  const dash = /\s[—–-]\s+/.exec(after);
  const kept = dash && !WEIGHT.test(after.slice(dash.index)) ? after.slice(0, dash.index) : after;
  // «20 m» de trineo son metros, no 20 repeticiones: cada serie es una vuelta.
  const metres = reps !== undefined && /^\s*(?:m|mts?|metros)\b/i.exec(kept);
  if (metres) reps = 1;
  rest = `${rest.slice(0, x.index)} ${metres ? kept.slice(metres[0].length) : kept}`;
  rest = rest.replace(FAILURE, ' ');
  const w = WEIGHT.exec(rest);
  let weight: number | undefined;
  let wUnit = unit;
  if (w) {
    weight = num(w[1] ?? w[3]);
    if (w[2]) wUnit = /^lb|^libra/i.test(w[2]) ? 'lb' : 'kg';
    rest = rest.replace(w[0], ' ');
  }
  const one: GymSet = {
    ...(seconds !== undefined ? { duration_s: seconds } : reps !== undefined ? { reps } : failure ? { to_failure: true } : { reps: DEFAULT_REPS }),
    ...(weight !== undefined ? { weight, unit: wUnit } : {}),
  };
  return { sets: Array.from({ length: n }, () => ({ ...one })), rest };
}

/** Quita viñetas, números de lista y separadores sueltos. */
const clean = (s: string) =>
  s
    .replace(/^[\s\-–—•*·>]+/, '')
    .replace(/^\d{1,2}[a-z]?\\?[.)]\s+/i, '')
    .replace(/\s·(?=\s|$)/g, ' ')
    .replace(/\(\s*\)|\[\s*\]/g, ' ')
    .replace(/[\s\-–—:,;|/]+$/, '')
    .replace(/^[\s\-–—:,;|/]+/, '')
    .replace(/\s+/g, ' ')
    .trim();

// ── Lo que se copia de Notion, Excel o una nota con formato (decisión 0053) ──

type Column = 'name' | 'sets' | 'reps' | 'weight' | 'day';
const COLUMN: [Column, RegExp][] = [
  ['name', /^(ejercicios?|exercises?|nombre|name|movimiento)\b/],
  ['sets', /^(series?|sets?)\b/],
  ['reps', /^(reps?|repeticiones|repetitions|tiempo)\b/],
  ['weight', /^(peso|weight|carga|kgs?|kilos?|lbs?|libras?)\b/],
  ['day', /^(dia|day|rutina|sesion|entreno|workout)\b/],
];

/** Las celdas de un renglón de tabla: con barras, con tabuladores o, si `comma`, con comas (y comillas). */
function cellsOf(line: string, comma = false): string[] | null {
  if (line.includes('\t')) return line.split('\t').map((c) => c.trim());
  if (/^\s*\|.*\|/.test(line)) return line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  if (comma && line.includes(',')) return [...line.matchAll(/(?:^|,)(?:"([^"]*)"|([^,]*))/g)].map((m) => (m[1] ?? m[2] ?? '').trim());
  return null;
}

/** Sin las marcas de formato. Un título («## Push 1») queda como encabezado, salvo que sea el nombre de un ejercicio. */
function plain(line: string): string {
  const bare = line
    .replace(/\*\*|__|`/g, '')
    .replace(/^(\s*(?:[-*+•]\s*)?)\[[ xX]?\]\s*/, '$1')
    .replace(/^\s*(?:>\s*)+/, '')
    .replace(/<\/?[a-z][^>]*>/gi, ' ');
  const title = /^\s*#{1,6}\s+(.*)$/.exec(bare)?.[1]?.trim();
  if (title === undefined) return bare;
  return exactExercise(title) || SETS_X.test(title) || title.endsWith(':') ? title : `${title}:`;
}

/** El texto como renglones sencillos: las tablas pasan a «Press banca 4x8 80 kg», y el formato se quita. */
function toLines(text: string, unit: 'kg' | 'lb'): string[] {
  const out: string[] = [];
  let table: { at: Partial<Record<Column, number>>; unit: 'kg' | 'lb'; comma: boolean; day: string } | null = null;
  // Una tabla sin ejercicio («Serie, Peso, Reps») es para llenar cargas: no es la rutina.
  let log = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = plain(raw);
    if (!line.trim()) log = false;
    const cells = cellsOf(line, table ? table.comma : true);
    if (!cells || (log && !/[\t|]/.test(line))) {
      if (line.trim()) table = null;
      log = false;
      out.push(line);
      continue;
    }
    const heads = cells.map((c) => normalizeTerm(c));
    const at: Partial<Record<Column, number>> = {};
    for (const [column, re] of COLUMN) {
      const k = heads.findIndex((h) => re.test(h));
      if (k >= 0) at[column] = k;
    }
    // Es el encabezado si nombra el ejercicio y algo más, y ninguna celda trae números.
    if (at.name !== undefined && Object.keys(at).length > 1 && !cells.some((c) => /\d/.test(c))) {
      const w = at.weight === undefined ? '' : heads[at.weight]!;
      table = { at, unit: /\b(lbs?|libras?)\b/.test(w) ? 'lb' : /\b(kgs?|kilos?)\b/.test(w) ? 'kg' : unit, comma: !line.includes('\t') && !line.includes('|'), day: '' };
      continue;
    }
    if (at.name === undefined && at.sets !== undefined && (at.reps ?? at.weight) !== undefined && !/\d/.test(line) && /[\t|]/.test(line)) {
      log = true;
      continue;
    }
    if (log || cells.every((c) => /^:?-*:?$/.test(c))) continue;
    if (!table) {
      // Con comas es una frase normal; con barras o tabuladores, las celdas van seguidas.
      out.push(line.includes('\t') || line.includes('|') ? cells.join(' ') : line);
      continue;
    }
    const cell = (c: Column) => cells[table!.at[c] ?? -1] ?? '';
    const name = cell('name');
    const day = cell('day');
    if (day && day !== table.day) {
      table.day = day;
      out.push(`${day}:`);
    }
    if (!name) continue;
    const sets = cell('sets');
    const reps = cell('reps');
    const count = SETS_X.test(sets) || (!reps && SETS_WORDS.test(sets)) ? sets : SETS_X.test(reps) ? reps : reps ? `${/\d+/.exec(sets)?.[0] ?? DEFAULT_SETS} x ${reps}` : sets && /\d/.test(sets) ? `${/\d+/.exec(sets)![0]} series` : '';
    const weight = cell('weight');
    out.push([name, count, /^\d+(?:[.,]\d+)?$/.test(weight) ? `${weight} ${table.unit}` : weight].filter(Boolean).join(' '));
  }
  return out;
}

const DAY = '(?:lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)(?![a-záéíóúñ])';
// «Lunes y jueves: Torso», «Lunes/Jueves - Empuje»: se va la lista entera.
const WEEKDAY = new RegExp(`^${DAY}(?:\\s*(?:[,/&+–—-]|\\by\\b|\\be\\b)\\s*${DAY})*[\\s:.,–—-]*`, 'i');
/**
 * Sin el día de la semana en el nombre: las rutinas van en orden, así que si te saltas el martes, el jueves decía «Martes - Pierna». Si solo
 * decía el día, queda su número; si dos quedan iguales («Lunes - Torso» y «Jueves - Torso»), también.
 */
function withoutWeekdays(list: ReadRoutine[]): ReadRoutine[] {
  const seen = new Map<string, number>();
  return list.map((r, k) => {
    if (!WEEKDAY.test(r.name)) return r;
    const rest = r.name.replace(WEEKDAY, '').trim().replace(/^\(([^()]*)\)$/, '$1').trim();
    const name = rest ? rest.charAt(0).toUpperCase() + rest.slice(1) : `Día ${k + 1}`;
    const times = (seen.get(name.toLowerCase()) ?? 0) + 1;
    seen.set(name.toLowerCase(), times);
    return { ...r, name: times > 1 ? `${name} ${times}` : name };
  });
}

/**
 * Lee el texto línea por línea. Un encabezado abre una rutina nueva; cada ejercicio entra a la última abierta. Una línea
 * con series pero sin un ejercicio reconocido entra igual, sin ejercicio, para que lo elijas. Las rutinas sin ejercicios
 * no se devuelven. Sin encabezados, todo es una sola rutina.
 */
export function readRoutineText(text: string, opts: { unit?: 'kg' | 'lb' } = {}): ReadRoutine[] {
  const unit = opts.unit ?? 'kg';
  const out: ReadRoutine[] = [];
  let current: ReadRoutine | null = null;
  const open = (name: string) => {
    // «Prescripción» o «Ejercicios» bajo un título no es otra rutina: se queda el título.
    if (current && !current.lines.length && GENERIC.test(normalizeTerm(name))) return current;
    current = { name, lines: [] };
    out.push(current);
    return current;
  };
  // El último ejercicio que vino sin series: si el renglón de abajo trae solo series, son suyas.
  let bare: ReadLine | null = null;
  for (const rawLine of toLines(text, unit)) {
    const raw = rawLine.trim();
    if (!raw) continue;
    const line = clean(raw);
    if (!line) continue;
    const parsed = readSets(line, unit);
    const name = clean(parsed ? parsed.rest : line);
    const header = !parsed && (HEADER.test(line) || raw.trimEnd().endsWith(':'));
    if (header) {
      open(line.replace(/:$/, '').trim());
      continue;
    }
    if (parsed && !name && bare) {
      bare.sets = parsed.sets;
      bare = null;
      continue;
    }
    // Si no se reconoce bien, el nombre puede venir entre paréntesis: «Rotación en polea (pallof press)».
    const inside = /\(([^)]+)\)/.exec(name)?.[1];
    const aside = inside ? exactExercise(inside.trim()) : null;
    const direct = name ? matchExercise(name) : null;
    const match = aside && (!direct || direct.guess) ? { id: aside, guess: true } : direct;
    // Sin series, solo cuenta el nombre exacto: «Pierna A» se parece a «Prensa de pierna», pero es un título.
    if (!parsed && (!match || match.guess)) {
      // Un título suelto («Torso», «Pierna A»), si es corto y sin números; si no, se ignora.
      if (!/\d|,|\.$/.test(raw.replace(CODE, '')) && line.length <= 40) open(line);
      continue;
    }
    const target: ReadRoutine = current ?? open(`Rutina ${out.length + 1}`);
    const sets = parsed?.sets ?? Array.from({ length: DEFAULT_SETS }, () => ({ reps: DEFAULT_REPS }));
    const read: ReadLine = { raw, name, exercise_id: match?.id ?? null, guess: match?.guess ?? false, sets };
    target.lines.push(read);
    bare = parsed ? null : read;
  }
  return withoutWeekdays(out.filter((r) => r.lines.length > 0));
}
