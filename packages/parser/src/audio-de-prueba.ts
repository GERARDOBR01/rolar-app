// Un MP4 con una pista de AAC como el que graba la app, hecho en memoria: el repo es público y no lleva audios. Solo para pruebas.

const RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];

const u16 = (n: number) => [(n >> 8) & 0xff, n & 0xff];
const u32 = (n: number) => [...u16(Math.floor(n / 65536)), ...u16(n % 65536)];
const box = (type: string, ...parts: number[][]): number[] => {
  const body = parts.flat();
  return [...u32(8 + body.length), ...[...type].map((c) => c.charCodeAt(0)), ...body];
};
const desc = (tag: number, ...parts: number[][]): number[] => {
  const body = parts.flat();
  // Con el largo en cuatro bytes, como lo escribe Android.
  return [tag, 0x80, 0x80, 0x80, body.length, ...body];
};
const zeros = (n: number) => Array<number>(n).fill(0);

export function aac(
  o: { frames?: number; rate?: number; says?: number; kind?: number; rateIndex?: number; tracks?: number; stsz?: number; fragment?: boolean; codec?: string; edits?: number[]; bytes?: number; before?: string; object?: number } = {},
): Uint8Array {
  const { frames = 50, rate = 44100, kind = 2, tracks = 1, stsz = 1, codec = 'mp4a' } = o;
  const config = (kind << 11) | ((o.rateIndex ?? RATES.indexOf(rate)) << 7) | (1 << 3);
  const esds = box('esds', zeros(4), desc(3, [0, 1, 0], desc(4, [o.object ?? 0x40, 0x15], zeros(11), desc(5, u16(config))), desc(6, [2])));
  const entry = box(codec, zeros(6), u16(1), zeros(8), u16(1), u16(16), zeros(4), u16(o.says ?? rate), u16(0), esds);
  const sizes = box('stsz', zeros(4), u32(0), u32(frames), Array.from({ length: frames }, () => u32(o.bytes ?? 6)).flat());
  const stbl = box('stbl', box('stsd', zeros(4), u32(o.before ? 2 : 1), o.before ? box(o.before, zeros(28)) : [], entry), ...Array.from({ length: stsz }, () => sizes));
  // Dónde empieza cada tramo de la lista de edición; -1 es una espera.
  const edits = o.edits ? box('edts', box('elst', zeros(4), u32(o.edits.length), ...o.edits.map((t) => [...u32(1000), ...(t < 0 ? [255, 255, 255, 255] : u32(t)), ...u32(65536)]))) : [];
  const trak = box('trak', edits, box('mdia', box('mdhd', zeros(24)), box('minf', stbl)));
  const moov = box('moov', box('mvhd', zeros(100)), ...Array.from({ length: tracks }, () => trak));
  // Seis bytes por cuadro: lo que pesa el silencio.
  const head = new Uint8Array([...box('ftyp', [...'M4A '].map((c) => c.charCodeAt(0)), zeros(4)), ...moov, ...(o.fragment ? box('moof', zeros(8)) : [])]);
  const mdat = new Uint8Array(8 + frames * 6);
  mdat.set([...u32(mdat.length), ...[...'mdat'].map((c) => c.charCodeAt(0))]);
  const out = new Uint8Array(head.length + mdat.length);
  out.set(head);
  out.set(mdat, head.length);
  return out;
}
