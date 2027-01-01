import { describe, expect, it } from 'vitest';

import { aac } from './audio-de-prueba';
import { INTERNAL } from './http';
import { ProviderError } from './types';
import { handleParseRecording, MAX_AUDIO_BYTES, MAX_AUDIO_SECONDS, MAX_PARSES_PER_DAY, PARSER_VERSION, voiceCost, type EdgeDeps, type ParseRow } from './edge';

const GOOD = { exercises: [{ exercise_id: 'bench_press', sets: [{ reps: 8, weight: 80, unit: 'kg' }] }] };
const REC = '6f1c2a3b-4d5e-4f60-8a71-92b3c4d5e6f7';
const OTHER = '00000000-0000-4000-8000-000000000000';

function deps(over: Partial<EdgeDeps> = {}): EdgeDeps & { inserted: ParseRow[]; prompts: string[] } {
  const inserted: ParseRow[] = [];
  const prompts: string[] = [];
  return {
    inserted,
    prompts,
    userFromToken: async (t) => (t === 'buen-token' ? { id: 'user-1' } : null),
    getRecording: async (id, userId) =>
      id === REC && userId === 'user-1' ? { id: REC, storage_path: 'user-1/a.m4a', mime: 'audio/m4a' } : null,
    existingParse: async () => null,
    download: async () => aac(),
    aliases: async () => [{ term: 'la polea', exercise_id: 'lat_pulldown' }],
    insertParse: async (row) => {
      inserted.push(row);
      return { id: 'parse-1', ...row };
    },
    ears: [
      {
        name: 'oido',
        async transcribe(_a, _m, o) {
          prompts.push(o.prompt);
          return 'press banca 80 kilos por 8';
        },
      },
    ],
    brains: [{ name: 'cerebro', parseText: async () => GOOD }],
    ...over,
  };
}

const post = (body: unknown, token: string | null = 'buen-token') =>
  new Request('https://x/functions/v1/parse-recording', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });

