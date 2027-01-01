// Lo que el lector de pantalla dice de tu Atleta: qué hace y cómo viene (decisión 0087).
import { FRESH, wrapsText, type AthleteLook } from '@rolar/core';

import type { Pose } from '../figures';

const DOES: Record<Pose, string> = {
  push: 'Tu Atleta sube dos mancuernas',
  pull: 'Tu Atleta hace dominadas',
  legs: 'Tu Atleta hace sentadilla',
  rest: 'Tu Atleta descansa con la toalla al cuello',
  bjj: 'Tu Atleta está en guardia, de kimono y con tu cinta',
};

/** «Tu Atleta hace sentadilla y se mueve con calma, con la rodilla vendada». Nunca «cansado»: eso lo dices tú, no el dibujo. */
export const spriteAlt = (pose: Pose, bearing: AthleteLook = FRESH): string =>
  [`${DOES[pose]}${bearing.loaded ? ' y se mueve con calma' : ''}`, wrapsText(bearing.wraps)].filter(Boolean).join(', ');
