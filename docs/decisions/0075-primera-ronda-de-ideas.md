# 0075. La primera ronda del modo industria

26 de diciembre de 2026. Tres agentes de la oficina técnica propusieron, uno de seguridad auditó y se hizo lo que valía la pena. La lista
completa, con lo que se descartó, está en [`ideas.md`](../oficinas/ideas.md). Aquí, el porqué de lo que cambió.

**Un menor no baja de peso para competir.** Rolar le armaba a alguien de 14 años con torneo un plan con hasta 25 % menos de comida. Ahora come
lo que gasta, se le dice la categoría que ya da con su peso de hoy y que lo hable en su casa y con un médico. A un adulto que no llega, la primera
a la que sí llega sin riesgo (antes, siempre la siguiente, aunque tampoco la diera). Solo se guarda el año en que nació, así que el año
en que cumple 18 cuenta como menor. Sin año no se sabe, y tampoco se baja: primero se pregunta. El corte en 18 es prudencia nuestra, no una
cifra de un estudio. La fórmula de lo que se gasta es de adultos, así que en un menor es un aproximado.

**Lo que una versión no conoce, espera.** Si se publicaba algo que guarda un tipo de dato nuevo y luego se volvía atrás, la versión de antes lo
daba por enviado y lo borraba. Ahora se queda en el buzón, no detiene lo demás y sube al actualizar. Protege de aquí en adelante: a las versiones
que ya están en los teléfonos no se les puede arreglar.

**La app no sale antes que su base.** Las migraciones y la app se publican en flujos distintos y nadie esperaba a nadie; y si una migración no se
podía aplicar, salía en verde. Ahora la actualización espera a «Nube», pregunta a la nube de verdad si está todo, y revisa por dentro el paquete
exacto que publica: la dirección real, sin la nube de mentira y sin llaves privadas.

**Hoy hay clase y te duele.** Decía «llega fresco» aunque la rodilla doliera fuerte. Ahora: con dolor fuerte, no ruedes; si duele, técnica suave.

**Tu semana contra tu costumbre.** La cuenta se reparte en 28 días, pero avisaba desde los 21: los días en que aún no usabas la app contaban como
descanso y la semana salía inflada. El cociente se discute entre especialistas (hay revisiones a favor de seguir usándolo y en contra), así que
queda solo como señal para aflojar, sin hablar de lesiones. Y un día suave sin esfuerzo anotado cuenta 5 y no 7; el 5 es criterio nuestro.

**En el gym.** El ejercicio que agregas a tu rutina llega con tus series y tu peso de la última vez, sin marcar; en una sesión a mano no, porque ahí
lo escrito cuenta como hecho. Dos toques pegados ya no marcan dos series. Quitar una serie o un ejercicio, o marcar una serie en el guiado, se
deshace con un toque; cualquier otro cambio retira la oferta, así deshacer nunca se lleva algo hecho después. El descanso vive fuera de la pantalla.
La fila de cada serie se reparte según el ancho: en 360 puntos la ✕ se salía de la tarjeta y en 320 no se alcanzaba el + del peso.

**Al salir de la cuenta no queda ningún aviso.** «Hoy toca gym» seguía sonando después de cerrar sesión. Al volver a entrar regresa como lo dejaste.

**Lo que encontró la segunda auditoría.** Quien construye no se aprueba solo: el auditor revisó lo ya hecho y no lo aprobó a la primera. «Cambiar»
un ejercicio con series marcadas las borraba (la falla era nueva, de esta ronda); ahora se quedan y se puede deshacer. También salieron de ahí la
categoría que el menor sí da, el aviso que no volvía y el dolor fuerte el día del torneo.

**«Me duele» a medio ejercicio.** Borraba las series que ya habías hecho. Ahora se quedan y se guardan, lo que faltaba se va y el otro ejercicio
entra después.

**Una caída que no era nuestra.** Un recorrido salió en rojo porque se cayó la herramienta de Android que lee la pantalla, no Rolar. Ahora
`logcat.mjs` mira de quién fue: si no se sabe, cuenta como nuestra. Y ve lo que antes se le escapaba, los cierres nativos.

**Cómo se cuida.** `parecidos.test.ts` compara 765 días contra uno parecido (historial en desorden, ocho semanas después, menos energía, un dolor,
haber rolado ayer). El robot usa el guiado serie por serie y ahora ve lo que se asoma de su tarjeta, no solo lo que se sale de la pantalla.
