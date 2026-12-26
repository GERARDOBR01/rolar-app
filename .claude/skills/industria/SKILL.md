---
name: industria
description: La línea de trabajo de Rolar, con oficinas, auditoría y guardián. Úsala para agregar una función, buscar ideas nuevas, abrir o mejorar una oficina, o decidir si algo se mergea a main.
---

# Modo industria

Lee [`docs/oficinas/proceso.md`](../../../docs/oficinas/proceso.md): son siete estaciones y ninguna se salta.

1. **Recaudar.** Si se piden ideas y el dueño pidió agentes, manda un **peón** por tema, de solo lectura y sin datos personales en las búsquedas. Si
   no, investiga tú. Antes, revisa `docs/oficinas/ideas.md` y `docs/decisions/`: lo ya descartado no se propone otra vez sin algo nuevo.
   Los peones van con el modelo económico (`model: sonnet`); el auditor y el jefe, con el más capaz (`model: opus`).
2. **Auditar.** Otro agente (o una revisión aparte) mira cada idea como la oficina de seguridad: datos de salud, RLS, permisos, qué
   sale del teléfono, costo y abuso. Contesta pasa, pasa con condiciones o no pasa.
3. **Elegir y anotar** en `docs/oficinas/ideas.md`, también lo que no.
4. **Hacer** con su prueba. Lógica en `packages/core`; pantallas según `docs/ESENCIA.md`.
5. **Filtrar** con la skill `verificar`.
6. **Mergear** solo si `npm run guardian` contesta «mergea» sobre el commit exacto y el dueño ya autorizó mergear. Con «dudoso» se le
   avisa y se espera. Con «no» se arregla.
7. **Reportar** con la nota argumentada: qué se probó, qué no y qué falta que haga una persona.
