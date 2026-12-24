# 0036. Cómo se sintió: el peso se ajusta por ejercicio, con un toque

**Fecha:** 2026-12-23. **Estado:** aceptada (el dueño la eligió entre cuatro opciones).

**Contexto.** La subida de peso miraba solo si llegaste a lo alto del rango. 8 reps sobradas y 8 reps apenas proponían lo
mismo. El dueño pidió un algoritmo que ayude a la app a decidir.

**Decisión.**
- Al terminar un ejercicio, un toque opcional: **Fácil**, **Justo** o **Al límite**. Serie por serie se pregunta en el
  descanso; con la hoja, al tocar el ejercicio. Se guarda como repeticiones que te sobraban (`rir`: 3, 1, 0) en la última
  serie. La columna ya existía: no hay migración.
- Justo, o no contestar: la regla de siempre (doble progresión).
- **Fácil:** sube al peso con el que harías lo bajo del rango y te sobraría una (fórmula de Epley). Hasta dos saltos, y no
  más del 10% antes de llegar a lo alto del rango. No se toma por estancado.
- **Al límite** en lo alto del rango: repite el peso una vez y a la siguiente sube. Si la serie iba planeada al fallo no
  espera, porque ahí es lo normal.
- La fuerza estimada nunca se enseña: es una estimación para comparar pesos.
- Rolar propone; el peso lo cambias tú.

**Por qué esta y no otras.** Funciona desde el primer día, se explica en una frase, corre en el teléfono y se prueba. Un modelo
que aprende solo necesita muchos usuarios; un modelo de lenguaje puede inventar y no siempre responde igual. La evidencia es
modesta: ajustar por esfuerzo da resultados de fuerza similares a usar porcentajes fijos (PMC8762534). La razón es que el
jiu jitsu cambia cómo llegas cada semana, no que se gane más fuerza.

**Después.** Con semanas de uso real: que la recuperación de cada zona también se ajuste a cada persona.
