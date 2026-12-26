// Lo que comparten las tres Edge Functions al responder.

/** Lo que se le dice a quien llama cuando algo falla por dentro. */
export const INTERNAL = 'Algo falló de nuestro lado. Inténtalo otra vez en un rato.';

/**
 * El motivo de verdad (un secreto que falta, lo que dijo la base o el proveedor) va al registro de la función, que solo ve
 * el dueño en Supabase; afuera solo sale INTERNAL. Antes salía entero, y eso le cuenta a cualquiera cómo está hecho por dentro.
 */
export function logInternal(where: string, e: unknown): string {
  console.error(`${where}: ${e instanceof Error ? e.message : typeof e === 'string' ? e : JSON.stringify(e)}`);
  return INTERNAL;
}

/** Más de lo que mide cualquier petición de la app: lo que pase de aquí no se lee. */
export const MAX_BODY_BYTES = 16_384;

/** El cuerpo JSON, o null si no es JSON o pasa del tope (también si no dice cuánto mide o miente). */
export async function readJson<T>(req: Request): Promise<T | null> {
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY_BYTES || !req.body) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = req.body.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    const all = new Uint8Array(size);
    let at = 0;
    for (const c of chunks) {
      all.set(c, at);
      at += c.byteLength;
    }
    return JSON.parse(new TextDecoder().decode(all)) as T;
  } catch {
    return null;
  }
}
