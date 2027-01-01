# 0097. La voz se mide por minutos, no por peso

**Fecha:** 2027-01-01. **Estado:** aceptada. Completa la [0069](0069-seguridad-antes-de-abrir.md).

- **El hueco:** la cuota gratis de la IA se gasta por minuto de audio y es de todos, y el tope solo contaba archivos y su peso.
- **Decisión:** la función cuenta cuánto dura el audio antes de mandarlo al oído (`packages/parser/src/audio.ts`). Pasa hasta seis minutos: la app
  graba cinco. No le cree a lo que el archivo dice de sí mismo: cuenta sus cuadros.
- **Lo que cuesta:** solo entiende lo que graba la app de Android, MP4 con AAC. Otro formato no se procesa, y el teléfono lo dice. Si un día hay
  versión web o de iPhone, se revisa aquí.
- **No resuelve** que muchas cuentas juntas gasten la cuota: cada una puede procesar 12 audios al día.
- **Empieza a valer** al desplegar `parse-recording`, que espera a que se mida `gym-5`.
