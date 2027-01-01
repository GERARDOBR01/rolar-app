// Dejar en tu rutina lo que le cambiaste a la hoja (decisión 0088). Se compara el borrador con la hoja como abrió y esa diferencia se
// aplica a la rutina entera: nunca se guarda la hoja encima, porque un día suave, corto o con dolor trae menos de lo que es tu rutina.
// Solo cuenta lo que cambiaste tú. Lo que entró o salió por un dolor, por gusto, por tiempo o por equipo es de hoy, y el peso y las
// repeticiones salen de tus sesiones. Puro: dónde se guarda lo decide la app.
import type { GymSet, Joint } from '@rolar/catalog';

import { JOINT, sessionFocus } from './body';
import { exerciseName } from './confirm';
import type { Draft } from './guided';
import { partsOf } from './panel';
import { isWork } from './sets';
import { groupOf, normalizeSupersets } from './supersets';
import { canonical, isFull, MAX_TEMPLATES, plainSet, putTemplate, sameRoutine, saveTemplate, templateFromLog, type Template } from './templates';

export type SheetChange =
  | { kind: 'add' | 'remove' | 'sets'; exercise_id: string }
  | { kind: 'swap'; exercise_id: string; was: string }
  | { kind: 'order' | 'superset' };

/** Las series de un ejercicio en un día fuerte (`planWith`), para no guardar las recortadas de hoy. Sin ellas, las de la hoja. */
export type FullSets = Record<string, GymSet[]>;

type Exercise = Template['exercises'][number];

/** Si las series de hoy pueden venir recortadas: un día suave, una parte cargada, o una sesión vieja de la que ya no se sabe. */
const trimmed = (d: Draft, id: string) => d.source === 'guided' && (!!d.light || d.editing || partsOf(id).some((p) => d.care?.includes(p)));

/** Las series con que entra un ejercicio a una rutina: las de la hoja, o las completas si hoy venían recortadas y son más. */
function wholeSets(d: Draft, e: { exercise_id: string; sets: GymSet[] }, full: FullSets, cut = trimmed(d, e.exercise_id)): GymSet[] {
  const strong = full[e.exercise_id] ?? [];
  const work = (sets: GymSet[]) => sets.filter(isWork).length;
  return (cut && work(strong) > work(e.sets) ? strong : e.sets).map(plainSet);
}

/** Un ejercicio de la hoja de hoy que dice algo de tu rutina. */
interface Live {
  i: number;
  /** Su renglón en la hoja como abrió; null si lo agregaste. */
  row: number | null;
  place: number | null;
  swapped: boolean;
}

/** Las series de tu rutina con las que le sumaste o quitaste: las de más se copian de la última, las de menos salen del final. */
function resized(base: GymSet[], now: GymSet[]): GymSet[] {
  const fit = (mine: GymSet[], today: GymSet[]) => today.map((s, k) => mine[k] ?? mine.at(-1) ?? plainSet(s));
  const warm = (s: GymSet) => !isWork(s);
  return [...fit(base.filter(warm), now.filter(warm)), ...fit(base.filter(isWork), now.filter(isWork))];
}

/**
 * Qué le cambiaste a la hoja y cómo queda tu rutina con eso. Null si no se sabe o ya no aplica: sin hoja inicial (un borrador de antes),
 * o si la rutina cambió o se borró mientras entrenabas. Sin cambios, `changes` va vacío.
 */
