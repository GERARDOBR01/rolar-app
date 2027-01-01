// Cuánto dura un audio de verdad, antes de mandarlo al oído. La cuota gratis de la IA se gasta por minuto y es de todos: sin esto, un
// archivo de 10 MB con muy mala calidad podía traer horas. No se le cree a lo que dice el archivo de sí mismo (`mvhd`, `stts` o
// la fila de `recordings`), porque lo escribe quien lo sube: se cuentan sus cuadros de AAC.
//
// Límite conocido: un archivo hecho a mano puede pegar varios cuadros de silencio en uno. Distinguirlo pide decodificar el audio. Por eso
// esto no es el único freno: hay un tope de gasto al día por persona y para todos, y lo que el oído cuente de más se cobra (edge.ts).
//
// Solo entiende lo que graba la app: un MP4 con una pista de AAC, sin fragmentos. Lo demás no se procesa.

/** Cada cuadro de AAC trae 1024 muestras (960 en una variante rara: cuenta de más, nunca de menos). */
const SAMPLES_PER_FRAME = 1024;
const RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
/** AAC-LC, el de la app. Los otros (HE-AAC) esconden más sonido por cuadro. */
const AAC_LC = 2;
const AAC_IN_MP4 = 0x40;
/** Lo más que pesa un cuadro de AAC por canal (6144 bits), con dos canales. Más que eso son varios cuadros pegados. */
const MAX_FRAME_BYTES = 2 * 768;

interface Box {
  type: string;
  from: number;
  to: number;
}

/** Las cajas que hay entre `from` y `to`. Null si alguna se sale: un archivo cortado o hecho a mano. */
function boxes(v: DataView, from: number, to: number): Box[] | null {
  const out: Box[] = [];
  let at = from;
  while (at < to) {
    if (at + 8 > to) return null;
    let size = v.getUint32(at);
    const type = String.fromCharCode(v.getUint8(at + 4), v.getUint8(at + 5), v.getUint8(at + 6), v.getUint8(at + 7));
    let head = 8;
    if (size === 1) {
      if (at + 16 > to) return null;
      size = v.getUint32(at + 8) * 2 ** 32 + v.getUint32(at + 12);
      head = 16;
    } else if (size === 0) size = to - at;
    if (size < head || at + size > to) return null;
    out.push({ type, from: at + head, to: at + size });
    at += size;
  }
  return out;
}

/** La única caja de ese tipo. Dos es un archivo armado para que cada quien lea una distinta. */
const only = (list: Box[] | null, type: string): Box | null => {
  const found = list?.filter((b) => b.type === type) ?? [];
  return found.length === 1 ? found[0]! : null;
};

const inside = (v: DataView, b: Box | null, skip = 0) => (b ? boxes(v, b.from + skip, b.to) : null);

/** Un descriptor de `esds`: su etiqueta y dónde va su contenido. El largo viene en grupos de 7 bits. */
function descriptor(v: DataView, at: number, to: number): { tag: number; from: number; to: number } | null {
  if (at + 2 > to) return null;
  const tag = v.getUint8(at++);
  let size = 0;
  for (let i = 0; ; i++) {
    if (i === 4 || at >= to) return null;
    const b = v.getUint8(at++);
    size = size * 128 + (b & 0x7f);
    if (!(b & 0x80)) break;
  }
  return at + size <= to ? { tag, from: at, to: at + size } : null;
}

/** Muestras por segundo, de la configuración que lee el decodificador (no de la caja `mp4a`, que puede decir otra cosa). */
function sampleRate(v: DataView, esds: Box): number | null {
  const es = descriptor(v, esds.from + 4, esds.to);
  if (es?.tag !== 3 || es.from + 3 > es.to) return null;
  // Sin dependencias ni dirección: así lo escriben los teléfonos.
  if (v.getUint8(es.from + 2) & 0xe0) return null;
  const config = descriptor(v, es.from + 3, es.to);
  if (config?.tag !== 4 || config.from + 13 > config.to) return null;
  // 0x40 es AAC: con otro tipo, el decodificador lee la misma pista como MP3 u otra cosa, con otra duración.
  if (v.getUint8(config.from) !== AAC_IN_MP4) return null;
  const info = descriptor(v, config.from + 13, config.to);
  if (info?.tag !== 5 || info.from + 2 > info.to) return null;
  const bits = v.getUint16(info.from);
  if (bits >> 11 !== AAC_LC) return null;
  return RATES[(bits >> 7) & 0xf] ?? null;
}

/** La lista de edición puede decir «toca esto otra vez», y el mismo cuadro se oiría mil veces. Un tramo es lo normal. */
function repeats(v: DataView, trak: Box[]): boolean {
  const edts = trak.filter((b) => b.type === 'edts');
  if (!edts.length) return false;
  const elst = edts.length === 1 ? only(inside(v, edts[0]!), 'elst') : null;
  if (!elst || elst.from + 8 > elst.to) return true;
  const long = v.getUint8(elst.from) === 1;
  const each = long ? 20 : 12;
  const n = v.getUint32(elst.from + 4);
  if (elst.from + 8 + n * each > elst.to) return true;
  let played = 0;
  // Un tramo que empieza en -1 es una espera: no toca nada.
  for (let i = 0; i < n; i++) if (v.getInt32(elst.from + 8 + i * each + (long ? 8 : 4)) !== -1) played++;
  return played > 1;
}

/** Los segundos que dura, o null si no es un audio como los que graba la app. */
export function audioSeconds(audio: Uint8Array): number | null {
  const v = new DataView(audio.buffer, audio.byteOffset, audio.byteLength);
  const top = boxes(v, 0, v.byteLength);
  if (!top || top[0]?.type !== 'ftyp' || !top.some((b) => b.type === 'mdat') || top.some((b) => b.type === 'moof')) return null;
  const moov = inside(v, only(top, 'moov'));
  if (!moov || moov.some((b) => b.type === 'mvex')) return null;
  const trak = inside(v, only(moov, 'trak'));
  if (!trak || repeats(v, trak)) return null;
  const minf = inside(v, only(inside(v, only(trak, 'mdia')), 'minf'));
  const stbl = inside(v, only(minf, 'stbl'));
  const stsd = only(stbl, 'stsd');
  const stsz = only(stbl, 'stsz');
  if (!stsd || !stsz || stsd.from + 8 > stsd.to || stsz.from + 12 > stsz.to) return null;
  // La caja `mp4a` lleva 28 bytes propios antes de las suyas.
  // Una sola forma de leer la pista: con dos, el decodificador puede usar la que aquí no se midió.
  const entries = inside(v, stsd, 8);
  if (v.getUint32(stsd.from + 4) !== 1 || entries?.length !== 1) return null;
  const mp4a = only(entries, 'mp4a');
  const esds = only(mp4a && mp4a.from + 28 <= mp4a.to ? inside(v, mp4a, 28) : null, 'esds');
  const rate = esds && sampleRate(v, esds);
  if (!rate) return null;
  const frames = v.getUint32(stsz.from + 8);
  const same = v.getUint32(stsz.from + 4);
  if (same > MAX_FRAME_BYTES || (!same && stsz.from + 12 + frames * 4 > stsz.to)) return null;
  if (!same) for (let i = 0; i < frames; i++) if (v.getUint32(stsz.from + 12 + i * 4) > MAX_FRAME_BYTES) return null;
  return (frames * SAMPLES_PER_FRAME) / rate;
}
