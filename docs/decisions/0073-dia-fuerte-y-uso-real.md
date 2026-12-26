# 0073. El día fuerte de quien rueda seguido, y cómo saber si Rolar atina

**Fecha:** 2026-12-26. **Estado:** hecha en la rama; se aplica al mergear. Lo del día fuerte es criterio: falta que lo lea un entrenador.

**Contexto.** A la oficina técnica le faltaban dos cosas. Quien rueda lunes, miércoles y viernes pasaba tres meses sin un día fuerte de
gym, porque ninguno caía lejos del tapete. Y todo estaba probado con gente inventada.

## El día fuerte

Si ningún día de gym cae lejos del tapete, **uno por semana va fuerte el mismo día de la clase**: todo el cuerpo, todas las series y
**ninguna al fallo**, con el consejo de dejar seis horas en medio. Solo si:

- mañana no hay clase, hace seis días o más del último fuerte y el gym anterior ya no pesa;
- no compites pronto, no te duele nada, no vienes cansado ni toca semana ligera.

**Por qué.** Los preparadores juntan lo duro con lo duro para que los demás días sí sean fáciles
([alto y bajo](https://sweetscienceoffighting.com/how-to-schedule-your-mma-training/)). Pesas pesadas y pocas, unas 5 o 6 horas antes, no
estorban y a veces ayudan ([recomendaciones](https://www.scienceforsport.com/practical-recommendations-for-priming-exercise-when-what-and-how));
la pierna agotada sí baja la fuerza del golpe ([boxeadores](https://pubmed.ncbi.nlm.nih.gov/33858296/)). Ningún estudio es de jiu jitsu.

| Tres de gym y tres de tapete, los mismos días, 12 semanas | Antes | Ahora |
|---|---|---|
| Días fuertes | 0 | 10 |
| Semanas ligeras o de descarga | 1 o 2 | 2 |
| Series al fallo antes de una clase | 0 | 0 |

## El uso real

- **48 personas inventadas que no obedecen:** escogen otra opción, entrenan en descanso, dejan la sesión a medias, van a clases que no
  estaban o no las anotan. Pasan las mismas reglas que las que sí hacen caso.
- **«Tus últimas cuatro semanas»**, en Tú > Lo que no te tocaba: si lo suave se sintió duro, qué parte esperó más y en qué subiste. Se
  arma en el teléfono y **solo sale si la persona lo manda**.
- **[La prueba con gente](../oficinas/prueba-con-gente.md):** a quién buscar, qué pedir y qué número diría que Rolar no atina.

**Lo que se descartó.** Contar desde la nube qué tan bien le atina a todos. La política de privacidad dice que los entrenos son solo para
que la app te funcione, y son datos de salud. Cambiarla es decisión del dueño, y con mandarlo basta por ahora.

## Lo que salió al revisar

**«¿Salir sin guardar?» tumbaba la app.** Al tocar «Salir», la rutina repetía la salida con el bloqueo todavía puesto, se bloqueaba
otra vez y seguía sin fin. Estaba también en main. Lo encontraron los toques al azar en GitHub; ahora hay una prueba del robot que sale
por los dos caminos y la regla `salir-sin-ciclo`. Descartar una grabación usaba lo mismo y también se cambió.