export function sheetChanges(d: Draft, now: Template | undefined, full: FullSets = {}): { exercises: Exercise[]; changes: SheetChange[] } | null {
  const { opened, from } = d;
  if (!opened?.base || !from || !now || d.editing || now.id !== d.template || canonical(now.exercises) !== canonical(opened.base)) return null;
  // Sus superseries, numeradas por vecinos: así dos grupos nunca comparten número.
  const base = normalizeSupersets(now.exercises) as Exercise[];
  const rows = opened.rows;
  const list = d.log.exercises;

  let live = list.flatMap((e, i): Live[] => {
    const r = from[i] ?? null;
    const row = r === null ? null : rows[r]!;
    const did = !!d.done[i]?.some(Boolean) && e.sets.length > 0;
    // Lo de hoy no cuenta, y lo que agregaste y no hiciste tampoco. Un cambio que no hiciste deja el de siempre.
    if (row ? row.aside || row.place === undefined : !did) return [];
    return [{ i, row: r, place: row?.place ?? null, swapped: !!row && did && e.exercise_id !== row.exercise_id }];
  });
  const gone = new Set(rows.flatMap((r, k) => (r.place !== undefined && !r.aside && !from.includes(k) ? [r.place] : [])));
  const away = new Set(base.flatMap((_, k) => (gone.has(k) || live.some((l) => l.place === k) ? [] : [k])));
  const find = (places: Set<number>, id: string) => [...places].find((k) => base[k]!.exercise_id === id);
  live = live.flatMap((l): Live[] => {
    const id = list[l.i]!.exercise_id;
    if (l.place !== null && !l.swapped) return [l];
    // Ya es de tu rutina y solo no había entrado hoy: no entra dos veces.
    if (find(away, id) !== undefined) return l.place === null ? [] : [{ ...l, swapped: false }];
    // Lo quitaste y lo volviste a poner: es el mismo.
    const back = l.place === null ? find(gone, id) : undefined;
    if (back === undefined) return [l];
    gone.delete(back);
    return [{ ...l, place: back }];
  });

  const changes: SheetChange[] = [];
  const entry = (l: Live): Exercise => {
    const e = list[l.i]!;
    const id = e.exercise_id;
    if (l.place === null) {
      changes.push({ kind: 'add', exercise_id: id });
      return { exercise_id: id, sets: wholeSets(d, e, full) };
    }
    const mine = base[l.place]!;
    if (l.swapped) {
      changes.push({ kind: 'swap', exercise_id: id, was: mine.exercise_id });
      return { exercise_id: id, sets: wholeSets(d, e, full) };
    }
    // Si la hoja traía menos series que tu rutina, cuántas son no se sabe por lo de hoy.
    const row = l.row === null ? null : rows[l.row]!;
    if (!row || e.exercise_id !== row.exercise_id || row.sets !== mine.sets.length || !e.sets.length || e.sets.length === row.sets) return mine;
    changes.push({ kind: 'sets', exercise_id: id });
    return { ...mine, sets: resized(mine.sets, e.sets) };
  };

  // El orden: lo que moviste cambia de lugar entre sí; lo que hoy no entró se queda en el suyo.
  const placed = live.filter((l) => l.place !== null);
  const slots = placed.map((l) => l.place!).sort((a, b) => a - b);
  const moved = placed.some((l, k) => l.place !== slots[k]);
  if (moved) changes.push({ kind: 'order' });
  const out: { ex: Exercise; live: Live | null; group: string | undefined }[] = base.flatMap((ex, k) => {
    const at = slots.indexOf(k);
    const l = at < 0 ? null : placed[at]!;
    const group = (l ? base[l.place!]! : ex).superset_group;
    if (!l && gone.has(k)) {
      changes.push({ kind: 'remove', exercise_id: ex.exercise_id });
      return [];
    }
    return [{ ex: l ? entry(l) : ex, live: l, group: group === undefined ? undefined : `b${group}` }];
  });
  live.forEach((l, n) => {
    if (l.place !== null) return;
    const at = (x: Live | undefined) => out.findIndex((o) => o.live !== null && o.live === x);
    const item = { ex: entry(l), live: l, group: undefined };
    const next = live.slice(n + 1).find((x) => x.place !== null);
    // Al final de la hoja es al final de tu rutina, también de lo que hoy no entró.
    if (!next) out.push(item);
    else out.splice(n ? at(live[n - 1]) + 1 : at(next), 0, item);
  });

  // Las superseries: solo cambian las de quien cambió de pareja, sin contar a quien se fue o es de hoy.
  const mates = (l: Live, then: boolean): Live[] => {
    if (!then) return groupOf(list, l.i).flatMap((i) => live.filter((x) => x !== l && x.i === i));
    return l.row === null ? [] : groupOf(rows, l.row).flatMap((r) => live.filter((x) => x !== l && x.row === r));
  };
  const key = (ls: Live[]) => ls.map((l) => l.i).sort((a, b) => a - b).join();
  const taken = new Map<number, string>();
  let regrouped = false;
  for (const o of out) {
    if (!o.live || key(mates(o.live, true)) === key(mates(o.live, false))) continue;
    regrouped = true;
    const partners = mates(o.live, false);
    const g = list[o.live.i]!.superset_group;
    if (g === undefined || !partners.length) {
      o.group = undefined;
      continue;
    }
    if (!taken.has(g)) {
      const old = [o.live, ...partners].flatMap((l) => (l.place !== null && base[l.place]!.superset_group !== undefined ? [`b${base[l.place]!.superset_group}`] : []));
      taken.set(g, old.find((k) => ![...taken.values()].includes(k)) ?? `d${g}`);
    }
    o.group = taken.get(g)!;
  }
  // Mover uno ya lo saca de su superserie: es un solo cambio.
  if (regrouped && !moved) changes.push({ kind: 'superset' });

  const groups = [...new Set(out.map((o) => o.group))];
  const exercises = normalizeSupersets(
    out.map(({ ex: { superset_group: _, ...ex }, group }) => (group === undefined ? ex : { ...ex, superset_group: groups.indexOf(group) + 1 })),
  ) as Exercise[];
  if (!exercises.length) return null;
  return canonical(exercises) === canonical(base) ? { exercises: now.exercises, changes: [] } : { exercises, changes };
}

