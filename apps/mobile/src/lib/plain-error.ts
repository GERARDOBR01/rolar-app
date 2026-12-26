// Lo que se le dice a la persona cuando algo falla: qué pasó y qué hacer, en una línea (docs/ESENCIA.md). Lo que dicen la red y
// Postgres viene en inglés y no le sirve a nadie en el gym. El detalle va al aviso de error (error-text.ts), no a la pantalla.
import { isOffline } from './retry';

export const OFFLINE_TEXT = 'Sin conexión. Se intenta solo en cuanto vuelva la señal.';
export const CLOUD_TEXT = 'La nube no contestó bien. Intenta otra vez en un momento.';

export function plainError(e: unknown): string {
  const message = e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : String(e);
  if (isOffline(e instanceof Error ? e : message) || /abort|timed? ?out/i.test(message)) return OFFLINE_TEXT;
  // Los nuestros ya vienen en español y dicen qué hacer, también los de la base (`raise exception`: P0001). Los demás de
  // Postgres y PostgREST traen su `code`.
  const code = e && typeof e === 'object' && 'code' in e ? String((e as { code: unknown }).code ?? '') : '';
  return (code === 'P0001' || (!code && e instanceof Error)) && /[áéíóúñ¿]|\b(?:el|la|no|tu|de|que)\b/i.test(message) ? message : CLOUD_TEXT;
}
