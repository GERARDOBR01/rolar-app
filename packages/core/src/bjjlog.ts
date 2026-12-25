// La bitácora del jiu jitsu: qué se trabajó, con quién, las rolas (cuántas, con qué finalizaste y con qué te
// finalizaron), una nota y lo que te falta mejorar. Se guarda como texto en `bjj_sessions.note`, que ya existe en la
// nube: se lee bien tal cual (en Diario o en la base) y se vuelve a separar para corregirlo.
//   «Se trabajó: guardia cerrada, raspados.
//    Con: Ana, Luis.
//    Intención: retener la guardia (la trabajé).
//    Con kimono.
//    Rolas: 5.
//    Finalicé con: triángulo, kimura.
//    Me finalizaron con: mataleón.
//    Me costó salir de la montada.
//    Para la próxima: salir de la montada con el puente.»
// Lo de «Para la próxima» vuelve a salir en Hoy el día antes de tu siguiente clase y ese mismo día, como tu intención (intention.ts).
import { dateOf, newestFirst, type Activity } from './activity';
import { addDays, daysBetween } from './dates';

/** Lo de todos los días en una clase. Texto libre en la nota para lo demás. */
export const BJJ_TOPICS = [
  'derribos',
  'guardia cerrada',
  'media guardia',
  'guardia abierta',
  'pasajes',
  'raspados',
  'control lateral',
  'montada',
  'espalda',
  'escapes',
  'sumisiones',
  'llaves de pierna',
] as const;

/** Las finalizaciones de todos los días, con el nombre con que se dicen en el tapete. */
export const SUBMISSIONS = [
  'mataleón',
  'triángulo',
  'armbar',
  'kimura',
  'americana',
  'guillotina',
  'estrangulación de solapa',
  'ezequiel',
  "d'arce",
  'omoplata',
  'llave de tobillo',
  'heel hook',
] as const;
export type Submission = (typeof SUBMISSIONS)[number];

export interface BjjLog {
  topics: string[];
  /** Con quién, separado por comas. */
  partners: string;
  text: string;
  /** Lo que te falta mejorar, en una línea. */
  next: string;
  /** Cuántas rolas (rondas de sparring). Null si no lo dijiste. */
  rolls?: number | null;
  /** Con qué finalizaste, de SUBMISSIONS. */
  subs?: string[];
  /** Con qué te finalizaron, de SUBMISSIONS. */
  tapped?: string[];
  /** Tu intención de esa clase y si la trabajaste. Null si no lo dijiste. */
  intent?: { text: string; worked: boolean } | null;
  /** Con kimono (true) o sin (false). Null si no lo dijiste. */
  gi?: boolean | null;
}

const TOPICS = 'Se trabajó: ';
const WITH = 'Con: ';
const NEXT = 'Para la próxima: ';
const INTENT = 'Intención: ';
const WORKED = 'la trabajé';
const NOT_WORKED = 'no la trabajé';
const GI = 'Con kimono.';
const NO_GI = 'Sin kimono.';
const ROLLS = 'Rolas: ';
const SUBS = 'Finalicé con: ';
const TAPPED = 'Me finalizaron con: ';
/** Solo las finalizaciones conocidas, en el orden de SUBMISSIONS. */
const knownSubs = (xs: string[]) => SUBMISSIONS.filter((x) => xs.includes(x));
const strip = (s: string) => s.trim().replace(/\.$/, '').trim();
/** Una sola línea: lo de la próxima se lee de un vistazo en Hoy. */
const oneLine = (s: string) => strip(s.replace(/\s+/g, ' '));

