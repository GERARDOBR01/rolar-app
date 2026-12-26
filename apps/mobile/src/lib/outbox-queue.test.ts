// El buzón con todo en contra: la señal se va antes o después de que la nube guarde, la app se cierra a la mitad y hay
// dos teléfonos. Lo que nunca debe pasar: perder un entreno, duplicarlo o que lo viejo pise a lo nuevo.
import { describe, expect, it } from 'vitest';

import { createQueue, type OutboxStore } from './outbox-queue';
import type { OutboxDeps, OutboxItem } from './outbox-steps';
import { ReadOrder } from './read-order';
import { PermanentError } from './retry';
import { settleHistory, type OutboxPayloads } from './rows';

const session = (id: string, reps = 8): OutboxPayloads['gym_session'] => ({
  p_id: id,
  p_log: { exercises: [{ exercise_id: 'bench_press', sets: [{ reps }] }], unknown: [] } as unknown as OutboxPayloads['gym_session']['p_log'],
  p_performed_at: '2026-12-23T19:00:00.000Z',
  p_source: 'guided',
});

/** Lo guardado en el teléfono: sobrevive a que la app se cierre. */
function phone() {
  let rows = new Map<string, OutboxItem>();
  const store: OutboxStore = {
    all: () => [...rows.values()].sort((a, b) => a.created_at - b.created_at),
    get: (id) => rows.get(id) ?? null,
    save: (i) => void rows.set(i.id, i),
    remove: (id) => void rows.delete(id),
    atomic(f) {
      const before = new Map(rows);
      try {
        f();
      } catch (e) {
        rows = before;
        throw e;
      }
    },
  };
  return store;
}

const quiet = { changed: () => {}, delivered: () => {} };

describe('la cola del buzón', () => {
  it('arrancar sin nada pendiente no la deja trabada', async () => {
    const sent: string[] = [];
    const q = createQueue('u', phone(), { send: async (kind) => void sent.push(kind) }, quiet);
    await q.run();
    q.put('gym_session', 'a', session('a'));
    await q.run();
    expect(sent).toEqual(['gym_session']);
  });

  it('avisa una vez de lo que la nube no acepta, y no de lo que solo espera señal', async () => {
    const failed: (string | null)[] = [];
    const hooks = { ...quiet, failed: (i: OutboxItem) => void failed.push(i.last_error) };
    const offline = createQueue('u', phone(), { send: async () => Promise.reject(new TypeError('Network request failed')) }, hooks);
    offline.put('gym_session', 'a', session('a'));
    await offline.run();
    expect(failed).toEqual([]);
    const refused = createQueue('u', phone(), { send: async () => Promise.reject(new PermanentError('no cumple')) }, hooks);
    refused.put('gym_session', 'a', session('a'));
    await refused.run();
    await refused.run();
    expect(failed).toEqual(['no cumple']);
  });

  it('al volver a la app, lo que falló sin señal no espera su turno; lo que la nube rechazó por un rato sí', async () => {
    for (const [falla, sube] of [[new TypeError('Network request failed'), true], [new Error('503 Service Unavailable'), false]] as const) {
      let red = false;
      const sent: string[] = [];
      const send: OutboxDeps['send'] = async (kind) => {
        if (!red) throw falla;
        sent.push(kind);
      };
      const q = createQueue('u', phone(), { send }, quiet, () => 1_000_000);
      q.put('gym_session', 'a', session('a'));
      await q.run();
      red = true;
      await q.run();
      expect(sent).toEqual([]);
      await q.run(true);
      expect(sent).toEqual(sube ? ['gym_session'] : []);
    }
  });

  it('lo que se guarda mientras se manda otra cosa sale en la misma vuelta', async () => {
    const sent: string[] = [];
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const q = createQueue('u', phone(), { send: async (kind) => (sent.push(kind), sent.length === 1 ? gate : undefined) }, quiet);
    q.put('checkin', 'checkin:hoy', { day: '2026-12-23', energy: 'low' });
    await new Promise((r) => setTimeout(r)); // ya va en camino
    q.put('gym_session', 'a', session('a'));
    release();
    await q.run();
    expect(sent).toContain('gym_session');
  });

  it('corregir mientras se manda: llega la corrección y no se da por subida la vieja', async () => {
    const got: number[] = [];
    const told: number[] = [];
    const reps = (p: unknown) => (p as OutboxPayloads['gym_session']).p_log.exercises[0]!.sets[0]!.reps!;
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const store = phone();
    const q = createQueue('u', store, { send: async (_k, p) => (got.push(reps(p)), got.length === 1 ? gate : undefined) }, { ...quiet, delivered: (i) => void told.push(reps(JSON.parse(i.payload))) });
    q.put('gym_session', 'a', session('a', 8));
    await new Promise((r) => setTimeout(r)); // ya va en camino
    q.put('gym_session', 'a', session('a', 10));
    release();
    await q.run();
    expect(got).toEqual([8, 10]);
    expect(told).toEqual([10]);
    expect(store.all()).toEqual([]);
  });

  it('borrar lo que aún no subía: no se manda, ni regresa', async () => {
    const sent: string[] = [];
    const store = phone();
    let online = false;
    const deps: OutboxDeps = {
      async send(kind) {
        if (!online) throw new Error('Network request failed');
        sent.push(kind);
      },
    };
    let t = 0;
    const q = createQueue('u', store, deps, quiet, () => t);
    q.put('gym_session', 'a', session('a'));
    await q.run();
    q.put('delete', 'delete:a', { type: 'gym', id: 'a', parse_id: null });
    await q.run();
    online = true;
    t = 120_000;
    await q.run();
    expect(sent).toEqual(['delete']);
  });

  it('un envío que venció se corta: no llega tarde a pisar el nuevo', async () => {
    let signal: AbortSignal | undefined;
    const q = createQueue('u', phone(), { send: async (_k, _p, s) => ((signal = s), Promise.reject(new Error('Network request failed'))) }, quiet);
    q.put('gym_session', 'a', session('a'));
    await q.run();
    expect(signal!.aborted).toBe(true);
  });

  it('300 días malos: con señal que falla, la app que se cierra y dos teléfonos, no se pierde ni se duplica nada', async () => {
    for (let seed = 1; seed <= 300; seed++) {
      let a = seed * 7919;
      const r = () => ((a = (a * 48271) % 2147483647) / 2147483647);
      /** La nube: por id, como save_gym_session (borra y vuelve a poner). */
      const cloud = new Map<string, number>();
      let bad = true;
      const deps: OutboxDeps = {
        async send(kind, p) {
          await Promise.resolve();
          if (bad && r() < 0.35) throw new Error('Network request failed'); // no llegó
          if (kind === 'gym_session') {
            const s = p as OutboxPayloads['gym_session'];
            cloud.set(s.p_id, s.p_log.exercises[0]!.sets[0]!.reps!);
          } else if (kind === 'delete') cloud.delete((p as { id: string }).id);
          if (bad && r() < 0.25) throw new Error('Network request failed'); // llegó, pero la respuesta no
        },
      };
      let t = 0;
      const stores = [phone(), phone()];
      const open = () => stores.map((s) => createQueue('u', s, deps, quiet, () => t));
      let queues = open();
      const truth = new Map<string, number>();
      for (let n = 0; n < 25; n++) {
        t += 60_000;
        const k = r() < 0.5 ? 0 : 1;
        const mine = [...truth.keys()].filter((id) => id.startsWith(`${k}-`));
        const old = mine[Math.floor(r() * mine.length)];
        const what = r();
        if (old && what < 0.2) {
          queues[k]!.put('delete', `delete:${old}`, { type: 'gym', id: old, parse_id: null });
          truth.delete(old);
        } else {
          const id = old && what < 0.5 ? old : `${k}-${n}`;
          const reps = 1 + Math.floor(r() * 20);
          queues[k]!.put('gym_session', id, session(id, reps));
          truth.set(id, reps);
        }
        if (r() < 0.6) await queues[k]!.run();
        else if (r() < 0.3) {
          // Se cierra la app: lo que iba en camino termina en la nube o no, y al abrir se sigue de lo guardado.
          await queues[k]!.run();
          queues = open();
        }
      }
      bad = false;
      for (let n = 0; n < 5; n++) {
        t += 3_600_000;
        for (const q of queues) await q.run();
      }
      expect([...cloud].sort(), `semilla ${seed}`).toEqual([...truth].sort());
      expect(stores.flatMap((s) => s.all())).toEqual([]);
    }
  });
});

