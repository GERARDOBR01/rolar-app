// Cuando te enfermas (decisión 0061): ni gym ni tapete hasta que digas que ya estás bien, y luego unas sesiones suaves para
// volver. Rolar no diagnostica: dice qué no hacer y cuándo ir al médico. Cuántas sesiones suaves es criterio nuestro. Puro.
import { dateOf, type Activity } from './activity';
import { daysBetween } from './dates';

/** Desde cuándo y hasta cuándo (YYYY-MM-DD, los dos cuentan). `until` null: sigues enfermo. */
export interface Sick {
  since: string;
  until: string | null;
}

/** Pasado este tiempo desde que te sentiste bien, ya no se habla de eso (de una pausa larga se encarga la de siempre). */
const BACK_DAYS = 14;
/** Con tantos días así, que lo vea un médico. */
const LONG_SICK_DAYS = 7;

export type SickPhase = { phase: 'sick'; days: number } | { phase: 'back'; days: number };

/** En qué vas: enfermo, volviendo, o null. */
export function sickPhase(sick: Sick | null | undefined, activities: Activity[], today: string): SickPhase | null {
  if (!sick || sick.since > today) return null;
  if (!sick.until) return { phase: 'sick', days: daysBetween(sick.since, today) + 1 };
  const days = daysBetween(sick.since, sick.until) + 1;
  if (daysBetween(sick.until, today) > BACK_DAYS) return null;
  const done = activities.filter((a) => a.type === 'gym' && dateOf(a) >= sick.until!).length;
  // Un par de días: una sesión suave. Cerca de una semana: dos. Más: tres.
  return done < (days <= 2 ? 1 : days <= 6 ? 2 : 3) ? { phase: 'back', days } : null;
}

/** Por qué hoy se descansa, y cuándo ir al médico. */
export function sickLines(days: number): string[] {
  return [
    'Ni gym ni tapete: en el tapete, además, se contagia.',
    days >= LONG_SICK_DAYS ? `Llevas ${days} días así: que te vea un médico.` : 'Con fiebre alta, dolor de pecho o falta de aire, que te vea un médico.',
  ];
}

/** «me enfermé», «tengo gripa», «ando con fiebre». «Ya no estoy enfermo» no cuenta. */
export function saysSick(text: string): boolean {
  const t = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/\b(no|sin|ya no|despues|estuve|estaba|tuve)\b[^.,;]{0,24}\b(enferm|grip|fiebre|calentura|covid|resfri)/.test(t)) return false;
  return /\b(me enferme|(estoy|ando|sigo|amaneci) (muy |bien |medio |algo )?enferm[oa]|(tengo|traigo|con|me dio) (la |una |mucha )?(gripa|gripe|fiebre|calentura|covid|influenza|resfriado))\b/.test(t);
}
