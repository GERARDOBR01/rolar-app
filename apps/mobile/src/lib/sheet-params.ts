// La opción de Hoy viaja a Entreno por la ruta (decisión 0086). Se escribe y se lee solo aquí, para que Hoy, «Cambiar el día» y la hoja no se
// separen. Puro: un enlace puede traer cualquier cosa, y lo que no se conoce se ignora.
import { PARTS, type DayOption, type Focus, type Part } from '@rolar/core';

type Text = string | string[];
export type SheetParams = { focus?: string; todo?: string; suave?: string; sube?: string; quita?: string; tapete?: string; n?: string; rutina?: string; cuida?: string };
export type SheetOption = Omit<DayOption, 'title' | 'reasons'>;

const FOCI = ['push', 'pull', 'legs'];

/** La opción, como parámetros de /entreno. */
export const sessionParams = (o: DayOption): SheetParams => ({
  ...(o.template ? { rutina: o.template } : {}),
  // Con su día: si la rutina ya no está en el teléfono, sale la de ese día en vez de una hoja vacía.
  focus: o.focus ?? 'push',
  ...(o.whole ? { todo: '1' } : {}),
  suave: o.kind === 'light' ? '1' : '0',
  ...(o.grow ? { sube: '1' } : {}),
  ...(o.trim ? { quita: 'tercio' } : {}),
  ...(o.matwork ? { tapete: '1' } : {}),
  ...(o.size ? { n: String(o.size) } : {}),
  // Siempre, aunque no haya nada: si falta, es una ruta de antes y se calcula al abrir.
  cuida: o.care?.join(',') || 'nada',
});

const one = (v: Text | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Y de vuelta. Null si la ruta no dice ni rutina ni día. `care` sin definir es «no se sabe» (hay que calcularlo); vacío, nada cargado.
 * Una rutina sin día la abriste tú desde Tus rutinas: sale como la escribiste.
 */
export function optionOf(params: { [K in keyof SheetParams]?: Text }): SheetOption | null {
  const p = Object.fromEntries(Object.entries(params).map(([k, v]) => [k, one(v)])) as SheetParams;
  const focus = p.focus && FOCI.includes(p.focus) ? (p.focus as Focus) : null;
  if (!focus && !p.rutina) return null;
  const care: Part[] | undefined = p.cuida === undefined ? (focus ? undefined : []) : PARTS.filter((x) => p.cuida!.split(',').includes(x));
  const size = Math.floor(Number(p.n));
  return {
    kind: p.suave === '1' ? 'light' : 'train',
    focus,
    ...(p.rutina ? { template: p.rutina } : {}),
    ...(p.todo === '1' ? { whole: true as const } : {}),
    ...(p.sube === '1' ? { grow: true as const } : {}),
    ...(p.quita === 'tercio' ? { trim: 'third' as const } : {}),
    ...(p.tapete === '1' ? { matwork: true as const } : {}),
    ...(size >= 1 ? { size } : {}),
    ...(care ? { care } : {}),
  };
}
