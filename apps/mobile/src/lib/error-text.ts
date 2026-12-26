// Lo que sale del teléfono cuando algo falla (decisión 0039): el error sin nada tuyo. Un mensaje puede traer pedazos de lo
// que escribiste (Postgres los pone entre comillas), un correo o un id: todo eso se borra antes de guardarlo o mandarlo.
export interface ErrorNote {
  message: string;
  /** La pantalla, con el nombre del archivo: «ejercicio/[id]», nunca el id. */
  screen: string;
  version: string;
}

export const MAX_MESSAGE = 200;
/** Cuántos esperan en el teléfono si no hay señal: los más nuevos. */
export const MAX_WAITING = 10;

export function cleanMessage(raw: unknown): string {
  const text = raw instanceof Error ? `${raw.name}: ${raw.message}` : String(raw);
  return text
    .split('\n')[0]!
    // «Key (columna)=(valor)» de Postgres: el valor es tuyo.
    .replace(/\(([^)=]+)\)=\(.*\)/g, '($1)=(<texto>)')
    // El renglón que Postgres rechazó, completo.
    .replace(/(contains) \(.*$/i, '$1 (<texto>)')
    .replace(/[^\s@]+@[^\s@]+/g, '<correo>')
    // Llaves. Abajo, cualquier palabra larguísima: nada que ayude a arreglar algo mide tanto.
    .replace(/\b(?:sb_|eyJ)[\w.-]+/g, '<llave>')
    .replace(/\b(?:https?|file|content|exp):\/\/\S+/gi, '<ruta>')
    .replace(/"[^"]*"|“[^”]*”|«[^»]*»|`[^`]*`|(?<![\p{L}\p{N}])'[^']*'/gu, '<texto>')
    // Comillas sin cerrar: se quita hasta el final.
    .replace(/["“«`].*$/u, '<texto>')
    .replace(/\b[0-9a-f]{8}-[0-9a-f-]{20,}\b/gi, '<id>')
    .replace(/[\w.+/=-]{41,}/g, '<largo>')
    .replace(/\d+(?:[.,:]\d+)*/g, '#')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_MESSAGE);
}

/** La pantalla sin sus datos: `['ejercicio', '[id]']` → «ejercicio/[id]». Los grupos «(tabs)» no dicen nada. */
export const screenOf = (segments: readonly string[]): string => segments.filter((s) => !s.startsWith('(')).join('/') || 'hoy';

/** Suma uno a los que esperan, sin repetir el mismo. */
export function addNote(waiting: ErrorNote[], note: ErrorNote): ErrorNote[] {
  if (!note.message) return waiting;
  const same = (n: ErrorNote) => n.message === note.message && n.screen === note.screen && n.version === note.version;
  return [...waiting.filter((n) => !same(n)), note].slice(-MAX_WAITING);
}

/**
 * La versión que va en un aviso de error: la de la app y los primeros ocho del id de la actualización, que es el mismo para todos los
 * que la tienen. Sin eso todos los errores decían «1.0.0» y no se sabía qué publicación los trajo (decisión 0075).
 */
export const versionTag = (version: string | undefined, updateId: string | null | undefined) => [version ?? '', updateId?.slice(0, 8)].filter(Boolean).join('+').slice(0, 40);
