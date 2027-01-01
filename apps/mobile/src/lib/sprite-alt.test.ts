import { describe, expect, it } from 'vitest';

import type { Pose } from '../figures';

import { spriteAlt } from './sprite-alt';

const POSES: Pose[] = ['push', 'pull', 'legs', 'rest', 'bjj'];

describe('lo que el lector dice de tu Atleta', () => {
  it('dice qué hace', () => expect(spriteAlt('legs')).toBe('Tu Atleta hace sentadilla'));
  it('con venda, dice dónde', () => expect(spriteAlt('legs', { loaded: false, wraps: ['knee'] })).toBe('Tu Atleta hace sentadilla, con la rodilla vendada'));
  it('cargado, se mueve con calma', () => expect(spriteAlt('pull', { loaded: true, wraps: [] })).toBe('Tu Atleta hace dominadas y se mueve con calma'));
  it('nunca dice cansado, ni de qué lado', () => {
    for (const pose of POSES) expect(spriteAlt(pose, { loaded: true, wraps: ['shoulder', 'ankle'] })).not.toMatch(/cansad|izquierd|derech/i);
  });
});
