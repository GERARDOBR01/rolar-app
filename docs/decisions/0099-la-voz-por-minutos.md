# 0099. La voz se mide por minutos, y la cuota de la IA tiene tope para todos

**Fecha:** 2027-01-01. **Estado:** aceptada. Completa la [0069](0069-lista-para-ensenarla.md).

- **El hueco:** la cuota gratis de la IA se gasta por minuto de audio y es de todos. El tope contaba archivos y su peso, y era solo por persona:
  una cuenta podía gastar casi todo el día, y borrarla y hacerla otra vez empezaba de cero.
- **Medir antes de oír:** la función cuenta cuánto dura el audio (`packages/parser/src/audio.ts`) y pasa hasta seis minutos: la app graba cinco.
  Cuenta los cuadros, no le cree a la duración que dice el archivo.
- **Apartar lo que cuesta:** cada audio o pregunta aparta su costo antes de llamar a la IA (`take_ai_turn`). Una persona llega a una cuarta parte
  del día; entre todas, a 9 000 de las 10 000 unidades gratis. El contador de todos no tiene dueño, así que borrar la cuenta no lo regresa.
- **Si la IA no contesta** (sin cuota, caída), el audio no se da por procesado: el teléfono guarda su copia y lo intenta después. Antes se perdía.
  Regresa solo lo que es seguro que no se gastó (sin cuota o sin permiso): con un error a medias se cobra, para que un archivo no se repita sin límite.
- **Lo que no resuelve:** un archivo hecho a mano puede pegar varios cuadros de silencio en uno y durar más de lo que se mide. Distinguirlo pide
  decodificar el audio. Lo que el oído cuente de más se cobra, si lo dice (`transcription_info.duration`, sin comprobar todavía con el servicio real):
  quien lo haga deja la voz sin cuota hasta mañana, no cuesta dinero y nadie pierde su audio.
- **Lo que cuesta:** solo entiende lo que graba la app de Android, MP4 con AAC. Si un día hay versión web o de iPhone, se revisa aquí.
- **Empieza a valer** al desplegar `parse-recording`, que espera a que se mida `gym-5` y a probar un audio grabado con un teléfono de verdad y otro
  con una llamada en medio: un rechazo no se reintenta.