describe('handleParseRecording', () => {
  it('procesa la grabación y guarda la fila', async () => {
    const d = deps();
    const res = await handleParseRecording(post({ recording_id: REC }), d);
    expect(res.status).toBe(201);
    const row = (await res.json()) as Record<string, unknown>;
    expect(row.id).toBe('parse-1');
    expect(d.inserted).toHaveLength(1);
    expect(d.inserted[0]).toMatchObject({ recording_id: REC, user_id: 'user-1', parser_name: 'cerebro', errors: [] });
    expect(d.prompts[0]).toContain('la polea');
  });

  it('si ya se procesó con esta versión, devuelve esa fila sin gastar oído ni cerebro', async () => {
    const asked: string[] = [];
    const d = deps({
      existingParse: async (rec, user, version) => {
        asked.push(`${rec} ${user} ${version}`);
        return { id: 'parse-viejo' };
      },
    });
    const res = await handleParseRecording(post({ recording_id: REC }), d);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: 'parse-viejo' });
    expect(asked).toEqual([`${REC} user-1 ${PARSER_VERSION}`]);
    expect(d.prompts).toHaveLength(0);
    expect(d.inserted).toHaveLength(0);
  });

  it('con force: true reprocesa aunque ya exista', async () => {
    const d = deps({ existingParse: async () => ({ id: 'parse-viejo' }) });
    const res = await handleParseRecording(post({ recording_id: REC, force: true }), d);
    expect(res.status).toBe(201);
    expect(d.inserted).toHaveLength(1);
  });

    it('sin token responde 401', async () => {
    const res = await handleParseRecording(post({ recording_id: REC }, null), deps());
    expect(res.status).toBe(401);
  });

  it('con un token malo responde 401', async () => {
    const res = await handleParseRecording(post({ recording_id: REC }, 'malo'), deps());
    expect(res.status).toBe(401);
  });

  it('sin recording_id válido responde 400', async () => {
    expect((await handleParseRecording(post({}), deps())).status).toBe(400);
    expect((await handleParseRecording(post({ recording_id: 'abc' }), deps())).status).toBe(400);
  });

  it('una grabación ajena responde 404 y no gasta nada', async () => {
    const d = deps();
    const res = await handleParseRecording(post({ recording_id: OTHER }), d);
    expect(res.status).toBe(404);
    expect(d.prompts).toHaveLength(0);
    expect(d.inserted).toHaveLength(0);
  });

  it('un audio demasiado grande responde 413', async () => {
    const d = deps({ download: async () => new Uint8Array(MAX_AUDIO_BYTES + 1) });
    expect((await handleParseRecording(post({ recording_id: REC }), d)).status).toBe(413);
  });

  it('un archivo chico con horas de audio no llega a la IA ni gasta turno', async () => {
    let taken = 0;
    const call = async (audio: Uint8Array) => {
      const d = deps({ download: async () => audio, takeTurn: async () => (taken++, true) });
      const res = await handleParseRecording(post({ recording_id: REC }), d);
      return [res.status, d.prompts.length, taken];
    };
    const long = aac({ frames: 56_250, rate: 8000 });
    expect(long.byteLength).toBeLessThan(MAX_AUDIO_BYTES);
    expect(await call(long)).toEqual([413, 0, 0]);
    // Lo que no se puede medir tampoco pasa.
    expect(await call(new Uint8Array([1, 2, 3]))).toEqual([422, 0, 0]);
    // Cinco minutos, lo más que graba la app, sí.
    expect(await call(aac({ frames: Math.ceil(((MAX_AUDIO_SECONDS - 60) * 44100) / 1024) }))).toEqual([201, 1, 1]);
  });

  it('si no se puede bajar el audio responde 502', async () => {
    const d = deps({
      download: async () => {
        throw new Error('no existe');
      },
    });
    expect((await handleParseRecording(post({ recording_id: REC }), d)).status).toBe(502);
  });

  it('si ningún cerebro responde, igual guarda la fila con el error', async () => {
    const d = deps({ brains: [{ name: 'cerebro', parseText: async () => 'basura' }] });
    const res = await handleParseRecording(post({ recording_id: REC }), d);
    expect(res.status).toBe(201);
    expect(d.inserted[0]?.log_json).toBeNull();
    expect(d.inserted[0]?.errors[0]).toMatch(/Ningún cerebro/);
  });

  it('si fallan los alias, sigue sin ellos', async () => {
    const d = deps({ aliases: async () => Promise.reject(new Error('x')) });
    expect((await handleParseRecording(post({ recording_id: REC }), d)).status).toBe(201);
  });

  it('si falla la base al guardar, responde 500 sin contar el motivo', async () => {
    const d = deps({ insertParse: async () => Promise.reject(new Error('la base no responde')) });
    const res = await handleParseRecording(post({ recording_id: REC }), d);
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: INTERNAL });
  });

  it('si las dependencias no se pueden armar (falta un secreto), responde 500 sin decir cuál', async () => {
    const res = await handleParseRecording(post({ recording_id: REC }), () => {
      throw new Error('Falta el secreto CLOUDFLARE_API_TOKEN');
    });
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: INTERNAL });
  });

  it('responde al preflight y rechaza otros métodos', async () => {
    expect((await handleParseRecording(new Request('https://x', { method: 'OPTIONS' }), deps())).status).toBe(204);
    expect((await handleParseRecording(new Request('https://x', { method: 'GET' }), deps())).status).toBe(405);
  });
});

describe('el tope diario por persona', () => {
  it('con 12 audios procesados hoy, el siguiente no gasta la cuota de todos y lo dice', async () => {
    const d = deps({ takeTurn: async () => false });
    const res = await handleParseRecording(post({ recording_id: REC }), d);
    expect(res.status).toBe(429);
    expect(d.inserted).toHaveLength(0);
    expect(d.prompts).toHaveLength(0);
  });

  it('lo ya procesado se devuelve aunque esté en el tope: no gasta nada', async () => {
    const done = { id: 'parse-0', log_json: {} };
    const res = await handleParseRecording(post({ recording_id: REC }), deps({ takeTurn: async () => false, existingParse: async () => done }));
    expect(res.status).toBe(200);
  });

  it('abajo del tope, sigue como siempre', async () => {
    const asked: unknown[] = [];
    const d = deps({ takeTurn: async (...a) => (asked.push(a), true) });
    // 201: una fila nueva, como siempre.
    expect((await handleParseRecording(post({ recording_id: REC }), d)).status).toBe(201);
    expect(d.inserted).toHaveLength(1);
    expect(asked).toEqual([['user-1', MAX_PARSES_PER_DAY, voiceCost(1.16)]]);
  });

  it('un audio vacío no gasta turno', async () => {
    let taken = 0;
    const d = deps({ takeTurn: async () => (taken++, true), download: async () => new Uint8Array() });
    expect((await handleParseRecording(post({ recording_id: REC }), d)).status).toBe(422);
    expect(taken).toBe(0);
  });
});

