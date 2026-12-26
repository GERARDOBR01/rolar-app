// Lo último que se leyó o escribió de cada llave de la memoria del teléfono, ya abierto. Un año de historia son cientos de
// KB: abrirlo del disco en cada pantalla hacía lenta la pestaña Tú (decisión 0071). Quien lo recibe no lo modifica.
interface Kept {
  json: string;
  value: unknown;
  savedAt: number;
}

export class Memo {
  private kept = new Map<string, Kept>();
  /** Lo que ya se buscó en el disco y no está: no se vuelve a buscar en cada pintada. */
  private missing = new Set<string>();

  get(key: string): Kept | undefined {
    return this.kept.get(key);
  }

  absent(key: string): boolean {
    return this.missing.has(key);
  }

  notFound(key: string) {
    this.missing.add(key);
  }

  /** Lo que salió del disco. */
  opened(key: string, json: string, savedAt: number): Kept {
    const k = { json, value: JSON.parse(json) as unknown, savedAt };
    this.kept.set(key, k);
    return k;
  }

  /**
   * Guarda y dice si cambió. Si la nube contesta lo mismo de siempre, se queda el valor de antes, el mismo objeto: así
   * nadie vuelve a pintar ni a sumar un año de historia para llegar a lo mismo.
   */
  put(key: string, value: unknown, savedAt: number): { json: string; value: unknown; changed: boolean } {
    const json = JSON.stringify(value);
    this.missing.delete(key);
    const before = this.kept.get(key);
    if (before && before.json === json) {
      before.savedAt = savedAt;
      return { json, value: before.value, changed: false };
    }
    this.kept.set(key, { json, value, savedAt });
    return { json, value, changed: true };
  }

  forget(key?: string) {
    if (key === undefined) {
      this.kept.clear();
      this.missing.clear();
    } else {
      this.kept.delete(key);
      this.missing.delete(key);
    }
  }
}
