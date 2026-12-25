// El buzón con secuencias inventadas (fast-check): lo que no cubre outbox-queue.test.ts. La app muere a media subida, algo
// cambia mientras va en camino y el reloj del teléfono se atrasa. Si algo falla, fast-check lo reduce a los pasos mínimos.
import * as fc from 'fast-check';
import { expect, it } from 'vitest';

import { createQueue, type OutboxQueue, type OutboxStore } from './outbox-queue';
import type { OutboxItem } from './outbox-steps';
import type { OutboxPayloads } from './rows';

const session = (id: string, reps: number) =>
  ({ p_id: id, p_log: { exercises: [{ exercise_id: 'bench_press', sets: [{ reps }] }], unknown: [] }, p_performed_at: '2026-12-23T19:00:00.000Z', p_source: 'guided' }) as unknown as OutboxPayloads['gym_session'];

type Fate = 'ok' | 'lost' | 'unanswered';
const id = fc.constantFrom('a', 'b', 'c');
const reps = fc.integer({ min: 1, max: 30 });
const step = fc.oneof(
  fc.record({ do: fc.constant('put' as const), id, reps }),
  fc.record({ do: fc.constant('delete' as const), id }),
  // Una vuelta de la cola, con la suerte de cada envío.
  fc.record({ do: fc.constant('send' as const), fates: fc.array(fc.constantFrom<Fate>('ok', 'lost', 'unanswered'), { maxLength: 4 }) }),
  // Algo cambia justo mientras un envío va en camino.
  fc.record({ do: fc.constant('editInFlight' as const), id, reps, fate: fc.constantFrom<Fate>('ok', 'lost', 'unanswered') }),
  // El sistema mata la app con un envío en camino: la nube lo recibió o no, pero el teléfono nunca lo supo.
  fc.record({ do: fc.constant('dieInFlight' as const), arrived: fc.boolean() }),
  fc.record({ do: fc.constant('clock' as const), minutes: fc.integer({ min: -600, max: 600 }) }),
);

const turn = () => new Promise<void>((r) => setImmediate(r));

it('nada se pierde, se duplica ni revive, pase lo que pase con la señal y la app', async () => {
  await fc.assert(
    fc.asyncProperty(fc.array(step, { minLength: 1, maxLength: 25 }), async (steps) => {
      const disk = new Map<string, OutboxItem>();
      const cloud = new Map<string, number>();
      const truth = new Map<string, number>();
      let clock = 10_000_000_000;
      let fates: Fate[] = [];
      let gate: Promise<void> | null = null;
      const apply = (kind: string, p: unknown) => {
        if (kind === 'delete') cloud.delete((p as { id: string }).id);
        else cloud.set((p as OutboxPayloads['gym_session']).p_id, (p as OutboxPayloads['gym_session']).p_log.exercises[0]!.sets[0]!.reps!);
      };
      let onWay: { kind: string; p: unknown } | null = null;

      /** La app abierta. Al morir ya no escribe ni manda nada. */
      const open = (): { q: OutboxQueue; kill: () => void } => {
        let alive = true;
        const store: OutboxStore = {
          all: () => (alive ? [...disk.values()].sort((a, b) => a.created_at - b.created_at) : []),
          get: (k) => disk.get(k) ?? null,
          save: (i) => void (alive && disk.set(i.id, i)),
          remove: (k) => void (alive && disk.delete(k)),
          atomic: (f) => f(),
        };
        const send = async (kind: string, p: unknown) => {
          onWay = { kind, p };
          if (gate) await gate;
          if (!alive) throw new Error('muerta');
          const fate = fates.shift() ?? 'ok';
          onWay = null;
          if (fate !== 'lost') apply(kind, p);
          if (fate !== 'ok') throw new TypeError('Network request failed');
        };
        return { q: createQueue('u', store, { send }, { changed: () => {}, delivered: () => {} }, () => clock), kill: () => void (alive = false) };
      };

      let app = open();
      // Cada sesión nueva trae su propio id: el de una borrada no se vuelve a usar.
      const born = { a: 0, b: 0, c: 0 };
      const now = (k: 'a' | 'b' | 'c') => `${k}${born[k]}`;
      const put = (k: string, n: number) => (truth.set(k, n), app.q.put('gym_session', k, session(k, n)));
      // `put` y `delete` ya arrancan la cola: sin señal, para que la suerte la decida cada paso.
      const offline = async (f: () => void) => {
        fates = Array(20).fill('lost');
        f();
        await app.q.run();
        fates = [];
      };
      for (const s of steps) {
        clock += 90_000;
        if (s.do === 'put') await offline(() => put(now(s.id), s.reps));
        else if (s.do === 'delete') {
          const gone = now(s.id);
          if (truth.has(gone)) {
            born[s.id]++;
            await offline(() => {
              truth.delete(gone);
              app.q.put('delete', `delete:${gone}`, { type: 'gym', id: gone, parse_id: null });
            });
          }
        } else if (s.do === 'clock') clock += s.minutes * 60_000;
        else if (s.do === 'send') {
          fates = [...s.fates];
          await app.q.run();
        } else {
          let release = () => {};
          gate = new Promise((r) => (release = r));
          const running = app.q.run();
          await turn();
          if (s.do === 'editInFlight') {
            put(now(s.id), s.reps);
            fates = [s.fate];
            gate = null;
            release();
            await running;
          } else {
            app.kill();
            if (onWay && s.arrived) apply((onWay as { kind: string; p: unknown }).kind, (onWay as { kind: string; p: unknown }).p);
            onWay = null;
            gate = null;
            release();
            await running;
            app = open();
          }
          fates = [];
        }
      }
      // Vuelve la señal: lo que sobró de la suerte del último paso ya no cuenta.
      fates = [];
      for (let n = 0; n < 4; n++) {
        clock += 11 * 60_000;
        await app.q.run();
      }
      expect([...cloud].sort()).toEqual([...truth].sort());
      expect([...disk.values()]).toEqual([]);
    }),
    { numRuns: 400 },
  );
}, 30_000);
