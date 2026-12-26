# 0074. Un toque es un toque, y lo guardado siempre al día

**Fecha:** 2026-12-26. **Estado:** aceptada. Sale de los toques al azar y de mirar la app en un teléfono chico.

## Lo que fallaba

- **Tu peso no aparecía.** Cada pantalla leía lo guardado al pintarse y se suscribía después. Lo que llegaba de la nube justo en
  medio se perdía hasta volver a abrirla. Al entrar directo a Atleta pasaba con la nube a 40, 60, 90 y 200 ms: lo normal.
- **Guardar con prisa guardaba tres veces.** Tres toques en «Guardar» de una rutina nueva hacían tres rutinas.
- **En 320 puntos** se encimaban dos posiciones del mapa y los sellos del calendario, y se cortaban las porciones de Comida y una
  fila de Rutinas.

## Lo que se decidió

- **`useSaved` (`lib/cache.ts`) es la única forma de leer lo guardado en una pantalla.** Usa `useSyncExternalStore`, que React hizo
  para esto. Rutinas, atleta, preferencias, intención, regresos, «No me tocaba», tiempo de hoy y `useCached` pasan por ahí. Lo que
  no está en el disco se recuerda, para no buscarlo en cada pintada. Lo cuida la regla `lo-guardado-al-dia`.
- **Los botones ignoran el segundo toque a menos de medio segundo** (`lib/once.ts`). Los que se tocan seguido a propósito («+15»,
  «+ Serie», porciones, vasos) llevan `repeat`.
- **Una rutina nueva decide su id al abrirse**: guardarla otra vez es la misma.
- **El robot** ahora también usa la app con prisa, en 320 puntos, con la nube contestando a destiempo, y al azar escribe cosas
  raras, pierde la señal y entra por cualquier pantalla.

## Lo que no cubre

El resumen de cada sesión en Diario se corta a dos renglones a propósito: al tocarlo se abre completo.
