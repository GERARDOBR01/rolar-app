// «No me tocaba»: cuando Hoy se equivoca, lo dices con un toque (decisión 0044). Pasa una de dos cosas: el día se acomoda en
// ese momento y queda anotado qué propuso y por qué, para afinar las reglas con casos reales.
// Solo una cosa se aprende sola: si dices dos veces en cuatro semanas que fue muy largo (o muy corto), sale un ejercicio
// menos (o más). Lo demás no: una regla no cambia por un mal día, y lo que duele nunca se salta.
import { WHOLE_TITLE, type Focus } from './body';
import { addDays } from './dates';
import { effortOf, type DayOption, type Effort } from './recommend';

export const MISSES = ['heavy', 'easy', 'other_day', 'long', 'short'] as const;
export type MissKind = (typeof MISSES)[number];

export interface Miss {
  /** El día en que lo dijiste, YYYY-MM-DD. */
  day: string;
  kind: MissKind;
  /** Lo que Hoy proponía: con esto se revisa después. */
  focus: Focus | null;
  title: string;
  intensity: DayOption['kind'];
  reasons: string[];
  /** Si iba normal, que se guarda como `light` (decisión 0086). Falta en las de antes. */
  effort?: Effort;
}

/** Cuántas se guardan: medio año de sobra para revisarlas. */
export const MAX_MISSES = 60;
const LEARN_DAYS = 28;
const LEARN_TIMES = 2;

export const MISS_NAME: Record<MissKind, string> = {
  heavy: 'Era mucho para hoy',
  easy: 'Era muy poco',
  other_day: 'No tocaba esto',
  long: 'Muy largo',
  short: 'Muy corto',
};

/** Lo que se puede decir de una opción. En descanso, solo que no tocaba; y el largo de una rutina tuya lo decides tú. */
export function missesFor(o: DayOption): MissKind[] {
  if (!o.focus) return ['other_day'];
  const effort = effortOf(o);
  const load: MissKind[] = effort === 'strong' ? ['heavy'] : effort === 'light' ? ['easy'] : ['heavy', 'easy'];
  return o.template ? [...load, 'other_day'] : [...load, 'other_day', 'long', 'short'];
}

export const missOf = (o: DayOption, kind: MissKind, day: string): Miss => ({ day, kind, focus: o.focus, title: o.title, intensity: o.kind, reasons: o.reasons, ...(o.focus && effortOf(o) === 'normal' ? { effort: 'normal' as const } : {}) });

/** La nueva al frente. La misma queja del mismo día y la misma opción no se repite, y lo contrario la reemplaza. */
export function addMiss(list: Miss[], m: Miss): Miss[] {
  const opposite: Partial<Record<MissKind, MissKind>> = { heavy: 'easy', easy: 'heavy', long: 'short', short: 'long' };
  return [m, ...list.filter((x) => !(x.day === m.day && x.focus === m.focus && (x.kind === m.kind || x.kind === opposite[m.kind])))].slice(0, MAX_MISSES);
}

/**
 * El día con lo que dijiste hoy encima. Era mucho: esa opción va suave. Era poco: van todas las series, pero no sube de peso ni va al fallo (puede haber clase mañana).
 * No tocaba: se va al final. El largo se acomoda al armar la rutina (`sizeNudge`).
 */
export function withMisses(options: DayOption[], misses: Miss[], today: string): DayOption[] {
  const now = misses.filter((m) => m.day === today);
  if (!now.length) return options;
  const said = (o: DayOption, kind: MissKind) => now.some((m) => m.kind === kind && m.focus === o.focus && (m.title === WHOLE_TITLE) === !!o.whole);
  const say = (o: DayOption, line: string): string[] => {
    const pain = o.reasons.filter((r) => r.startsWith('Sin ejercicios que carguen') || r.startsWith('Lo que carga'));
    return [...pain, line].slice(0, 2);
  };
  const changed = options.map((o): DayOption => {
    if (!o.focus) return o;
    const { grow: _g, trim: _t, matwork: _m, ...rest } = o;
    if (said(o, 'heavy') && effortOf(o) !== 'light') return { ...rest, kind: 'light', reasons: say(o, 'Dijiste que era mucho: hoy va suave.') };
    if (said(o, 'easy') && o.kind === 'light') return { ...rest, kind: 'train', trim: 'third', reasons: say(o, 'Dijiste que era poco: hoy va completo.') };
    if (!o.template && said(o, 'long')) return { ...o, reasons: say(o, 'Dijiste que era muy largo: hoy va más corto.') };
    if (!o.template && said(o, 'short')) return { ...o, reasons: say(o, 'Dijiste que era muy corto: hoy va un ejercicio más, si cabe.') };
    return o;
  });
  return [...changed.filter((o) => !said(o, 'other_day')), ...changed.filter((o) => said(o, 'other_day'))];
}

/** Un ejercicio más o menos: lo que dijiste hoy, o lo que se repitió en cuatro semanas. */
export function sizeNudge(misses: Miss[], today: string, focus: Focus | null = null): -1 | 0 | 1 {
  const saidToday = misses.find((m) => m.day === today && m.focus === focus && (m.kind === 'long' || m.kind === 'short'));
  if (saidToday) return saidToday.kind === 'long' ? -1 : 1;
  const from = addDays(today, -LEARN_DAYS);
  const recent = misses.filter((m) => m.day >= from && m.day <= today);
  const net = recent.filter((m) => m.kind === 'short').length - recent.filter((m) => m.kind === 'long').length;
  return net >= LEARN_TIMES ? 1 : net <= -LEARN_TIMES ? -1 : 0;
}

const KIND: Record<DayOption['kind'], string> = { train: 'fuerte', light: 'suave', rest: 'descanso' };

/** Lo anotado como texto, para mandarlo a quien afina las reglas. Sin nombre ni datos de la cuenta. */
export function missesText(list: Miss[]): string {
  return ['Rolar: lo que no me tocaba', ...list.map((m) => `${m.day}. ${MISS_NAME[m.kind]}. Proponía: ${m.title}${m.focus ? ` (${m.effort === 'normal' ? 'normal' : KIND[m.intensity]})` : ''}. Porque: ${m.reasons.join(' ')}`)].join('\n');
}
