# 0091. La hoja no pierde nada y deja decir con cuánto

**Fecha:** 2027-01-01. **Estado:** hecha y auditada en la rama; falta verla en un teléfono. Amplía la
[0013](0013-la-hoja-y-como-entrenas.md), la [0086](0086-hoy-confiable.md) y la [0088](0088-editar-tu-rutina.md).

**El problema** (lo encontró la auditoría de la experiencia).
- El micrófono de la hoja borraba el entreno y avanzaba tu plan antes de grabar.
- Quien empieza guardaba ocho entrenos y nunca veía un peso: la hoja no lo pedía, y sin peso no hay qué subir.
- Abrir la hoja para verla dejaba a Hoy en «Entreno en curso, 0 de 12 series» todo el día, sin el porqué ni «Me duele».
- «Me duele» quitaba un ejercicio sin decirlo cuando no había parecido.

**Decisión.**
- **La voz cierra la hoja cuando el audio ya está en el teléfono**, también sin señal (`lib/told.ts`). Si regresas o no se pudo guardar, sigue igual.
- **Con cuánto, sin obligar** (`core/draft-weight.ts`). En lo que lleva peso (ni cuerpo, ni liga, ni tiempo; de uno propio no se sabe):
  - En la hoja, «Poner peso» donde iría el peso: un campo para todas sus series.
  - Al tocar «Salió como en la hoja», si a algo le falta: «¿Con cuánto?», con «Guardar» y «Guardar sin peso». Cerrarla no guarda nada.
  - En la lista y en foco, escribir el peso de una serie llena las vacías de ese ejercicio. Nunca pisa otra, ni lo que ya hiciste a media sesión.
- **Mirar la hoja no es empezar** (`isUntouched`). Sin marcas ni cambios contra cómo abrió, Hoy sigue como estaba. Al reabrirla se arma con lo de
  ese momento: otro día, un dolor o menos tiempo la cambian; si sale igual y pasaron menos de dos horas, conserva su hora. Al otro día sí se pregunta si la hiciste.
  - El aviso de gym calla si la tocaste, o si la abriste a menos de dos horas de que suene: quien ya va al gym con la hoja no marca nada.
  - Tu Atleta sigue viéndose como vienes hasta que empiezas.
- **Nada sale en silencio** (`swapsText`). «Cambié sentadilla por…» o «Sentadilla sale de hoy: no hay otro que no cargue la rodilla», con «Deshacer».
  El dolor anotado y el «No me gusta» se quedan.

**Lo que cuesta.**
- Quien no quiere anotar pesos da un toque más al guardar cada entreno.
- Una hoja que miraste y no hiciste se pregunta al otro día, aunque ese día hayas anotado otra cosa.
- Un entreno abierto antes de actualizar cuenta como empezado, igual que hasta ahora.

**Cómo se prueba.** `guided.test.ts`, `draft-weight.test.ts` y `keep.test.ts` en core; `told.test.ts` y `gym-reminder.test.ts` en la app; cuatro
casos en el robot. El navegador no guarda audios: la grabación que sí queda solo se ha probado con pruebas, no en un teléfono.
