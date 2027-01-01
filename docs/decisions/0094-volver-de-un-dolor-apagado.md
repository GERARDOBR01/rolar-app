# 0094. «Volver de un dolor», apagado para Google Play

**Fecha:** 2027-01-01. **Estado:** lo decidió el dueño.

- **Por qué:** en la declaración de salud de Google Play, «Physical Therapy and Rehabilitation» es una categoría médica
  ([ayuda](https://support.google.com/googleplay/android-developer/answer/14738291)), y las apps médicas piden cuenta de organización
  ([requisitos](https://support.google.com/googleplay/android-developer/answer/10788890)). El dueño publica con cuenta personal. Que Google
  contaría estos ejercicios como rehabilitación es nuestra lectura, no algo que Google haya dicho de Rolar.
- **Además,** ningún fisioterapeuta ha revisado los ejercicios ni los plazos (decisión 0048).
- **Qué se apaga:** la tarjeta de Hoy, la entrada en la guía y los enlaces de «Qué te duele». No se anotan regresos nuevos. «Que lo vea alguien
  si» pasa a «Qué te duele», para que no se pierda.
- **Se queda:** anotar dolores, apartar lo que duele de la rutina, y «Sigue», «Ya bajó» y «Ya no».
- **Para regresarlo:** `COMEBACK_OFFERED` en `packages/core/src/comeback.ts`, los pasos del robot (`tools/prueba/recorrido.sh`) y la política,
  que otra vez tendría que decir que los regresos se guardan en el teléfono.