/** El texto que se guarda, o null si no hay nada. */
export function composeBjjNote(log: BjjLog): string | null {
  const lines: string[] = [];
  const topics = BJJ_TOPICS.filter((t) => log.topics.includes(t));
  if (topics.length) lines.push(`${TOPICS}${topics.join(', ')}.`);
  const partners = log.partners
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (partners.length) lines.push(`${WITH}${partners.join(', ')}.`);
  if (log.intent?.text) lines.push(`${INTENT}${oneLine(log.intent.text)} (${log.intent.worked ? WORKED : NOT_WORKED}).`);
  if (log.gi !== null && log.gi !== undefined) lines.push(log.gi ? GI : NO_GI);
  if (log.rolls && log.rolls > 0) lines.push(`${ROLLS}${Math.round(log.rolls)}.`);
  const subs = knownSubs(log.subs ?? []);
  if (subs.length) lines.push(`${SUBS}${subs.join(', ')}.`);
  const tapped = knownSubs(log.tapped ?? []);
  if (tapped.length) lines.push(`${TAPPED}${tapped.join(', ')}.`);
  const text = log.text.trim();
  if (text) lines.push(text);
  const next = oneLine(log.next);
  if (next) lines.push(`${NEXT}${next}${/[.!?]$/.test(next) ? '' : '.'}`);
  return lines.length ? lines.join('\n') : null;
}

/** Una lista de finalizaciones, si todas son conocidas; si no, la línea se queda como texto. */
function subsOf(line: string): string[] | null {
  const xs = strip(line)
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  return xs.length && xs.every((t) => (SUBMISSIONS as readonly string[]).includes(t)) ? xs : null;
}

/** Al revés: para abrir una nota y corregirla. Lo que no tiene forma conocida queda como texto. */
export function parseBjjNote(note: string | null | undefined): Required<BjjLog> {
  const out: Required<BjjLog> = { topics: [], partners: '', text: '', next: '', rolls: null, subs: [], tapped: [], gi: null, intent: null };
  const rest: string[] = [];
  for (const line of (note ?? '').split('\n')) {
    if (line.startsWith(TOPICS) && !out.topics.length) {
      const topics = strip(line.slice(TOPICS.length)).split(',').map((t) => t.trim());
      if (topics.every((t) => (BJJ_TOPICS as readonly string[]).includes(t))) {
        out.topics = topics;
        continue;
      }
    }
    if (out.gi === null && (line === GI || line === NO_GI)) {
      out.gi = line === GI;
      continue;
    }
    const intent = line.startsWith(INTENT) && !out.intent ? /^(.+) \((no )?la trabajé\)\.$/.exec(line.slice(INTENT.length)) : null;
    if (intent) {
      out.intent = { text: intent[1]!, worked: !intent[2] };
      continue;
    }
    if (line.startsWith(WITH) && !out.partners) {
      out.partners = strip(line.slice(WITH.length));
      continue;
    }
    if (line.startsWith(ROLLS) && out.rolls === null) {
      const n = Number(strip(line.slice(ROLLS.length)));
      if (Number.isInteger(n) && n > 0) {
        out.rolls = n;
        continue;
      }
    }
    const subs = line.startsWith(SUBS) && !out.subs.length ? subsOf(line.slice(SUBS.length)) : null;
    if (subs) {
      out.subs = subs;
      continue;
    }
    const tapped = line.startsWith(TAPPED) && !out.tapped.length ? subsOf(line.slice(TAPPED.length)) : null;
    if (tapped) {
      out.tapped = tapped;
      continue;
    }
    if (line.startsWith(NEXT) && !out.next) {
      out.next = strip(line.slice(NEXT.length));
      continue;
    }
    rest.push(line);
  }
  out.text = rest.join('\n').trim();
  return out;
}

/** Hasta cuándo vale lo de «Para la próxima»: después de seis semanas ya no es la próxima. */
export const HOMEWORK_DAYS = 42;

/**
 * Lo que dijiste que te falta mejorar: el «Para la próxima» de tu última clase que lo diga, de hoy o antes.
 * Una clase nueva sin «Para la próxima» no lo borra: sigue pendiente hasta que escribas otro o digas que lo trabajaste.
 */
export function matHomework(activities: Activity[], today: string): { text: string; date: string } | null {
  const worked = new Set<string>();
  for (const a of newestFirst(activities)) {
    if (a.type !== 'bjj') continue;
    const date = dateOf(a);
    if (date > today) continue;
    if (daysBetween(date, today) > HOMEWORK_DAYS) return null;
    const { next, intent } = parseBjjNote(a.note);
    if (next) return worked.has(next.toLowerCase()) ? null : { text: next, date };
    if (intent?.worked) worked.add(intent.text.toLowerCase());
  }
  return null;
}

