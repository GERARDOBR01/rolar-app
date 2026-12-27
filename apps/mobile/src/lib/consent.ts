// El permiso para guardar datos de salud: lo que te duele, cómo llegas y tus entrenos. La ley de datos personales
// de México pide consentimiento expreso para los datos sensibles, y la salud lo es (decisión 0020). Se pide con una
// casilla al crear la cuenta y, a quien ya la tenía, una vez al entrar (permiso.tsx).
// Se guarda en la cuenta (user_metadata) con la fecha y la versión del texto, para saber qué aceptó y cuándo.
import { EMPTY_ATHLETE, readBornYear } from '@rolar/core';
import type { User } from '@supabase/supabase-js';

import type { Prefs } from './prefs';

/**
 * Si el texto cambia de fondo, sube la versión: a quien aceptó una anterior se le pide otra vez, una vez (permiso.tsx).
 * Cambiar el nombre (Palestra, luego Pankra, luego Rolar; 28-nov-2026) no lo cambia de fondo. La 2 (6-dic-2026, decisión
 * 0030) suma tu peso, tus medidas y lo que comes, y para qué: lo que toca comer y cómo llegar a tu peso.
 */
export const CONSENT_VERSION = 2;

export const CONSENT_TEXT =
  'Acepto que Rolar guarde lo que me duele, cómo llego, mis entrenos y, si los anoto, mi peso, mis medidas y lo que como, que son datos de salud, para decirme qué entrenar y qué comer.';

export const consentData = () => ({ health_consent_at: new Date().toISOString(), health_consent_version: CONSENT_VERSION });

/** Aceptó el texto de ahora (o uno más nuevo). */
export const hasConsent = (user: Pick<User, 'user_metadata'> | null | undefined): boolean =>
  typeof user?.user_metadata?.health_consent_at === 'string' && Number(user.user_metadata.health_consent_version ?? 1) >= CONSENT_VERSION;

/** La política de privacidad de ahora (web/legal). Súbela si cambia: la app lo avisa una vez a quien ya tenía cuenta. */
export const POLICY_VERSION = 3;
export const POLICY_NEWS = 'Dice cómo se guarda tu Atleta (piel, pelo y peinado), solo en tu teléfono; por qué pedimos el año en que naciste, y cómo llevarte tus datos.';

/** Lo que se guarda de tu edad: el año y, si eres menor, cuándo dijiste que tu mamá, tu papá o tu tutor lo acepta. */
export const ageData = (bornYear: number, minor: boolean, athlete = EMPTY_ATHLETE): Pick<Prefs, 'athlete' | 'guardianAt' | 'policy'> => ({
  athlete: { ...athlete, born_year: bornYear },
  guardianAt: minor ? new Date().toISOString() : null,
  policy: POLICY_VERSION,
});

/** Ya dijo su año y puede usar Rolar: es mayor de edad, o menor con permiso. */
export function hasAge(p: Pick<Prefs, 'athlete' | 'guardianAt'>, today: string): boolean {
  const age = readBornYear(p.athlete.born_year, today);
  return age === 'adult' || (age === 'minor' && !!p.guardianAt);
}
