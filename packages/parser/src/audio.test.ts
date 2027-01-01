import { describe, expect, it } from 'vitest';

import { audioSeconds } from './audio';
import { MAX_AUDIO_SECONDS } from './edge';
import { aac } from './audio-de-prueba';

const seconds = (o?: Parameters<typeof aac>[0]) => audioSeconds(aac(o));

describe('cuánto dura un audio', () => {
  it('cuenta los cuadros: cinco minutos a 44.1 kHz', () => {
    expect(seconds({ frames: Math.round((300 * 44100) / 1024) })).toBeCloseTo(300, 1);
  });

  it('dos horas de silencio pesan poco, y se ven', () => {
    const file = aac({ frames: 56_250, rate: 8000 });
    expect(file.byteLength).toBeLessThan(1_000_000);
    expect(audioSeconds(file)).toBe(7200);
    expect(audioSeconds(file)!).toBeGreaterThan(MAX_AUDIO_SECONDS);
  });

  it('no le cree a lo que el archivo dice de sí mismo', () => {
    // `mvhd` dice que dura cero y `mp4a` dice 48 kHz; el decodificador oye los cuadros, a 8 kHz.
    expect(seconds({ frames: 10_000, rate: 8000, says: 48000 })).toBe(1280);
  });

  it('lo que no graba la app no se mide, y entonces no pasa', () => {
    expect(seconds({ kind: 5 }), 'HE-AAC').toBeNull();
    expect(seconds({ tracks: 2 }), 'dos pistas').toBeNull();
    expect(seconds({ fragment: true }), 'por fragmentos').toBeNull();
    expect(seconds({ stsz: 2 }), 'dos listas de cuadros').toBeNull();
    expect(seconds({ codec: 'Opus' }), 'otro códec').toBeNull();
    expect(seconds({ rateIndex: 15 }), 'una velocidad escrita a mano').toBeNull();
    expect(seconds({ before: 'fLaC' }), 'otro códec antes').toBeNull();
    expect(seconds({ object: 0x6b }), 'MP3 con nombre de AAC').toBeNull();
    expect(seconds({ bytes: 1537 }), 'varios cuadros pegados').toBeNull();
    expect(seconds({ bytes: 1536 })).toBe(seconds());
  });

  it('un archivo que pide tocar lo mismo muchas veces tampoco', () => {
    expect(seconds({ edits: [1024] })).toBe(seconds());
    expect(seconds({ edits: [-1, 1024] }), 'una espera y el audio').toBe(seconds());
    expect(seconds({ edits: [0, 0, 0] })).toBeNull();
  });

  it('basura, vacío o cortado a la mitad: null, sin tronar', () => {
    const good = aac({});
    expect(audioSeconds(new Uint8Array())).toBeNull();
    expect(audioSeconds(new Uint8Array([1, 2, 3]))).toBeNull();
    expect(audioSeconds(new TextEncoder().encode('OggS'.repeat(50)))).toBeNull();
    for (let n = 0; n < good.byteLength; n++) expect(audioSeconds(good.slice(0, n)), `${n} bytes`).toBeNull();
    // Un byte cambiado a la vez: nunca lanza un error.
    for (let i = 0; i < 600; i++) for (const b of [0, 1, 127, 255]) expect(() => audioSeconds(good.map((x, j) => (j === i ? b : x)))).not.toThrow();
  });

  it('sirve aunque el audio sea un pedazo de otra memoria', () => {
    const good = aac({ frames: 100 });
    const big = new Uint8Array(good.byteLength + 7);
    big.set(good, 7);
    expect(audioSeconds(big.subarray(7))).toBe(audioSeconds(good));
  });
});
