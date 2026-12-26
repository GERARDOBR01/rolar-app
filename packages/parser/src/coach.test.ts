import { describe, expect, it } from 'vitest';

import { coachSystemPrompt, handleCoach, looksLikeQuestion, MAX_COACH_PER_DAY, type CoachDeps, type CoachTurn } from './coach';
import type { JsonBrain } from './types';

const brain = (name: string, out: unknown | Error): JsonBrain => ({
  name,
  ask: async () => {
    if (out instanceof Error) throw out;
    return out;
  },
});

function setup(brains: JsonBrain[]) {
  const turns: CoachTurn[] = [];
  const deps: CoachDeps = {
    userFromToken: async (t) => (t === 'ok' ? { id: 'u1' } : null),
    brains,
    saveTurn: async (t) => void turns.push(t),
  };
  const call = (body: unknown, token = 'ok') =>
    handleCoach(new Request('https://x/coach', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(body) }), deps);
  return { turns, call };
}

describe('handleCoach', () => {
  it('devuelve lo que se entendió, sin los campos mal formados, y guarda el turno', async () => {
    const { turns, call } = setup([brain('a', { kind: 'checkin', energy: 'low', pains: [{ joint: 'rodilla', level: 2 }], minutes: null, wants: 'legs' })]);
    const res = await call({ text: 'Vengo desvelado y quiero pierna', today: '2026-11-16' });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ read: { kind: 'checkin', energy: 'low', wants: 'legs' }, brain: 'a', version: 'coach-1' });
    expect(turns).toHaveLength(1);
    expect(turns[0]).toMatchObject({ user_id: 'u1', said: 'Vengo desvelado y quiero pierna', brain: 'a', errors: null });
  });

  it('si el primero falla, responde el respaldo y queda anotado por qué', async () => {
    const { turns, call } = setup([brain('a', new Error('sin cuota')), brain('b', { kind: 'checkin', energy: 'high' })]);
    const res = await call({ text: 'Dormí bien', today: '2026-11-16' });
    expect(((await res.json()) as { brain: string }).brain).toBe('b');
    expect(turns[0]!.errors).toBe('a: sin cuota');
  });

  it('si nadie responde, 502 y el turno queda guardado sin lectura', async () => {
    const { turns, call } = setup([brain('a', new Error('caído')), brain('b', 'no soy un objeto')]);
    const res = await call({ text: 'Hola', today: '2026-11-16' });
    expect(res.status).toBe(502);
    expect(turns[0]).toMatchObject({ read_json: null, brain: null });
  });

  it('rechaza sin token, sin texto, con texto largo o sin fecha', async () => {
    const { call } = setup([brain('a', { kind: 'checkin' })]);
    expect((await call({ text: 'x', today: '2026-11-16' }, 'malo')).status).toBe(401);
    expect((await call({ text: '  ', today: '2026-11-16' })).status).toBe(400);
    expect((await call({ text: 'x'.repeat(601), today: '2026-11-16' })).status).toBe(413);
    expect((await call({ text: 'x', today: 'mañana' })).status).toBe(400);
  });
});

describe('coachSystemPrompt', () => {
  it('trae el calendario resuelto alrededor de hoy', () => {
    const p = coachSystemPrompt('2026-11-16', false);
    expect(p).toContain('2026-11-16 lunes (hoy)');
    expect(p).toContain('2026-11-17 martes (mañana)');
    expect(p).toContain('2026-11-15 domingo (ayer)');
  });
  it('solo lleva el catálogo cuando es una pregunta', () => {
    expect(coachSystemPrompt('2026-11-16', false)).not.toContain('bench_press');
    expect(coachSystemPrompt('2026-11-16', true)).toContain('bench_press');
    expect(looksLikeQuestion('¿Cuándo hice 100 en banca?')).toBe(true);
    expect(looksLikeQuestion('cuanto fue lo último de sentadilla')).toBe(true);
    expect(looksLikeQuestion('Vengo cansado')).toBe(false);
  });
});

describe('el tope diario del entrenador', () => {
  it('con 20 turnos hoy responde 429 y no llama a la IA; la app lee con reglas', async () => {
    let called = 0;
    const deps: CoachDeps = {
      userFromToken: async () => ({ id: 'u1' }),
      brains: [{ name: 'a', complete: async () => { called++; return '{}'; } } as unknown as JsonBrain],
      saveTurn: async () => undefined,
      takeTurn: async (_user, max) => { expect(max).toBe(MAX_COACH_PER_DAY); return false; },
    };
    const res = await handleCoach(new Request('https://x/coach', { method: 'POST', headers: { authorization: 'Bearer ok' }, body: JSON.stringify({ text: 'hola', today: '2026-11-27' }) }), deps);
    expect(res.status).toBe(429);
    expect(called).toBe(0);
  });
});
