import { describe as group, expect, it, vi } from 'vitest';

import { PermanentError } from './retry';
import { advance, backoffMs, describe, isDue, MAX_ATTEMPTS, retry, STEP_TIMEOUT_MS, storagePath, type StepDeps, type Upload } from './upload-steps';

const BASE: Upload = {
  id: 'rec-1',
  user_id: 'user-1',
  file_uri: 'file:///doc/grabaciones/rec-1.m4a',
  mime: 'audio/mp4',
  duration_s: 42,
  recorded_at: '2026-11-11T10:00:00.000Z',
  step: 'upload',
  parse_id: null,
  attempts: 0,
  last_error: null,
  next_try_at: 0,
  failed_at: null,
  created_at: 0,
};

function deps(over: Partial<StepDeps> = {}) {
  const calls: string[] = [];
  const d: StepDeps = {
    readAudio: async () => {
      calls.push('read');
      return new ArrayBuffer(10);
    },
    uploadAudio: async (path) => {
      calls.push(`upload ${path}`);
      return 'ok';
    },
    insertRecording: async (row) => {
      calls.push(`record ${row.storage_path}`);
      return 'ok';
    },
    parse: async (id) => {
      calls.push(`parse ${id}`);
      return { id: 'parse-1' };
    },
    ...over,
  };
  return { d, calls };
}

const fail = (msg: string) => async () => {
  throw new Error(msg);
};

group('advance', () => {
  it('hace los tres pasos y termina', async () => {
    const { d, calls } = deps();
    const r = await advance(BASE, d);
    expect(r).toMatchObject({ step: 'done', parse_id: 'parse-1', last_error: null });
    expect(calls).toEqual(['read', 'upload user-1/rec-1.m4a', 'record user-1/rec-1.m4a', 'parse rec-1']);
  });

  it('si falla un paso, se queda ahí con el error y la hora del reintento', async () => {
    const { d } = deps({ parse: fail('sin red') });
    const r = await advance(BASE, d, () => 1_000);
    expect(r).toMatchObject({ step: 'parse', attempts: 1, last_error: 'sin red', next_try_at: 6_000 });
  });

  it('al reintentar no repite lo que ya hizo', async () => {
    const { d, calls } = deps();
    const r = await advance({ ...BASE, step: 'parse', attempts: 2, last_error: 'sin red' }, d);
    expect(calls).toEqual(['parse rec-1']);
    expect(r).toMatchObject({ step: 'done', last_error: null });
  });

  it('si el audio ya estaba subido o la fila ya existía, sigue adelante', async () => {
    const { d } = deps({ uploadAudio: async () => 'exists', insertRecording: async () => 'exists' });
    expect((await advance(BASE, d)).step).toBe('done');
  });

  it('un audio vacío en el teléfono no se sube y se deja de intentar', async () => {
    const { d, calls } = deps({ readAudio: async () => new ArrayBuffer(0) });
    const r = await advance(BASE, d, () => 7);
    expect(r).toMatchObject({ step: 'upload', failed_at: 7 });
    expect(calls).toEqual([]);
  });

  it('una llamada colgada vence y cuenta como intento fallido: la cola no se traba', async () => {
    vi.useFakeTimers();
    try {
      const { d } = deps({ parse: () => new Promise(() => {}) });
      const pending = advance({ ...BASE, step: 'parse' }, d, () => 0);
      await vi.advanceTimersByTimeAsync(STEP_TIMEOUT_MS.parse);
      const r = await pending;
      expect(r).toMatchObject({ step: 'parse', attempts: 1, failed_at: null });
      expect(r.last_error).toMatch(/no respondió en 120 s/);
    } finally {
      vi.useRealTimers();
    }
  });

  it('un error sin arreglo deja el audio guardado y deja de intentar', async () => {
    const { d } = deps({
      parse: async () => {
        throw new PermanentError('No existe esa grabación o no es tuya.');
      },
    });
    const r = await advance({ ...BASE, step: 'parse' }, d, () => 50);
    expect(r).toMatchObject({ step: 'parse', failed_at: 50, last_error: 'No existe esa grabación o no es tuya.' });
    expect(isDue(r, Number.MAX_SAFE_INTEGER)).toBe(false);
  });

  it('sin señal el audio nunca se rinde', async () => {
    const { d } = deps({ parse: fail('TypeError: Network request failed') });
    const r = await advance({ ...BASE, step: 'parse', attempts: MAX_ATTEMPTS + 3 }, d, () => 1);
    expect(r).toMatchObject({ failed_at: null, next_try_at: 60_001 });
  });

  it('después de muchos intentos fallidos deja de intentar', async () => {
    const { d } = deps({ parse: fail('500') });
    const almost = await advance({ ...BASE, step: 'parse', attempts: MAX_ATTEMPTS - 2 }, d, () => 1);
    expect(almost.failed_at).toBeNull();
    const last = await advance(almost, d, () => 2);
    expect(last.failed_at).toBe(2);
  });

  it('reintentar a mano empieza la cuenta de cero desde donde se quedó', async () => {
    const failed: Upload = { ...BASE, step: 'parse', attempts: MAX_ATTEMPTS, last_error: 'x', failed_at: 9, next_try_at: 99 };
    const again = retry(failed);
    expect(again).toMatchObject({ step: 'parse', attempts: 0, last_error: null, failed_at: null, next_try_at: 0 });
    expect(isDue(again, 0)).toBe(true);
  });
});

group('reintentos', () => {
  it('la espera crece y tiene tope', () => {
    expect([1, 2, 3, 4].map(backoffMs)).toEqual([5_000, 10_000, 20_000, 40_000]);
    expect(backoffMs(30)).toBe(600_000);
  });

  it('solo toca lo que no terminó y ya le toca', () => {
    expect(isDue(BASE, 0)).toBe(true);
    expect(isDue({ ...BASE, next_try_at: 10 }, 5)).toBe(false);
    expect(isDue({ ...BASE, step: 'done' }, 0)).toBe(false);
  });
});

group('describe y storagePath', () => {
  it('dice qué pasa en palabras', () => {
    expect(describe(BASE, 0)).toBe('Subiendo el audio…');
    expect(describe({ ...BASE, step: 'parse', last_error: 'sin red', next_try_at: 30_000 }, 0)).toBe(
      'Interpretando: falló (sin red). Reintento en 30 s.',
    );
    expect(describe({ ...BASE, last_error: 'El audio ya no está en el teléfono.', failed_at: 1 }, 0)).toBe(
      'No se pudo terminar: El audio ya no está en el teléfono.',
    );
  });

  it('la ruta va dentro de la carpeta del usuario, como exige RLS', () => {
    expect(storagePath(BASE)).toBe('user-1/rec-1.m4a');
    expect(storagePath({ ...BASE, mime: 'audio/webm' })).toBe('user-1/rec-1.webm');
  });
});

group('al abrir la app', () => {
  const u = (last_error: string | null) => ({ step: 'parse', failed_at: null, next_try_at: 60_000, last_error }) as unknown as Upload;
  it('lo que falló sin señal va ya', () => {
    expect(isDue(u('Network request failed'), 0)).toBe(false);
    expect(isDue(u('Network request failed'), 0, true)).toBe(true);
  });
  it('lo que tardó o falló en la nube espera su turno: no se le pide a la IA lo mismo cada vez que abres', () => {
    expect(isDue(u('Interpretar: no respondió en 90 s'), 0, true)).toBe(false);
    expect(isDue(u('503'), 0, true)).toBe(false);
  });
});
