import { describe, expect, it } from 'vitest';

import { recentActivity, streakDays } from './activity';
import { sessionFocus, sessionTitle } from './body';
import { bjj, gym, LEG_DAY, PULL_DAY, PUSH_DAY, sets, TODAY } from './test-helpers';

describe('sessionTitle', () => {
  it('nombra la sesión por los grupos que más trabajó', () => {
    expect(sessionTitle(PULL_DAY(0).exercises)).toBe('Espalda y antebrazo');
    expect(sessionTitle(PUSH_DAY(0).exercises)).toBe('Pecho, hombro y tríceps');
    expect(sessionTitle(LEG_DAY(0).exercises)).toBe('Pierna');
  });

  it('lo que casi no se hizo no entra en el nombre', () => {
    expect(sessionTitle(gym(0, [['bench_press', sets(8, 8)], ['lateral_raise', sets(1, 12)]]).exercises)).toBe('Pecho');
  });

  it('un día completo se llama como en Hoy, aunque el tríceps lleve pocas series', () => {
    const day = gym(0, [['bench_press', sets(6, 8)], ['overhead_press', sets(6, 8)], ['triceps_pushdown', sets(3, 12)]]);
    expect(sessionTitle(day.exercises)).toBe('Pecho, hombro y tríceps');
  });

  it('sin nada del catálogo, no inventa', () => {
    expect(sessionTitle([{ exercise_id: 'u_algo', sets: [] }])).toBeNull();
  });
});

describe('sessionFocus', () => {
  it('el día de gym que suma más series', () => {
    expect(sessionFocus(PULL_DAY(0).exercises)).toBe('pull');
    expect(sessionFocus(LEG_DAY(0).exercises)).toBe('legs');
    expect(sessionFocus([{ exercise_id: 'plank', sets: [] }])).toBeNull();
  });
});

describe('recentActivity', () => {
  it('gym y jiu jitsu juntos, del más reciente al más antiguo', () => {
    const items = recentActivity([PUSH_DAY(3), bjj(1, 'sparring', 8, 90), PULL_DAY(0, 7), LEG_DAY(20)], TODAY);
    expect(items.map((i) => `${i.when} · ${i.title} · ${i.detail}`)).toEqual([
      'Hoy · Espalda y antebrazo · esfuerzo 7',
      'Ayer · Jiu jitsu · rolas · 90 min · esfuerzo 8',
      expect.stringMatching(/^\w{3} · Pecho, hombro y tríceps · null$/),
    ]);
  });
});

describe('streakDays', () => {
  it('cuenta desde hoy, o desde ayer si hoy aún no entrenas', () => {
    expect(streakDays([PUSH_DAY(1), bjj(2, 'technique'), LEG_DAY(4)], TODAY)).toBe(2);
    expect(streakDays([PUSH_DAY(0), PULL_DAY(1)], TODAY)).toBe(2);
    expect(streakDays([LEG_DAY(3)], TODAY)).toBe(0);
  });
});
