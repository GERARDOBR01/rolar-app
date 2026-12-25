import { describe, expect, it } from 'vitest';

import type { Activity } from './activity';
import type { PainSpan } from './pains';
import { painTriggers } from './paintrigger';
import { bjj, daysAgo, LEG_DAY, PUSH_DAY, TODAY } from './test-helpers';

const pain = (joint: PainSpan['joint'], ago: number, lasted = 1): PainSpan => ({ joint, level: 2, started_on: daysAgo(ago), ended_on: daysAgo(ago - lasted) });
/** Pierna cada diez días y empuje en medio, durante cuatro meses. */
const TRAINING: Activity[] = Array.from({ length: 12 }, (_, k) => [LEG_DAY(10 * k + 5), PUSH_DAY(10 * k + 10)]).flat();

describe('después de qué te duele', () => {
  it('lo dice si casi siempre empezó tras lo mismo', () => {
    const spans = [pain('knee', 4), pain('knee', 25), pain('knee', 44), pain('knee', 65), pain('knee', 90)];
    expect(painTriggers(spans, TRAINING, TODAY)).toEqual([
      { joint: 'knee', kind: 'focus', hits: 4, times: 5, line: 'La rodilla: 4 de 5 veces empezó el día de pierna o al siguiente.' },
    ]);
  });
  it('con dos veces, o repartido, no dice nada', () => {
    expect(painTriggers([pain('knee', 4), pain('knee', 25)], TRAINING, TODAY)).toEqual([]);
    expect(painTriggers([pain('knee', 7), pain('knee', 25), pain('knee', 50), pain('knee', 73)], TRAINING, TODAY)).toEqual([]);
  });
  it('si ruedas casi diario, que caiga después de rolar no dice nada', () => {
    const daily = Array.from({ length: 100 }, (_, k) => k).filter((k) => k % 7 !== 0).map((k) => bjj(k, 'mixed'));
    expect(painTriggers([10, 24, 38, 52, 66].map((n) => pain('elbow', n)), daily, TODAY)).toEqual([]);
  });
  it('tener solo las últimas clases no lo inventa: lo de antes no cuenta', () => {
    const daily = Array.from({ length: 40 }, (_, k) => k).filter((k) => k % 7 !== 0).map((k) => bjj(k, 'mixed'));
    expect(painTriggers([4, 10, 18, 24, 32].map((n) => pain('elbow', n)), [...TRAINING, ...daily], TODAY)).toEqual([]);
  });
  it('un dolor que vuelve a los dos días es el mismo', () => {
    expect(painTriggers([pain('knee', 5), pain('knee', 4, 0), pain('knee', 24), pain('knee', 25, 0)], TRAINING, TODAY)).toEqual([]);
  });
  it('sin nada anotado, nada', () => {
    expect(painTriggers([], TRAINING, TODAY)).toEqual([]);
    expect(painTriggers([pain('knee', 3)], [], TODAY)).toEqual([]);
  });
});
