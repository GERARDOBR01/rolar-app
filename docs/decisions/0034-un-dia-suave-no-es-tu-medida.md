# 0034. Un día suave no es tu medida: la intensidad se guarda

**Fecha:** 2026-12-23. **Estado:** aceptada.

**Contexto.** Una auditoría simuló 16 semanas siguiendo a Rolar tal cual (gym tres veces por semana) y encontró dos
fallos que las pruebas de tres semanas no veían:
- **La descarga no terminaba.** Una semana era fuerte si su carga pasaba del 75 % de lo normal, contando el jiu jitsu. En la
  descarga baja el gym, pero sigues rodando: la semana contaba como fuerte y la siguiente volvía a ser de descarga. Con
  jiu jitsu en la semana, 42 a 46 de 48 sesiones salían suaves.
- **El volumen no volvía.** Un día suave trae la mitad de las series; la rutina siguiente partía de «tu última vez», o sea
  de esa mitad. De 4 series a 2, para siempre. Además, esas reps de menos parecían un estancamiento.

La causa es una: la sesión guardada no decía si se planeó suave.

**Decisión.**
- `gym_sessions.intensity` (`train`, `light` o null si no se sabe). La app la manda dentro del registro a
  `save_gym_session`. Se guarda el hecho en vez de adivinarlo por el número de series.
- Las series, la subida de peso y el estancamiento salen de tu último día **fuerte**. Lo que se enseña como «la última
  vez» sigue siendo la última, haya sido como haya sido.
- Una semana fuerte necesita un día de gym que no fue suave. La descarga toca justo al cumplir cinco: si no la hiciste, no
  se repite cada semana.
- El campamento dice «menos series»: decía «una serie menos», pero desde la 0024 quita la mitad.

**Consecuencias.**
- Lo de antes, lo escrito a mano y lo contado con la voz queda en null y cuenta como fuerte.
- **La migración va antes que la app** (la app lee la columna). Las apps viejas siguen guardando.
- `recommend.months.test.ts` simula 16 semanas con cuatro horarios. `packages/nube` corre todas las migraciones en un
  Postgres en memoria y revisa RLS, permisos, borrado en cascada y esta función.
