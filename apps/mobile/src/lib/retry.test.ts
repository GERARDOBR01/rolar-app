import { describe, expect, it, vi } from 'vitest';

import { isOffline, isPermanentPgCode, isPermanentStatus, isReadRefused, TimeoutError, untilRead, wakeReads, withTimeout } from './retry';

describe('withTimeout', () => {
  it('deja pasar lo que responde a tiempo', async () => {
    await expect(withTimeout(Promise.resolve(3), 1_000, 'x')).resolves.toBe(3);
  });

  it('falla con un mensaje claro si no responde', async () => {
    vi.useFakeTimers();
    try {
      const p = withTimeout(new Promise(() => {}), 30_000, 'Guardar la sesión');
      const caught = p.catch((e: unknown) => e);
      await vi.advanceTimersByTimeAsync(30_000);
      const e = await caught;
      expect(e).toBeInstanceOf(TimeoutError);
      expect((e as Error).message).toBe('Guardar la sesión: no respondió en 30 s');
    } finally {
      vi.useRealTimers();
    }
  });

  it('deja pasar el error original', async () => {
    await expect(withTimeout(Promise.reject(new Error('sin red')), 1_000, 'x')).rejects.toThrow('sin red');
  });
});

describe('sin señal', () => {
  it('reconoce la red caída y el tiempo agotado, no los demás errores', () => {
    expect(isOffline(new Error('Failed to send a request to the Edge Function'))).toBe(true);
    expect(isOffline(new Error('TypeError: Network request failed'))).toBe(true);
    expect(isOffline(new Error('Failed to fetch'))).toBe(true);
    expect(isOffline(new TimeoutError('Mandar a la nube: no respondió en 20 s'))).toBe(true);
    expect(isOffline(new Error('duplicate key value'))).toBe(false);
    expect(isOffline(new Error('500'))).toBe(false);
  });
});

describe('qué errores no tienen arreglo', () => {
  it('HTTP: datos malos o algo que no existe sí; token vencido, saturación o caída no', () => {
    expect([400, 404, 413, 415, 422].every(isPermanentStatus)).toBe(true);
    expect([401, 403, 408, 429, 500, 502, 503, undefined].some(isPermanentStatus)).toBe(false);
  });

  it('Postgres: datos inválidos y reglas violadas sí; función que aún no existe no', () => {
    expect(isPermanentPgCode('22P02')).toBe(true);
    expect(isPermanentPgCode('23514')).toBe(true);
    expect(isPermanentPgCode('PGRST202')).toBe(false);
    expect(isPermanentPgCode(undefined)).toBe(false);
  });
});

it('leer sin permiso no se repite; sin señal, sí', () => {
  expect(isReadRefused('42501')).toBe(true);
  expect(isReadRefused('22P02')).toBe(true);
  expect(isReadRefused('')).toBe(false);
  expect(isReadRefused(undefined)).toBe(false);
});

describe('untilRead', () => {
  const run = async (answers: (boolean | Error)[], ms: number, stopAt?: number) => {
    vi.useFakeTimers();
    try {
      let calls = 0;
      const stop = untilRead(async () => {
        const a = answers[calls++] ?? true;
        if (a instanceof Error) throw a;
        return a;
      });
      if (stopAt !== undefined) {
        await vi.advanceTimersByTimeAsync(stopAt);
        stop();
      }
      await vi.advanceTimersByTimeAsync(ms);
      stop();
      return calls;
    } finally {
      vi.useRealTimers();
    }
  };
  it('si sale a la primera, no repite', async () => expect(await run([true], 600_000)).toBe(1));
  it('si falla o truena, vuelve a leer hasta que sale, y ahí para', async () => expect(await run([false, new Error('sin red'), false, true], 600_000)).toBe(4));
  it('no insiste de más: a los 19 segundos lleva dos lecturas', async () => expect(await run([false, false, false], 19_000)).toBe(2));
  it('en una hora sin suerte lee pocas veces', async () => expect(await run(Array<boolean>(100).fill(false), 3_600_000)).toBeLessThan(25));
  it('al cerrar sesión, deja de leer', async () => expect(await run([false, false, false], 600_000, 6_000)).toBe(2));

  describe('al volver a la app', () => {
    const after = async (f: (reads: { n: number; ok: boolean }) => Promise<void>) => {
      vi.useFakeTimers();
      const reads = { n: 0, ok: false };
      const stop = untilRead(async () => {
        reads.n++;
        return reads.ok;
      });
      try {
        // Lleva rato sin señal: ya lee cada diez minutos.
        await vi.advanceTimersByTimeAsync(60 * 60_000);
        await f(reads);
      } finally {
        stop();
        vi.useRealTimers();
      }
    };
    it('lee de una vez, sin esperar los diez minutos', () =>
      after(async (reads) => {
        const before = reads.n;
        reads.ok = true;
        wakeReads();
        await vi.advanceTimersByTimeAsync(1);
        expect(reads.n).toBe(before + 1);
      }));
    it('si todavía no hay señal, insiste pronto otra vez, y con un solo reloj', () =>
      after(async (reads) => {
        const before = reads.n;
        wakeReads();
        await vi.advanceTimersByTimeAsync(6_000);
        expect(reads.n).toBe(before + 2);
      }));
    it('lo que ya salió no se vuelve a leer', () =>
      after(async (reads) => {
        reads.ok = true;
        wakeReads();
        await vi.advanceTimersByTimeAsync(1);
        const done = reads.n;
        wakeReads();
        await vi.advanceTimersByTimeAsync(3_600_000);
        expect(reads.n).toBe(done);
      }));
    it('a media lectura no hace dos a la vez: la siguiente va enseguida', async () => {
      vi.useFakeTimers();
      try {
        let n = 0;
        let end: (v: boolean) => void = () => {};
        const stop = untilRead(() => {
          n++;
          return new Promise((r) => (end = r));
        });
        wakeReads();
        expect(n).toBe(1);
        end(false);
        await vi.advanceTimersByTimeAsync(1);
        expect(n).toBe(2);
        stop();
      } finally {
        vi.useRealTimers();
      }
    });
  });
});
