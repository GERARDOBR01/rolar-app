# 0080. Armar tu Atleta, los discos de la barra y los recuerdos

**Fecha:** 2026-12-27. **Estado:** lo pidió el dueño al ver el antes y después de Barrio ([0079](0079-barrio.md)). Las condiciones son del auditor.

**Los discos de la barra.** Donde se carga una barra se dibujan los discos de un lado, con su número y el texto de siempre.
- Dibujo y texto salen de la misma cuenta (`barPlates`, `packages/core/src/plates.ts`), con tu barra y los discos de tu gym (Tú).
- Salen en foco, en la lista al abrir un ejercicio y, con la hoja, al tocarlo. Con más de ocho discos se dibuja uno por peso y cuántos son.

**Armar tu Atleta.** En Tú se escogen piel (4), pelo (3) y peinado (4). La cinta es la del perfil.
- Es opcional: nadie lo pregunta, y sin escoger sale el de siempre. Los tonos de piel van numerados, sin nombres.
- **Solo en el teléfono y por cuenta** (`lib/buddy.ts`), en su propia llave. No va a la nube, a la IA, al archivo de tus datos ni a los
  reportes. Dentro de `prefs` movería la hora de lo guardado y pisaría cambios más nuevos de otro teléfono.
- Al reinstalar se pierde, y la pantalla lo dice. La política de privacidad lo nombra (versión 3) y la app lo avisa una vez.
- De cada peinado se guardan solo los pixeles que cambian (`figures/hair.ts`): 21 KB en vez de 270.

**Los recuerdos.** En Hoy se quedan una foto (10 sesiones), una planta (30) y una copa (100), de gym o de jiu jitsu.
- Nunca se quitan. Por eso, a diferencia de las insignias (0022), **sí se guardan** en el teléfono: Hoy solo lee tus últimas sesiones, y
  borrar una no debe llevarse nada. Para la copa, Hoy le pregunta a la nube
  cuántas sesiones llevas, sin traerlas: así también vuelve al reinstalar.
- No salen de rachas, pesos ni dolores. No hay aviso, contador ni «te falta».
- El gato sale unos dos días de cada siete, según la fecha y nada más. Entrenar no lo cambia.
- El lago y la hamaca son al aire libre: ahí solo van la planta y el gato.
- El lector de pantalla los dice con el lugar, en una sola etiqueta.
