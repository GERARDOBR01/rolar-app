# 0097. Rolar es solo para mayores de 18

**Fecha:** 2027-01-01. **Estado:** lo aceptó el dueño si no limitaba el proyecto. Cambia lo de la edad de la
[decisión 0076](0076-tu-edad-y-tus-datos.md).

- **Por qué:** son datos de salud y dieta. Con menores, la ley pide permiso de quien los cuida, y Rolar no lo puede comprobar.
- **Qué cambia:** `MIN_AGE = 18`. Quien no asegura los 18 con su año no entra; como solo se pide el año, quien los cumple este año
  espera al siguiente. No se borra nada: puede llevarse sus datos o borrar su cuenta.
- **Se puede bajar después**, sin rehacer la app ni la cuenta: en Play Console se cambia «Público objetivo y contenido» y se manda una
  actualización a revisión ([ayuda](https://support.google.com/googleplay/android-developer/answer/9867159)).
- **Qué pediría abrirla de 13 a 17:** volver a `MIN_AGE = 13` (el permiso de quien los cuida sigue en el código y sale solo), la
  política y los términos, y el público en Play Console. Google avisa que esas edades cuentan como niños en algunos lugares, y ahí
  aplica su [política para familias](https://support.google.com/googleplay/android-developer/answer/9893335). Antes, preguntar a un
  abogado por el permiso de los papás para datos de salud.
- **Menores de 13:** sería otra app en reglas (familias); no se planea.
