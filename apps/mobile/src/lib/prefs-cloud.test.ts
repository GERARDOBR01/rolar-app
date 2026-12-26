import { describe, expect, it } from 'vitest';

import { cloudPart, readCloudCopy, reminderOf, sameCloudPrefs, syncAction, withCloud } from './prefs-cloud';

const mine = { onboarded: true, welcome: 2, goal: 'strength' as const, gymDays: [1, 3], belt: 'white' as const };

describe('cómo entrenas, en tu cuenta', () => {
  it('la foto, el nombre y los avisos no salen del teléfono', () => {
    const part = cloudPart({ ...mine, avatar: 'file:///foto.jpg', name: 'Ana', reminder: 7, health: true, lockScreen: false });
    expect(part).toEqual(mine);
  });

  it('reinstalaste: el teléfono no tiene nada y la cuenta sí, se trae', () => {
    expect(syncAction(null, { prefs: mine, at: 1 })).toBe('pull');
  });

  it('nada en ningún lado: la bienvenida, como siempre', () => {
    expect(syncAction(null, null)).toBe('none');
  });

  it('quien ya contestó en este teléfono y su cuenta no lo tiene: se sube', () => {
    expect(syncAction({ value: mine, savedAt: 5 }, null)).toBe('push');
  });

  it('un teléfono sin contestar no pisa lo de la cuenta', () => {
    expect(syncAction({ value: { onboarded: false }, savedAt: 99 }, null)).toBe('none');
    expect(syncAction({ value: { onboarded: false, belt: 'white' }, savedAt: 99 }, { prefs: mine, at: 1 })).toBe('pull');
  });

  it('a media bienvenida y sin señal, lo de aquí no se pierde', () => {
    const cloud = { prefs: { policy: 2 }, at: 1 };
    expect(syncAction({ value: { policy: 2, guardianAt: 'x' }, savedAt: 9 }, cloud)).toBe('push');
    expect(syncAction({ value: { policy: 0 }, savedAt: 1 }, { ...cloud, at: 9 })).toBe('pull');
  });

  it('gana lo más nuevo', () => {
    const other = { ...mine, gymDays: [2, 4] };
    expect(syncAction({ value: mine, savedAt: 10 }, { prefs: other, at: 20 })).toBe('pull');
    expect(syncAction({ value: mine, savedAt: 30 }, { prefs: other, at: 20 })).toBe('push');
  });

  it('iguales aunque la cuenta cambie el orden de las llaves: no se sube otra vez', () => {
    const reordered = { welcome: 2, belt: 'white' as const, gymDays: [1, 3], onboarded: true, goal: 'strength' as const };
    expect(sameCloudPrefs(mine, reordered)).toBe(true);
    expect(syncAction({ value: mine, savedAt: 30 }, { prefs: reordered, at: 1 })).toBe('none');
  });

  it('al traerlo, lo de este teléfono se queda', () => {
    expect(withCloud({ name: 'Ana', avatar: 'a.jpg', onboarded: false }, mine)).toEqual({ name: 'Ana', avatar: 'a.jpg', ...mine });
  });

  it('lee solo una copia con forma de copia', () => {
    expect(readCloudCopy(undefined)).toBeNull();
    expect(readCloudCopy({ prefs: 'x' })).toBeNull();
    expect(readCloudCopy({ prefs: { prefs: { ...mine, avatar: 'a.jpg' }, at: 3 } })).toEqual({ prefs: mine, at: 3 });
  });
});

describe('el aviso de los días de gym al volver a entrar', () => {
  const p = { reminder: 7, gymDays: [1, 3], sick: null };
  it('vuelve como lo dejaste', () => expect(reminderOf(p)).toEqual({ days: [1, 3], hour: 7 }));
  it('calla apagado, sin días o enfermo; ya bien, vuelve', () => {
    expect(reminderOf({ ...p, reminder: null })).toBeNull();
    expect(reminderOf({ ...p, gymDays: null })).toBeNull();
    expect(reminderOf({ ...p, sick: { since: '2026-12-20', until: null } })).toBeNull();
    expect(reminderOf({ ...p, sick: { since: '2026-12-20', until: '2026-12-24' } })).not.toBeNull();
  });
});
