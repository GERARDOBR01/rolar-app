import { describe, expect, it, vi } from 'vitest';

import { INTERNAL } from './http';
import { handleDeleteAccount, RECORDING_BATCH, type DeleteAccountDeps } from './account';

const req = (body: unknown, token: string | null = 'tok', method = 'POST') =>
  new Request('https://x/functions/v1/delete-account', {
    method,
    headers: token ? { authorization: `Bearer ${token}`, 'content-type': 'application/json' } : { 'content-type': 'application/json' },
    ...(method === 'POST' ? { body: JSON.stringify(body) } : {}),
  });

function fakes(files: string[] = []) {
  const store = [...files];
  const calls: string[] = [];
  const deps: DeleteAccountDeps = {
    userFromToken: async (t) => (t === 'tok' ? { id: 'u1' } : null),
    listRecordings: async (userId, offset, limit) => store.filter((p) => p.startsWith(`${userId}/`)).slice(offset, offset + limit),
    removeRecordings: async (paths) => {
      calls.push(`remove:${paths.length}`);
      for (const p of paths) store.splice(store.indexOf(p), 1);
    },
    deleteUser: vi.fn(async (id: string) => {
      calls.push(`user:${id}`);
    }),
  };
  return { deps, store, calls };
}

describe('handleDeleteAccount', () => {
  it('borra los audios en tandas y luego el usuario (con él, en cascada, todo lo suyo)', async () => {
    const files = Array.from({ length: RECORDING_BATCH + 5 }, (_, k) => `u1/${k}.m4a`);
    const { deps, store, calls } = fakes([...files, 'otro/1.m4a']);
    const res = await handleDeleteAccount(req({ confirm: 'borrar' }), deps);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ deleted: true, recordings: RECORDING_BATCH + 5 });
    expect(calls).toEqual([`remove:${RECORDING_BATCH}`, 'remove:5', 'user:u1']);
    // Lo de otra persona no se toca.
    expect(store).toEqual(['otro/1.m4a']);
  });

  it('sin audios, borra el usuario igual', async () => {
    const { deps, calls } = fakes();
    expect((await handleDeleteAccount(req({ confirm: 'borrar' }), deps)).status).toBe(200);
    expect(calls).toEqual(['user:u1']);
  });

  it('sin token, con uno que no sirve o sin confirmar, no borra nada', async () => {
    for (const [r, status] of [
      [req({ confirm: 'borrar' }, null), 401],
      [req({ confirm: 'borrar' }, 'malo'), 401],
      [req({}), 400],
      [req({ confirm: 'si' }), 400],
    ] as const) {
      const { deps } = fakes(['u1/a.m4a']);
      expect((await handleDeleteAccount(r, deps)).status).toBe(status);
      expect(deps.deleteUser).not.toHaveBeenCalled();
    }
  });

  it('nunca borra un archivo fuera de tu carpeta, aunque el almacenamiento lo devuelva', async () => {
    const { deps } = fakes();
    let calls = 0;
    deps.listRecordings = async () => (calls++ === 0 ? ['u1/a.m4a', 'otro/x.m4a'] : []);
    const removed: string[] = [];
    deps.removeRecordings = async (paths) => {
      removed.push(...paths);
    };
    await handleDeleteAccount(req({ confirm: 'borrar' }), deps);
    expect(removed).toEqual(['u1/a.m4a']);
  });

  it('si falla a medias responde 500 y se puede repetir', async () => {
    const { deps } = fakes(['u1/a.m4a']);
    deps.deleteUser = async () => {
      throw new Error('red');
    };
    const res = await handleDeleteAccount(req({ confirm: 'borrar' }), deps);
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: INTERNAL });
  });

  it('un audio que otro teléfono sube mientras se borra la cuenta también se va', async () => {
    const files = ['u1/a.m4a'];
    const { deps } = fakes();
    deps.listRecordings = async () => [...files];
    deps.removeRecordings = async (paths) => void files.splice(0, files.length, ...files.filter((f) => !paths.includes(f)));
    deps.deleteUser = async () => void files.push('u1/tarde.m4a');
    expect(await (await handleDeleteAccount(req({ confirm: 'borrar' }), deps)).json()).toEqual({ deleted: true, recordings: 2 });
    expect(files).toEqual([]);
  });

  it('si no logra vaciar los audios, no borra la cuenta: nadie los volvería a encontrar', async () => {
    const { deps } = fakes();
    deps.listRecordings = async () => Array.from({ length: RECORDING_BATCH }, (_, k) => `u1/${k}.m4a`);
    expect((await handleDeleteAccount(req({ confirm: 'borrar' }), deps)).status).toBe(500);
    expect(deps.deleteUser).not.toHaveBeenCalled();
  });

  it('solo POST (y OPTIONS para el navegador)', async () => {
    const { deps } = fakes();
    expect((await handleDeleteAccount(req(null, 'tok', 'GET'), deps)).status).toBe(405);
    expect((await handleDeleteAccount(req(null, 'tok', 'OPTIONS'), deps)).status).toBe(204);
  });
});
