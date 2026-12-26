// Tu próximo torneo: el gym se acomoda a las semanas que faltan (decisión 0021).
// Lo que dice la investigación (docs/research/fuerza-para-competir.md): antes de competir, 1 a 3 semanas con 40 a 60%
// menos volumen y el mismo peso; la fuerza máxima es de lo que más separa a la élite del jiu jitsu, así que lejos del
// torneo se construye y cerca se mantiene. En el campamento el tapete sube: el gym no debe quitarle piernas ni agarre.
//
// | Fase       | Cuándo                       | El gym                                                   |
// |------------|------------------------------|----------------------------------------------------------|
// | construir  | más de 6 semanas antes       | normal: es cuando más fuerza se gana                      |
// | campamento | de 6 semanas a 15 días antes | mismo peso, un tercio menos de series y sin fallo (0037)  |
// | afinar     | de 14 a 3 días antes         | la puesta a punto: la mitad del volumen y sin fallo       |
// | torneo     | los 2 días antes y el día    | descanso del gym: llegar fresco                           |
// | recuperar  | la semana después            | suave                                                    |
import { capitalize, daysBetween, longDate, weekday, addDays } from './dates';

export type CampPhase = 'build' | 'camp' | 'taper' | 'fight' | 'recover';

/** Desde cuántos días antes empieza el campamento (6 semanas) y la puesta a punto. */
export const CAMP_DAYS = 42;
export const TAPER_START = 14;
/** Los últimos días sin gym y los días de recuperación después. */
export const FIGHT_DAYS = 2;
export const RECOVER_DAYS = 6;

export interface Camp {
  phase: CampPhase;
  /** Días que faltan; negativo si ya pasó. */
  days: number;
}

/** La fase de hoy, o null sin torneo o si ya pasó hace más de una semana. */
export function campFor(today: string, tournamentOn: string | null | undefined): Camp | null {
  if (!tournamentOn) return null;
  const days = daysBetween(today, tournamentOn);
  if (days < -RECOVER_DAYS) return null;
  if (days < 0) return { phase: 'recover', days };
  if (days <= FIGHT_DAYS) return { phase: 'fight', days };
  if (days <= TAPER_START) return { phase: 'taper', days };
  if (days <= CAMP_DAYS) return { phase: 'camp', days };
  return { phase: 'build', days };
}

/** Si un torneo ya manda cuánto se entrena. Uno lejano o que ya pasó no quita la semana ligera (decisión 0077). */
export function campRules(today: string, tournamentOn: string | null | undefined): boolean {
  const camp = campFor(today, tournamentOn);
  return camp !== null && camp.phase !== 'build';
}

const weeksText = (days: number) => {
  const w = Math.round(days / 7);
  return w <= 1 ? 'una semana' : `${w} semanas`;
};

/** La frase para Hoy. La de «construir» solo anima: no cambia nada del día. */
export function campLine({ phase, days }: Camp): string {
  switch (phase) {
    case 'build':
      return `Faltan ${weeksText(days)} para tu torneo: es cuando más fuerza se construye.`;
    case 'camp':
      return `Campamento: faltan ${weeksText(days)} para tu torneo. Mismo peso, menos series y sin fallo.`;
    case 'taper':
      return `Tu torneo es en ${days} días: puesta a punto, menos volumen y sin llegar al fallo.`;
    case 'fight':
      return days === 0 ? 'Hoy es tu torneo: el gym, otro día.' : days === 1 ? 'Mañana es tu torneo: descansa del gym y llega fresco.' : `Tu torneo es en ${days} días: descansa del gym y llega fresco.`;
    case 'recover': {
      const ago = -days;
      return ago === 1 ? 'Tu torneo fue ayer: esta semana, suave.' : `Tu torneo fue hace ${ago} días: esta semana, suave.`;
    }
  }
}

/**
 * Las fechas para elegir tu torneo: los sábados y domingos de las próximas semanas (casi todos son en fin de semana).
 * Si el que tienes guardado no está en la lista (otro día de la semana, o lejano), va primero para que se vea.
 */
export function tournamentChoices(today: string, current: string | null = null, weeks = 20): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = [];
  for (let n = 1; n <= weeks * 7; n++) {
    const d = addDays(today, n);
    const w = weekday(d);
    if (w === 6 || w === 0) out.push({ value: d, label: tournamentLabel(d, today) });
  }
  if (current && !out.some((o) => o.value === current)) out.unshift({ value: current, label: tournamentLabel(current, today) });
  return out;
}

/** «Sábado 13 de diciembre · en 2 semanas». */
export function tournamentLabel(date: string, today: string): string {
  const days = daysBetween(today, date);
  const when = days < 0 ? 'ya pasó' : days === 0 ? 'hoy' : days === 1 ? 'mañana' : days < 7 ? `en ${days} días` : `en ${weeksText(days)}`;
  return `${capitalize(longDate(date, today))} · ${when}`;
}
