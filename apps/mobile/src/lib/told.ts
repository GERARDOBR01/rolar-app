// Contar la hoja con la voz. La hoja se queda como está hasta que el audio ya quedó en el teléfono, también sin señal:
// si regresas sin grabar, o no se pudo guardar, no se pierde nada y tu plan no avanza.
import { clearDraft, readDraft } from './draft';
import { reportError } from './errors';
import { markTemplateUsed } from './templates';

/** `save` guarda el audio (truena si no se pudo). `sheet` es la hoja de donde saliste, si saliste de una. */
export function keepTold(save: () => void, userId: string | undefined, sheet: string | undefined) {
  save();
  if (!userId || !sheet) return;
  try {
    const d = readDraft(userId);
    if (d?.id !== sheet) return;
    // Contarla con la voz también es hacerla: tu plan sigue con la siguiente.
    if (d.template) markTemplateUsed(userId, d.template, d.started_at);
    clearDraft(userId);
  } catch (e) {
    // El audio ya está a salvo: no se dice que falló.
    reportError(e);
  }
}