/** Lo de tus rolas en un tiempo: clases, rolas, finalizaciones (las tuyas y las que te hicieron) y qué trabajaste. */
export interface RollStats {
  days: number;
  classes: number;
  rolls: number;
  /** Clases con kimono y sin kimono, de las que lo dijiste. */
  gi: number;
  noGi: number;
  /** Clases en que dijiste con qué finalizaste o te finalizaron: sin ellas, los conteos de abajo no dicen mucho. */
  logged: number;
  /** Cada finalización con en cuántas clases salió, de más a menos. */
  subs: [string, number][];
  tapped: [string, number][];
  topics: [string, number][];
}

const ranked = (counts: Map<string, number>): [string, number][] =>
  [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

/** Tus rolas de los últimos `days` días (8 semanas, si no se dice). */
export function rollStats(activities: Activity[], today: string, days = 56): RollStats {
  const from = addDays(today, -(days - 1));
  const subs = new Map<string, number>();
  const tapped = new Map<string, number>();
  const topics = new Map<string, number>();
  let classes = 0;
  let rolls = 0;
  let logged = 0;
  let gi = 0;
  let noGi = 0;
  for (const a of activities) {
    if (a.type !== 'bjj') continue;
    const date = dateOf(a);
    if (date < from || date > today) continue;
    classes++;
    const log = parseBjjNote(a.note);
    rolls += log.rolls ?? 0;
    if (log.gi === true) gi++;
    if (log.gi === false) noGi++;
    if (log.subs.length || log.tapped.length) logged++;
    for (const x of log.subs) subs.set(x, (subs.get(x) ?? 0) + 1);
    for (const x of log.tapped) tapped.set(x, (tapped.get(x) ?? 0) + 1);
    for (const t of log.topics) topics.set(t, (topics.get(t) ?? 0) + 1);
  }
  return { days, classes, rolls, gi, noGi, logged, subs: ranked(subs), tapped: ranked(tapped), topics: ranked(topics) };
}

/** Qué trabajar para que una finalización te deje de salir en contra. Es criterio nuestro, no de un estudio. */
const DEFENSE: Partial<Record<Submission, string>> = {
  mataleón: 'la defensa de espalda',
  'estrangulación de solapa': 'los escapes',
  americana: 'los escapes',
  kimura: 'los escapes',
  ezequiel: 'los escapes',
  armbar: 'los escapes',
  triángulo: 'la postura en la guardia',
  omoplata: 'la postura en la guardia',
  guillotina: 'la entrada a los derribos',
  "d'arce": 'la media guardia',
  'llave de tobillo': 'la defensa de piernas',
  'heel hook': 'la defensa de piernas',
};

const inClasses = (n: number) => `${n} ${n === 1 ? 'clase' : 'clases'}`;

/** Con cuántas clases con finalizaciones anotadas ya se puede decir algo. */
export const INSIGHT_CLASSES = 3;

/**
 * Una frase con lo que dicen tus rolas: lo que más te sale, lo que más te hacen y qué trabajar. Null si todavía no hay con
 * qué. Lo que pasó una sola vez no es costumbre: no se dice.
 */
export function rollInsight(stats: RollStats): { text: string; work: string | null } | null {
  if (stats.logged < INSIGHT_CLASSES) return null;
  const often = (x: [string, number] | undefined) => (x && x[1] >= 2 ? x : null);
  const mine = often(stats.subs[0]);
  const theirs = often(stats.tapped[0]);
  if (!mine && !theirs) return null;
  const parts: string[] = [];
  if (mine) parts.push(`Lo que más te sale es ${mine[0]} (${inClasses(mine[1])})`);
  if (theirs) parts.push(`${mine ? 'y lo' : 'Lo'} que más te hacen, ${theirs[0]} (${inClasses(theirs[1])})`);
  return { text: `${parts.join(' ')}.`, work: theirs ? (DEFENSE[theirs[0] as Submission] ?? null) : null };
}