describe('lo que dejó una versión más nueva', () => {
  it('no se da por enviado ni detiene lo demás: espera, también si la app se cierra', async () => {
    const store = phone();
    const sent: string[] = [];
    const deps: OutboxDeps = { send: async (kind) => void sent.push(kind) };
    const base = { user_id: 'u', payload: '{}', version: 1, attempts: 0, last_error: null, next_try_at: 0, failed_at: null };
    store.save({ ...base, id: 'futuro', kind: 'algo_de_manana' as OutboxItem['kind'], created_at: 1 });
    const first = createQueue('u', store, deps, quiet);
    first.put('gym_session', 'gym:a', session('a'));
    await first.run(true);
    // Se cierra y se abre dos veces: sigue ahí.
    for (let n = 0; n < 2; n++) await createQueue('u', store, deps, quiet).run(true);
    expect(sent).toEqual(['gym_session']);
    expect(store.all()).toEqual([expect.objectContaining({ id: 'futuro', attempts: 0, failed_at: null })]);
  });
});

describe('qué lectura de la nube vale', () => {
  it('la vieja que llega tarde no pisa a la nueva', () => {
    const o = new ReadOrder();
    const [first, second] = [o.start(), o.start()];
    expect(o.accept('dia', second)).toBe(true);
    expect(o.accept('dia', first)).toBe(false);
  });
  it('la que empezó antes de subir algo no lo borra de la pantalla; la siguiente sí vale', () => {
    const o = new ReadOrder();
    const before = o.start();
    o.changed('dia');
    expect(o.accept('dia', before)).toBe(false);
    expect(o.accept('dia', o.start())).toBe(true);
  });
  it('cada copia va por su lado', () => {
    const o = new ReadOrder();
    const read = o.start();
    o.changed('dia');
    expect(o.accept('historial', read)).toBe(true);
  });
});

it('lo recién subido queda en Diario, sin la marca «por subir» y sin tocar los dolores', () => {
  const h = settleHistory({ gym: [], bjj: [], pains: [] }, { kind: 'gym_session', payload: session('a') });
  expect(h.gym).toHaveLength(1);
  expect(h.gym[0]!.pending).toBeUndefined();
  expect(h.pains).toEqual([]);
});
