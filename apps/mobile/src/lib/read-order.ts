// Qué lectura de la nube vale. Con mala señal, una lectura vieja puede llegar después de una nueva, o después de que el
// buzón subió algo que ella no alcanzó a ver: guardarla borraba de la pantalla un entreno que sí estaba en la nube.
export class ReadOrder {
  private last = 0;
  private floor = new Map<string, number>();

  /** Empieza una lectura: su número. */
  start(): number {
    return ++this.last;
  }

  /** Lo guardado cambió aquí: lo que se empezó a leer antes ya no vale. */
  changed(key: string) {
    this.floor.set(key, this.last);
  }

  /** ¿Se guarda lo que trajo esta lectura? */
  accept(key: string, read: number): boolean {
    if (read <= (this.floor.get(key) ?? 0)) return false;
    this.floor.set(key, read);
    return true;
  }
}