/** Tu lista con los cambios en su rutina, leída en ese momento. Si ya no aplica, la misma lista. */
export function keepChanges(list: Template[], d: Draft, full: FullSets, savedAt: string): Template[] {
  const t = list.find((x) => x.id === d.template);
  const kept = sheetChanges(d, t, full);
  if (!t || !kept?.changes.length) return list;
  const { exercises } = kept;
  // Su día se queda; solo si cambiaron los ejercicios sale de lo que trae ahora, como en el editor.
  const focus = sameRoutine([t], { exercises }) ? t.focus : (sessionFocus(exercises) ?? t.focus);
  return putTemplate(list, { ...t, focus, exercises, saved_at: savedAt });
}

/** «Deshacer» después de dejarlo: la rutina como estaba, si nadie la cambió desde entonces. Lo demás de la lista no se toca. */
export function undoKeep(list: Template[], was: Template, kept: Template): Template[] {
  return list.map((t) => (t.id === was.id && canonical(t.exercises) === canonical(kept.exercises) ? { ...t, exercises: was.exercises, focus: was.focus, saved_at: was.saved_at } : t));
}

const low = (id: string) => {
  const name = exerciseName(id);
  return name.charAt(0).toLowerCase() + name.slice(1);
};

const all = (parts: string[]): string => {
  const end = parts.at(-1)!;
  return parts.length < 2 ? end : `${parts.slice(0, -1).join(', ')} ${/^h?i(?!e)/i.test(end) ? 'e' : 'y'} ${end}`;
};

/**
 * «Agregaste curl con barra.», o «Cambiaste 3 cosas.» Lo que sale de tu rutina se dice siempre por su nombre, junto con lo demás:
 * «Agregaste 2 y quitaste press militar.» Un toque no debe borrar algo que no leíste.
 */
export function changesText(changes: SheetChange[]): string {
  const added = changes.flatMap((c) => (c.kind === 'add' ? [low(c.exercise_id)] : []));
  const removed = changes.flatMap((c) => (c.kind === 'remove' ? [low(c.exercise_id)] : []));
  const swapped = changes.flatMap((c) => (c.kind === 'swap' ? [`${low(c.was)} por ${low(c.exercise_id)}`] : []));
  const rest = changes.flatMap((c) => (c.kind === 'sets' ? [`las series de ${low(c.exercise_id)}`] : c.kind === 'order' ? ['el orden'] : c.kind === 'superset' ? ['una superserie'] : []));
  if (!changes.length) return '';
  if (changes.length > 1 && !removed.length && !swapped.length) return `Cambiaste ${changes.length} cosas.`;
  const said = [
    ...(added.length ? [`agregaste ${added.length > 1 ? added.length : added[0]}`] : []),
    ...(removed.length ? [`quitaste ${all(removed)}`] : []),
    ...swapped.map((x) => `cambiaste ${x}`),
    ...(rest.length ? [`cambiaste ${rest.length > 1 ? `${rest.length} cosas más` : rest[0]}`] : []),
  ];
  const text = all(said);
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}

/** Un ejercicio que salió de la hoja de hoy por un dolor o porque no te gusta, y el que entró (null, ninguno). */
export interface Swap {
  was: string;
  to: string | null;
  /** Ya habías hecho alguna serie: esas se quedan. */
  started: boolean;
}

/**
 * Qué pasó en la hoja de hoy: «Cambié sentadilla por puente de glúteo.» o «Sentadilla sale de hoy: no hay otro que no cargue la rodilla.»
 * `why`: la zona que acabas de decir; `pains` si te duelen varias; null si fue por gusto.
 */
