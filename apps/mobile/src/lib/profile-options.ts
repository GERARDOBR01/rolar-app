// Las opciones de cómo entrenas, iguales en la bienvenida y en Tú.
import {
  BJJ_KIND_NAME,
  capitalize,
  EXPERIENCE_HELP,
  EXPERIENCE_NAME,
  EXPERIENCES,
  GOAL_HELP,
  GOAL_NAME,
  GOALS,
  PLACE_NAME,
  PLACES,
  type BjjKind,
  type Energy,
  type Experience,
  type Place,
  type TrainingGoal,
} from '@rolar/core';

import type { Look, Prefs } from './prefs';

export const MODES: { value: Prefs['mode']; label: string }[] = [
  { value: 'sheet', label: 'Con la hoja' },
  { value: 'guided', label: 'Guiado' },
];

export const MODE_HELP: Record<Prefs['mode'], string> = {
  sheet: 'El día entero de un vistazo, con el peso y la intensidad de cada serie. Sin descansos ni avisos: al terminar, un toque.',
  guided: 'Una serie a la vez: la marcas al terminarla. El descanso arranca solo o cuando lo pidas.',
};

/** Cómo llegas hoy: en Hoy y en el entrenador. Cansado hace el día suave. */
export const ENERGY: { value: Energy; label: string }[] = [
  { value: 'low', label: 'Cansado' },
  { value: 'normal', label: 'Normal' },
  { value: 'high', label: 'Con energía' },
];

export const REST_STARTS: { value: Prefs['restStart']; label: string }[] = [
  { value: 'auto', label: 'Solo' },
  { value: 'manual', label: 'Cuando lo pida' },
];

export const REST_START_HELP: Record<Prefs['restStart'], string> = {
  auto: 'Al marcar una serie arranca el reloj.',
  manual: 'Marcar una serie no arranca nada. Si quieres el reloj, toca «Descansar».',
};

export const MINUTES: { value: number; label: string }[] = [
  { value: 30, label: '30 min' },
  { value: 45, label: '45 min' },
  { value: 60, label: '1 hora' },
  { value: 90, label: '1:30' },
];

/** Cómo se pintan las personas (decisión 0023). */
export const LOOK_OPTIONS: { value: Look; label: string }[] = [
  { value: 'lugares', label: 'Lugares' },
  { value: 'atardecer', label: 'Atardecer' },
  { value: 'emblema', label: 'Emblema' },
];
export const LOOK_HELP: Record<Look, string> = {
  lugares: 'Cada día un lugar impreso: la academia o el tatami si ruedas; el hierro o el sótano si vas al gym.',
  atardecer: 'Tu monito en un disco con el sol y el papel impreso.',
  emblema: 'Tu monito en el disco, con el color de qué tan cerca está el tapete.',
};

/** El aviso de los días de gym: 0 es «sin aviso». En la bienvenida, pocas horas; en Tú, todas las comunes. */
export const REMINDER_QUICK: { value: number; label: string }[] = [
  { value: 0, label: 'No' },
  { value: 7, label: '7:00' },
  { value: 13, label: '13:00' },
  { value: 18, label: '18:00' },
  { value: 20, label: '20:00' },
];
export const REMINDER_HOURS: { value: number; label: string }[] = [
  { value: 0, label: 'Sin aviso' },
  ...[6, 7, 8, 9, 12, 13, 14, 16, 17, 18, 19, 20, 21].map((h) => ({ value: h, label: `${h}:00` })),
];

export const BJJ_KINDS: { value: BjjKind; label: string }[] = (['technique', 'sparring', 'mixed'] as BjjKind[]).map((value) => ({
  value,
  label: capitalize(BJJ_KIND_NAME[value]),
}));

/** Para qué entrenas, tu experiencia y dónde: iguales en la bienvenida y en Tú (decisión 0017). */
export const GOAL_OPTIONS: { value: TrainingGoal; label: string; help: string }[] = GOALS.map((value) => ({ value, label: GOAL_NAME[value], help: GOAL_HELP[value] }));
export const EXPERIENCE_OPTIONS: { value: Experience; label: string; help: string }[] = EXPERIENCES.map((value) => ({
  value,
  label: EXPERIENCE_NAME[value],
  help: EXPERIENCE_HELP[value],
}));
export const PLACE_OPTIONS: { value: Place; label: string }[] = PLACES.map((value) => ({ value, label: PLACE_NAME[value] }));
