// El permiso para guardar datos de salud: lo que te duele, cómo llegas y tus entrenos. La ley de datos personales
// de México pide consentimiento expreso para los datos sensibles, y la salud lo es (decisión 0020). Se pide con una
// casilla al crear la cuenta y, a quien ya la tenía, una vez al entrar (permiso.tsx).
// Se guarda en la cuenta (user_metadata) con la fecha y la versión del texto, para saber qué aceptó y cuándo.
import { EMPTY_ATHLETE, readBornYear } from '@rolar/core';
import type { User } from '@supabase/supabase-js';

import { PRIVACY_URL } from './links';
import type { Prefs } from './prefs';
import { isOffline } from './retry';

/**
 * Si el texto cambia de fondo, sube la versión: a quien aceptó una anterior se le pide otra vez, una vez (permiso.tsx).
 * Cambiar el nombre (Palestra, luego Pankra, luego Rolar; 28-nov-2026) no lo cambia de fondo. La 2 (6-dic-2026, decisión
 * 0030) suma tu peso, tus medidas y lo que comes, y para qué: lo que toca comer y cómo llegar a tu peso. La 3 (27-dic-2026,
 * docs/research/leyes.md) nombra lo que ya se guardaba sin decirse aquí: si te enfermas, lo que dices por voz y lo que le cuentas
 * al entrenador. Tu sueño y tu pulso no van: se leen en el teléfono y no se guardan (lib/health.ts).
 */
export const CONSENT_VERSION = 3;

export const CONSENT_TEXT =
  'Acepto que Rolar guarde lo que me duele, si me enfermo, cómo llego, mis entrenos y, si los uso, mi peso, mis medidas, lo que como, lo que diga por voz y lo que le cuente al entrenador. Son datos de salud, para decirme qué entrenar y qué comer.';

/**
 * Quién responde por los datos: nombre y domicilio, como en la política. Vacío hasta que el dueño lo dé; se llena junto con el
 * hueco de web/legal/index.html (docs/lanzamiento.md, «El hueco del responsable»).
 */
export const RESPONSABLE: string = '';

/** Va junto a la casilla: el aviso corto que pide la ley al recabar (art. 16-II); el completo es la política. */
export const CONSENT_NOTE = `${RESPONSABLE ? `Responde por tus datos ${RESPONSABLE}. ` : ''}No se venden ni se usan para anuncios. Puedes retirar tu permiso cuando quieras: la política dice cómo.`;

export const consentData = () => ({ health_consent_at: new Date().toISOString(), health_consent_version: CONSENT_VERSION });

export type ConsentData = ReturnType<typeof consentData>;

/** Un permiso guardado en el teléfono vale si es del texto de ahora. */
export const countsNow = (c: ConsentData | null | undefined): boolean => !!c && c.health_consent_version >= CONSENT_VERSION;

/** Aún no hay respuesta: sin señal, o la nube caída (5xx). No es un «no». */
export const noAnswerYet = (e: unknown): boolean => isOffline(e) || Number((e as { status?: unknown } | null)?.status) >= 500;

/** Manda el permiso. Sin respuesta lo guarda para después (consent-pending.ts); un «no» del servidor sí es un error. */
export async function sendConsent(update: (c: ConsentData) => Promise<unknown>, keep: (c: ConsentData) => void): Promise<unknown> {
  const data = consentData();
  const error = await update(data).catch((e: unknown) => e ?? new Error('sin detalle'));
  if (!error) return null;
  if (!noAnswerYet(error)) return error;
  keep(data);
  return null;
}

/** Aceptó el texto de ahora (o uno más nuevo). */
export const hasConsent = (user: Pick<User, 'user_metadata'> | null | undefined): boolean =>
  typeof user?.user_metadata?.health_consent_at === 'string' && Number(user.user_metadata.health_consent_version ?? 1) >= CONSENT_VERSION;

/** La política de privacidad de ahora (web/legal). Súbela si cambia: la app lo avisa una vez a quien ya tenía cuenta. */
export const POLICY_VERSION = 5;
export const POLICY_NEWS =
  'Rolar ahora es para mayores de 18. La política dice qué datos son de salud, quién los procesa, cómo pedirlos o borrarlos y qué se queda solo en tu teléfono.';

/** Los términos de uso (web/legal/terminos.html). Se enlazan al crear la cuenta. */
export const TERMS_URL = `${PRIVACY_URL}terminos.html`;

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