export function swapsText(swaps: Swap[], why: Joint | 'pains' | null): string {
  const what = (s: Swap) => (s.started ? `lo que faltaba de ${low(s.was)}` : low(s.was));
  const upper = (t: string) => `${t.charAt(0).toUpperCase()}${t.slice(1)}`;
  const changed = swaps.flatMap((s) => (s.to ? [`${what(s)} por ${low(s.to)}`] : []));
  const out = swaps.filter((s) => !s.to).map(what);
  const reason = why === 'pains' ? 'que no cargue lo que te duele' : why ? `que no cargue ${JOINT[why].the}` : 'para hoy';
  return [
    ...(changed.length ? [`Cambié ${all(changed)}.`] : []),
    ...(out.length ? [`${upper(all(out))} ${out.length > 1 ? 'salen' : 'sale'} de hoy: no hay otro ${reason}.`] : []),
  ].join(' ');
}

/** El botón que va con esa línea. «Dejarlo» después de «quitaste…» se leería al revés. */
export function keepLabel(changes: SheetChange[], name: string): string {
  if (changes.length === 1 && changes[0]!.kind === 'remove') return `Quitarlo también de ${name}`;
  const alone = changes.length === 1 && changes[0]!.kind !== 'add' && changes[0]!.kind !== 'swap';
  return alone || changes.some((c) => c.kind === 'remove') ? `Dejarlo así en ${name}` : `Dejarlo en ${name}`;
}

/** Una hoja que armó Rolar y se puede guardar como tuya. La de una rutina tuya, aunque se haya borrado, no. */
export const isRolarSheet = (d: Draft): boolean => !!d.opened && !d.opened.base && !d.template && !d.editing;

/** Lo que pasó al guardar: entró, ya la tenías, o no cabe otra (`full`) y la lista queda igual. */
export interface SavedAs {
  list: Template[];
  saved: Template;
  had: boolean;
  full: boolean;
}

/**
 * «Guardar como rutina tuya», de una hoja de Rolar o de una sesión del Diario. Nunca toca una que ya tienes: si es la misma, lo dice
 * (`had`). Si no, entra una nueva fuera de tu plan, con sus series completas: también las de lo que dejaste a medias porque dolió. Si no
 * cabe, no entra y no se borra otra. Lo agregado que no hiciste no va. Null si no queda nada.
 */
export function keepAsNew(list: Template[], d: Draft, full: FullSets, opts: { id: string; savedAt: string }): SavedAs | null {
  const mine = d.log.exercises.flatMap((e, i) => {
    const r = d.from?.[i];
    if (d.from && r == null && !d.done[i]?.some(Boolean)) return [];
    const aside = r != null && !!d.opened?.rows[r]?.aside;
    return [e.sets.length ? { ...e, sets: wholeSets(d, e, full, aside || undefined) } : e];
  });
  const t = templateFromLog({ ...d.log, exercises: normalizeSupersets(mine) }, { id: opts.id, focus: d.focus, savedAt: opts.savedAt });
  if (!t) return null;
  const same = list.find((x) => x.id === t.id) ?? sameRoutine(list, t);
  if (same) return { list, saved: same, had: true, full: false };
  if (isFull(list)) return { list, saved: t, had: false, full: true };
  return { list: putTemplate(list, { ...t, source: 'mine', in_plan: false }), saved: t, had: false, full: false };
}

/**
 * «Guardar como rutina» en la lista. La que escribiste a mano actualiza la idéntica, como siempre; una guiada que corriges desde el Diario
 * pudo ser de un día suave, y nunca recorta la tuya.
 */
export function keepSession(list: Template[], d: Draft, full: FullSets, opts: { id: string; savedAt: string }): SavedAs | null {
  if (d.source !== 'manual') return keepAsNew(list, d, full, opts);
  const t = templateFromLog(d.log, { ...opts, focus: d.focus });
  if (!t) return null;
  const had = sameRoutine(list, t);
  if (!had && isFull(list)) return { list, saved: t, had: false, full: true };
  return { list: saveTemplate(list, t), saved: had ?? t, had: !!had, full: false };
}

export const FULL_LIST = `Ya tienes ${MAX_TEMPLATES} rutinas y no cabe otra. Borra una en Tus rutinas.`;
