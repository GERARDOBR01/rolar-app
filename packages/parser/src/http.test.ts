import { describe, expect, it, vi } from 'vitest';

import { INTERNAL, logInternal, MAX_BODY_BYTES, readJson } from './http';

const post = (body: BodyInit, headers = {}) => new Request('https://x', { method: 'POST', body, headers });

describe('lo que entra', () => {
  it('lee JSON normal, con acentos', async () => {
    expect(await readJson(post('{"text":"mañana rolo"}'))).toEqual({ text: 'mañana rolo' });
  });
  it('un cuerpo gigante, roto o vacío es null, aunque no diga cuánto mide', async () => {
    const big = JSON.stringify({ text: 'x'.repeat(MAX_BODY_BYTES) });
    const stream = new ReadableStream({ start: (c) => (c.enqueue(new TextEncoder().encode(big)), c.close()) });
    expect(await readJson(post(big))).toBeNull();
    expect(await readJson(new Request('https://x', { method: 'POST', body: stream, duplex: 'half' } as RequestInit))).toBeNull();
    expect(await readJson(post('{'))).toBeNull();
    expect(await readJson(new Request('https://x', { method: 'POST' }))).toBeNull();
  });
});

it('lo de adentro va al registro, no a quien llama', () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(logInternal('coach', new Error('Falta el secreto CLOUDFLARE_API_TOKEN'))).toBe(INTERNAL);
  expect(log.mock.calls[0]![0]).toContain('CLOUDFLARE_API_TOKEN');
  log.mockRestore();
});
