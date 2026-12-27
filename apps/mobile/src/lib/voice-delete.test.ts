import { describe, expect, it } from 'vitest';

import { deleteVoiceSession, type VoiceDeleteDeps } from './voice-delete';

/** Una nube de mentira que puede fallar una vez en un paso. */
function cloud(failAt?: keyof VoiceDeleteDeps) {
  const left = { session: true, audio: true, recording: true, other: true };
  let fail = failAt;
  const step = (k: keyof VoiceDeleteDeps) => {
    if (fail !== k) return;
    fail = undefined;
    throw new Error('sin señal');
  };
  const deps: VoiceDeleteDeps = {
    async recordingOf(id) {
      step('recordingOf');
      return left.recording && id === 'p-1' ? { id: 'r-1', storage_path: 'u/r-1.m4a' } : null;
    },
    async deleteSession() {
      step('deleteSession');
      left.session = false;
    },
    async removeAudio(path) {
      step('removeAudio');
      if (path === 'u/r-1.m4a') left.audio = false;
    },
    async deleteRecording(id) {
      step('deleteRecording');
      if (id === 'r-1') left.recording = false;
    },
  };
  return { left, deps };
}
const GONE = { session: false, audio: false, recording: false, other: true };

describe('borrar una sesión contada con la voz', () => {
  it('se lleva el audio y lo que se entendió', async () => {
    const c = cloud();
    await deleteVoiceSession('p-1', c.deps);
    expect(c.left).toEqual(GONE);
  });

  it.each(['recordingOf', 'deleteSession', 'removeAudio', 'deleteRecording'] as const)('si falla en %s, repetirlo termina', async (k) => {
    const c = cloud(k);
    await expect(deleteVoiceSession('p-1', c.deps)).rejects.toThrow('sin señal');
    // El audio nunca se queda sin la fila que dice dónde está.
    expect(c.left.audio && !c.left.recording).toBe(false);
    await deleteVoiceSession('p-1', c.deps);
    expect(c.left).toEqual(GONE);
  });

  it('repetirlo cuando ya no está no truena', async () => {
    const c = cloud();
    await deleteVoiceSession('p-1', c.deps);
    await expect(deleteVoiceSession('p-1', c.deps)).resolves.toBeUndefined();
  });
});
