import { describe, expect, it } from 'vitest';

import { techniqueOfWeek } from './bjjtech';
import { intentionIdeas } from './intention';
import { levelInfo, polishing, withLevel } from './techlevel';

const TODAY = '2026-11-27';

describe('niveles de técnica', () => {
  it('se marca, se cambia y tocar el mismo lo quita, sin mover las demás', () => {
    const one = withLevel({ toreando_pass: 'seen' }, 'scissor_sweep', 'drilling');
    expect(one).toEqual({ toreando_pass: 'seen', scissor_sweep: 'drilling' });
    expect(withLevel(one, 'scissor_sweep', 'game').scissor_sweep).toBe('game');
    expect(withLevel(one, 'scissor_sweep', 'drilling')).toEqual({ toreando_pass: 'seen' });
    expect(levelInfo('game')?.label).toBe('Es mi juego');
    expect(levelInfo(undefined)).toBeNull();
  });

  it('se pule primero la que ya sale; vista o ya tuya no cuentan', () => {
    expect(polishing({ scissor_sweep: 'drilling', rear_naked_choke: 'landing' })?.id).toBe('rear_naked_choke');
    expect(polishing({ scissor_sweep: 'seen', hip_bump_sweep: 'game' })).toBeNull();
    expect(polishing({ ya_no_existe: 'drilling' })).toBeNull();
  });

  it('la que pules se propone antes que la de la semana, y la que ya es tu juego no se propone', () => {
    const week = techniqueOfWeek('white', TODAY).technique;
    expect(intentionIdeas([], 'white', TODAY, { rear_naked_choke: 'drilling' }).slice(0, 2)).toEqual(['mataleón', week.name.toLowerCase()]);
    expect(intentionIdeas([], 'white', TODAY, { [week.id]: 'game' })).toEqual(['retener la guardia', 'salir de abajo']);
  });
});
