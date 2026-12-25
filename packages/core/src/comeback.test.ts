import type { Joint } from '@rolar/catalog';
import { describe, expect, it } from 'vitest';

import { JOINT } from './body';
import { activeComebacks, comebackAnswered, comebackDue, painLowered } from './comeback';
import { addDays } from './dates';
import { COMEBACK, comebackSteps } from './guide';
import type { Pain, PainLevel } from './health';

const TODAY = '2026-11-12';
const knee = (level: PainLevel, started_on = '2026-11-08') => ({ joint: 'knee' as Joint, level, started_on });
const hurts = (joint: Joint, level: PainLevel = 2): Pain => ({ joint, level, since: '2026-11-10' });
const started = painLowered([], knee(2), 1, TODAY);

describe('volver de un dolor', () => {
  it('empieza al bajar o quitarse uno que dolía, el mismo día', () => {
    expect(comebackDue(started, [hurts('knee', 1)], TODAY)?.joint).toBe('knee');
    expect(comebackDue(painLowered([], knee(3), 0, TODAY), [], TODAY)?.joint).toBe('knee');
  });
  it('no empieza con una molestia, si sigue doliendo ni al corregir un toque de hoy', () => {
    expect(painLowered([], knee(1), 0, TODAY)).toEqual([]);
    expect(painLowered([], knee(3), 2, TODAY)).toEqual([]);
    expect(painLowered([], knee(2, TODAY), 0, TODAY)).toEqual([]);
  });
  it('de molestia a nada sigue el mismo regreso, no empieza otro', () => {
    expect(painLowered(started, knee(1), 0, addDays(TODAY, 4))).toEqual(started);
  });
  it('si vuelve a doler se calla, y al bajar empieza de nuevo', () => {
    expect(comebackDue(started, [hurts('knee')], TODAY)).toBeNull();
    const again = painLowered(started, knee(2), 1, addDays(TODAY, 9));
    expect(again).toHaveLength(1);
    expect(again[0]!.since).toBe(addDays(TODAY, 9));
  });
  it('en dos semanas se hacen dos o tres días por semana, y luego termina', () => {
    let list = started;
    const days: number[] = [];
    for (let n = 0; n < 30; n++) {
      const today = addDays(TODAY, n);
      if (!comebackDue(list, [], today)) continue;
      days.push(n);
      list = comebackAnswered(list, 'knee', today, true);
    }
    expect(days).toEqual([0, 3, 6, 9, 12]);
    expect(list[0]!.done).toBe(5);
    expect(activeComebacks(list, [], addDays(TODAY, 14))).toEqual([]);
  });
  it('«Hoy no» no cuenta como hecho y no insiste mañana', () => {
    const list = comebackAnswered(started, 'knee', TODAY, false);
    expect(list[0]!.done).toBe(0);
    expect(comebackDue(list, [], addDays(TODAY, 1))).toBeNull();
    expect(comebackDue(list, [], addDays(TODAY, 2))).not.toBeNull();
  });
  it('sus ejercicios no cargan otra zona que sí duele', () => {
    expect(comebackSteps('knee', [])).toEqual(COMEBACK.knee);
    for (const a of Object.keys(JOINT) as Joint[])
      for (const b of Object.keys(JOINT) as Joint[]) if (a !== b) for (const s of comebackSteps(a, [hurts(b)])) expect(s.joints ?? [], `${a}, ${b}: ${s.name}`).not.toContain(b);
  });
});