describe('cuando la IA no contesta', () => {
  const sinCuota = { name: 'oido', transcribe: async () => Promise.reject(new ProviderError('you have used up your daily free allocation', 429)) };
  const call = async (over: Partial<EdgeDeps>) => {
    const settled: number[] = [];
    const d = deps({ takeTurn: async () => true, settleTurn: async (_u, n) => void settled.push(n), ...over });
    const res = await handleParseRecording(post({ recording_id: REC }), d);
    return { status: res.status, body: JSON.stringify(await res.json()), rows: d.inserted.length, settled };
  };

  it('sin cuota en el oído: no se da por procesado, el turno regresa y el motivo no se enseña', async () => {
    const r = await call({ ears: [sinCuota] });
    expect(r).toMatchObject({ status: 503, rows: 0, settled: [-voiceCost(1.16)] });
    expect(r.body).not.toMatch(/allocation/);
  });

  it('el cerebro caído tampoco lo da por procesado, pero el oído sí se cobró', async () => {
    const r = await call({ brains: [{ name: 'cerebro', parseText: async () => Promise.reject(new Error('HTTP 500')) }] });
    expect(r).toMatchObject({ status: 503, rows: 0, settled: [] });
  });

  it('sin cuota en el cerebro regresa solo su parte', async () => {
    const r = await call({ brains: [{ name: 'cerebro', parseText: async () => Promise.reject(new ProviderError('sin cuota', 429)) }] });
    expect(r).toMatchObject({ status: 503, rows: 0, settled: [-voiceCost(0)] });
  });

  it.each([new ProviderError('tardó', 504), new Error('se cortó')])('un oído que truena a medias se cobra, para que no se repita sin límite (%s)', async (e) => {
    const malo = { name: 'malo', transcribe: async () => Promise.reject(e) };
    expect(await call({ ears: [malo] })).toMatchObject({ status: 503, rows: 0, settled: [] });
    // Basta con que uno haya trabajado.
    expect(await call({ ears: [sinCuota, malo] })).toMatchObject({ status: 503, settled: [] });
  });

  it('un audio que el oído rechaza no se intenta para siempre', async () => {
    const r = await call({ ears: [{ name: 'oido', transcribe: async () => Promise.reject(new ProviderError('audio inválido', 400)) }] });
    expect(r).toMatchObject({ status: 201, rows: 1, settled: [] });
  });

  it('lo que el oído contó de más se cobra', async () => {
    const heard = (seconds: number) => [{ name: 'oido', transcribe: async () => ({ text: 'press banca 80 kilos por 8', seconds }) }];
    expect((await call({ ears: heard(3600) })).settled).toEqual([voiceCost(3600) - voiceCost(1.16)]);
    expect((await call({ ears: heard(2) })).settled).toEqual([]);
  });

  it('si no se puede corregir el turno, la respuesta sale igual', async () => {
    expect((await call({ ears: [sinCuota], settleTurn: async () => Promise.reject(new Error('x')) })).status).toBe(503);
  });
});

describe('la carpeta de cada quien', () => {
  it.each(['otra-persona/a.m4a', 'user-1/../otra-persona/a.m4a', 'user-1x/a.m4a'])('no baja %s aunque la fila sea tuya', async (storage_path) => {
    let downloads = 0;
    const d = deps({ getRecording: async () => ({ id: REC, storage_path, mime: 'audio/mp4' }), download: async () => (downloads++, new Uint8Array([1])) });
    expect((await handleParseRecording(post({ recording_id: REC }), d)).status).toBe(404);
    expect(downloads).toBe(0);
  });
});
