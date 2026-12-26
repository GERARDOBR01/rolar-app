// Cómo entrenas, también en tu cuenta: al reinstalar o cambiar de teléfono, la bienvenida no vuelve a salir y la app
// recuerda tu meta, tus días, tu cinta… Se guarda en la cuenta (user_metadata, como el permiso de salud) con la hora del
// último cambio, y gana lo más nuevo. Lo de este teléfono se queda aquí: la foto y el nombre (la política de privacidad
// promete que no salen), los avisos y Health Connect (cada teléfono tiene los suyos).
import type { Prefs } from './prefs';

/** Lo que viaja con tu cuenta. Lo demás de `Prefs` es de este teléfono. */
export const CLOUD_KEYS = [
  'mode',
  'unit',
  'rest',
  'restStart',
  'gear',
  'style',
  'goal',
  'gymDays',
  'experience',
  'place',
  'minutes',
  'bjj',
  'belt',
  'onboarded',
  'welcome',
  'look',
  'painChecks',
  'sick',
  'techLevels',
  'athlete',
  'guardianAt',
  'policy',
] as const satisfies readonly (keyof Prefs)[];

export type CloudPrefs = Partial<Pick<Prefs, (typeof CLOUD_KEYS)[number]>>;

/** Lo guardado en la cuenta: las preferencias y cuándo cambiaron (ms). */
export interface CloudCopy {
  prefs: CloudPrefs;
  at: number;
}

export function cloudPart(p: Partial<Prefs>): CloudPrefs {
  const out: Record<string, unknown> = {};
  for (const k of CLOUD_KEYS) if (p[k] !== undefined) out[k] = p[k];
  return out as CloudPrefs;
}

/** La copia de la cuenta, si la hay y tiene forma de serlo. */
export function readCloudCopy(meta: Record<string, unknown> | undefined): CloudCopy | null {
  const c = meta?.prefs as Partial<CloudCopy> | undefined;
  if (!c || typeof c !== 'object' || typeof c.at !== 'number' || !c.prefs || typeof c.prefs !== 'object') return null;
  return { prefs: cloudPart(c.prefs as Partial<Prefs>), at: c.at };
}

// Igual sin importar el orden de las llaves: Postgres (jsonb) las reordena.
function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v && typeof v === 'object')
    return `{${Object.keys(v)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`)
      .join(',')}}`;
  return JSON.stringify(v);
}

export const sameCloudPrefs = (a: CloudPrefs, b: CloudPrefs) => canonical(a) === canonical(b);

/**
 * Qué hacer al abrir la sesión:
 * - 'pull': la cuenta trae algo más nuevo (o el teléfono no tiene nada: reinstalaste) y se copia aquí;
 * - 'push': lo de aquí es más nuevo y la cuenta no lo tiene (o no se pudo subir sin señal);
 * - 'none': ya son iguales, o no hay nada en ningún lado.
 */
export function syncAction(
  local: { value: Partial<Prefs>; savedAt: number } | null,
  cloud: CloudCopy | null,
): 'pull' | 'push' | 'none' {
  if (!local) return cloud ? 'pull' : 'none';
  // Un teléfono que nunca pasó por la bienvenida no tiene nada que valga subir sobre lo de la cuenta.
  if (!cloud) return local.value.onboarded ? 'push' : 'none';
  if (sameCloudPrefs(cloudPart(local.value), cloud.prefs)) return 'none';
  // Sin la bienvenida contestada en ningún lado, gana lo más nuevo: el año que dijiste sin señal no se pide otra vez.
  if (!local.value.onboarded && cloud.prefs.onboarded) return 'pull';
  return cloud.at > local.savedAt ? 'pull' : 'push';
}

/** El aviso de los días de gym que toca tener puesto, o null: apagado, sin días o enfermo. */
export const reminderOf = (p: Pick<Prefs, 'reminder' | 'gymDays' | 'sick'>): { days: number[]; hour: number } | null =>
  p.reminder === null || !p.gymDays?.length || (p.sick && p.sick.until === null) ? null : { days: p.gymDays, hour: p.reminder };

/** Lo de la cuenta sobre lo de este teléfono, sin tocar lo que solo es de aquí (foto, nombre, avisos). */
export const withCloud = (local: Partial<Prefs> | undefined, cloud: CloudPrefs): Partial<Prefs> => ({ ...(local ?? {}), ...cloud });
