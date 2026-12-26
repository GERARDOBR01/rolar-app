import { describe, expect, it } from 'vitest';

import { addDays } from './dates';
import { activityLoad } from './fatigue';
import { avoidedJoints, hardInARow, healthNotice, loadSpike, painLastKnown, painUnsure, type Pain } from './health';
import { bjj, LEG_DAY, PULL_DAY, PUSH_DAY, TODAY } from './test-helpers';

const pain = (joint: Pain['joint'], level: Pain['level'], ago = 0): Pain => ({ joint, level, since: addDays(TODAY, -ago) });

describe('healthNotice', () => {
  it('un dolor fuerte va primero y sugiere un profesional', () => {
    expect(healthNotice({ activities: [], pains: [pain('hand', 1, 10), pain('knee', 3)], today: TODAY })).toBe(
      'Dolor fuerte en la rodilla: hoy nada que la cargue. Si no mejora en unos días, que lo vea un profesional.',
    );
    expect(healthNotice({ activities: [], pains: [pain('shoulder', 3)], today: TODAY })).toContain('nada que lo cargue');
  });

  it('el mismo dolor una semana o más, si dijiste hace poco que sigue', () => {
    const still = (ago: number, checkedAgo: number): Pain => ({ ...pain('hand', 1, ago), checked: addDays(TODAY, -checkedAgo) });
    expect(healthNotice({ activities: [], pains: [still(6, 1)], today: TODAY })).toBe(
      'Llevas 7 días con la mano así. Vale la pena que lo vea un profesional.',
    );
    expect(healthNotice({ activities: [], pains: [still(5, 0)], today: TODAY })).toBeNull();
  });

  it('un dolor que anotaste una vez y no volviste a confirmar no suma días', () => {
    // Lo dijiste hace 7 días y nunca más: no se sabe si sigue. Hoy pregunta; no se inventa «Llevas 8 días».
    expect(healthNotice({ activities: [], pains: [pain('lower_back', 2, 7)], today: TODAY })).toBeNull();
    expect(painUnsure(pain('lower_back', 2, 7), TODAY)).toBe(true);
    expect(painUnsure(pain('lower_back', 2, 2), TODAY)).toBe(false);
    expect(painUnsure({ ...pain('lower_back', 2, 7), checked: addDays(TODAY, -1) }, TODAY)).toBe(false);
    expect(painLastKnown({ since: '2026-11-01', checked: '2026-10-30' })).toBe('2026-11-01');
  });

  it('dos sesiones seguidas al 9 o más', () => {
    const acts = [PUSH_DAY(1, 9), bjj(2, 'competition')];
    expect(hardInARow(acts, TODAY)).toBe(true);
    expect(healthNotice({ activities: acts, pains: [], today: TODAY })).toBe('Tus dos últimas sesiones fueron al 9 o más. Hoy conviene bajar.');
    expect(hardInARow([PUSH_DAY(1, 9), PULL_DAY(2, 8)], TODAY)).toBe(false);
    expect(hardInARow([PUSH_DAY(5, 9), PULL_DAY(6, 9)], TODAY)).toBe(false);
  });

  it('seis días seguidos, sin culpa', () => {
    const week = [PUSH_DAY(0), PULL_DAY(1), bjj(2, 'technique'), LEG_DAY(3), PUSH_DAY(4), bjj(5, 'technique')];
    expect(healthNotice({ activities: week, pains: [], today: TODAY })).toBe('6 días seguidos entrenando. El descanso también es parte del oficio.');
  });

  it('sin nada que decir, no dice nada', () => {
    expect(healthNotice({ activities: [PUSH_DAY(1), PULL_DAY(3)], pains: [pain('elbow', 1)], today: TODAY })).toBeNull();
  });
});

describe('loadSpike', () => {
  const steady = [PUSH_DAY(28), PUSH_DAY(27), PULL_DAY(20), LEG_DAY(13)];
  const busyWeek = [PUSH_DAY(1), PULL_DAY(2), bjj(3, 'sparring'), LEG_DAY(4), PUSH_DAY(5)];

  it('una semana mucho más cargada que las anteriores', () => {
    expect(loadSpike([...steady, ...busyWeek], TODAY)).toBe(true);
    expect(healthNotice({ activities: [...steady, ...busyWeek], pains: [], today: TODAY })).toBe(
      'Esta semana cargaste bastante más que en las anteriores. Conviene una sesión suave.',
    );
  });

  it('al empezar a usar la app no hay con qué comparar: no avisa', () => {
    expect(loadSpike(busyWeek, TODAY)).toBe(false);
  });

  it('con tres semanas entrenando siempre igual, tampoco: lo que falta de historia no es descanso', () => {
    for (const weeks of [3, 4, 5, 8]) {
      const same = Array.from({ length: weeks }, (_, w) => [1, 3, 5].map((d) => PUSH_DAY(d + w * 7))).flat();
      expect(loadSpike(same, TODAY), `${weeks} semanas`).toBe(false);
    }
  });

  it('un día suave sin esfuerzo anotado cuenta como suave', () => {
    const light = { ...PUSH_DAY(1), intensity: 'light' as const };
    expect(activityLoad(light).push).toBeLessThan(activityLoad(PUSH_DAY(1)).push);
    expect(activityLoad({ ...light, rpe: 9 }).push).toBe(activityLoad({ ...PUSH_DAY(1), rpe: 9 }).push);
  });
});

describe('avoidedJoints', () => {
  it('solo lo que duele, no las molestias', () => {
    expect(avoidedJoints([pain('knee', 1), pain('wrist', 2), pain('neck', 3)])).toEqual(new Set(['wrist', 'neck']));
  });
});
