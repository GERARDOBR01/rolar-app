// Cómo se ve tu Atleta: piel, pelo y peinado (decisión 0080). Lo escoges en Tú, si quieres, y se queda en este teléfono:
// no va con las preferencias de la cuenta, ni a la IA, ni al archivo de tus datos, ni a los reportes de fallas.
// Tiene su propia llave: dentro de `prefs`, cambiar el pelo movería la hora de lo guardado y le ganaría a cambios más
// nuevos hechos en otro teléfono (prefs-cloud.ts).
import { HAIR_STYLES, type HairStyle } from '../figures/hair';
import { HAIR_TONES, SKIN_TONES, type HairTone, type SkinTone } from '../theme';

import { useSaved, writeCache } from './cache';
import { useSession } from './session';

export interface Buddy {
  skin: SkinTone;
  hair: HairTone;
  cut: HairStyle;
}

/** El Atleta de siempre: el de quien no ha escogido. */
export const DEFAULT_BUDDY: Buddy = { skin: SKIN_TONES[0], hair: HAIR_TONES[0], cut: HAIR_STYLES[0] };

export const buddyKey = (userId: string) => `monito:${userId}`;

const known = <T extends string>(options: readonly T[], value: unknown): T => (options.includes(value as T) ? (value as T) : options[0]!);

/** Lo guardado, con lo que no se conozca en su valor de siempre: una versión más nueva pudo guardar otro peinado. */
export function toBuddy(saved: unknown): Buddy {
  const s = (saved && typeof saved === 'object' ? saved : {}) as Partial<Record<keyof Buddy, unknown>>;
  return { skin: known(SKIN_TONES, s.skin), hair: known(HAIR_TONES, s.hair), cut: known(HAIR_STYLES, s.cut) };
}

export function useBuddy(): Buddy {
  const userId = useSession().session?.user.id;
  return toBuddy(useSaved<Buddy>(userId ? buddyKey(userId) : null));
}

export const saveBuddy = (userId: string, buddy: Buddy) => writeCache(buddyKey(userId), buddy);
