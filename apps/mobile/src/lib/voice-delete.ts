// Borrar una sesión contada con la voz se lleva también su audio y lo que se entendió: lo pidió el dueño (27-dic-2026,
// decisión 0082). El orden importa: el archivo antes que su fila, porque la fila es la que dice dónde está. Si algo falla
// a la mitad, el buzón lo repite entero y repetirlo no hace daño.
export interface VoiceDeleteDeps {
  /** La grabación de esa lectura, o null si ya no está. */
  recordingOf(parseId: string): Promise<{ id: string; storage_path: string } | null>;
  deleteSession(parseId: string): Promise<void>;
  removeAudio(path: string): Promise<void>;
  /** Con la fila se van sus lecturas (on delete cascade). */
  deleteRecording(id: string): Promise<void>;
}

export async function deleteVoiceSession(parseId: string, deps: VoiceDeleteDeps): Promise<void> {
  const rec = await deps.recordingOf(parseId);
  await deps.deleteSession(parseId);
  if (!rec) return;
  await deps.removeAudio(rec.storage_path);
  await deps.deleteRecording(rec.id);
}
