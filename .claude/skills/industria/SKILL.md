---
name: industria
description: La línea de trabajo de Rolar, con oficinas, auditoría y guardián. Úsala para agregar una función, buscar ideas nuevas, abrir o mejorar una oficina, o decidir si algo se mergea a main.
---

# Modo industria

Lee [`docs/oficinas/proceso.md`](../../../docs/oficinas/proceso.md): la plantilla (qué puede y qué no cada pieza), las ocho estaciones, que no se
saltan, y las ramas. Quien usa esta skill es la **dama**.

1. **Recaudar.** Antes, revisa `docs/oficinas/ideas.md` y `docs/decisions/`: lo descartado no se propone otra vez sin algo nuevo. Si el dueño pidió
   agentes, un `peon` por tema; si no, investiga tú.
2. **Auditar la idea** con un `alfil` (o una revisión aparte): datos de salud, RLS, permisos, qué sale del teléfono, costo y abuso.
3. **Elegir y anotar** en `docs/oficinas/ideas.md`, también lo que no. Lo que dijo un peón se comprueba corriendo el código.
4. **Hacer** con su prueba, tú o un `caballo`. Lógica en `packages/core`; pantallas según `docs/ESENCIA.md`.
5. **Auditar el código** con el `alfil`. Su veto se levanta arreglando.
6. **Filtrar** con la skill `verificar`.
7. **Mergear** solo si `npm run guardian` contesta «mergea» sobre el commit exacto y el dueño ya autorizó mergear. Con «dudoso» se le avisa y se
   espera. Con «no» se arregla. Después, la rama se borra.
8. **Reportar** con la nota argumentada: qué se probó, qué no y qué falta que haga una persona.

El modelo y el esfuerzo de cada pieza están en su archivo. Manda al caballo con esfuerzo alto si toca datos de la gente, permisos, migraciones o el motor.
Si una pieza no existe como tipo de agente en la sesión, usa uno general con el texto, el modelo y el esfuerzo de su archivo en `.claude/agents/`.
