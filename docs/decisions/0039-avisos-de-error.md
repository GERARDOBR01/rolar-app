# 0039. Avisos de error, sin saber de quién

**Fecha:** 2026-12-23. **Estado:** lo pidió el dueño; cambia la base y la privacidad, así que espera su visto bueno en el PR.

**Contexto.** Si la app falla en el teléfono de alguien, nadie se entera. Los servicios de siempre (Sentry y parecidos) son otro
proveedor con datos de la gente, y el proyecto va a costo cero.

**Decisión.**
- En nuestra Supabase, solo tres cosas: qué falló, en qué pantalla y en qué versión. **Sin usuario:** la tabla no tiene esa columna.
- El teléfono limpia el texto antes de guardarlo: correos, ids, números, rutas y todo lo que venga entre comillas.
- El mismo error suma en un renglón por día. Tope de 200 distintos al día y se borran a los 90.
- Prendido al inicio, y se apaga en Tú > Cuenta.
- Se avisa de pantallas que fallan, de errores fuera de React y de algo que la cola dejó de intentar subir.

**Cómo verlos.** En el panel de Supabase: `select * from app_errors order by day desc, times desc`.

**Límites.** Un cierre de la parte nativa (no de JavaScript) no se ve aquí; esos los da Google Play. Supabase sí sabe qué cuenta
hizo la llamada mientras la atiende, como en cualquier otra, pero no queda junto al error.

**Al mergear:** la migración corre sola; el mismo día hay que publicar `web/legal` en el repo `rolar` y marcar «Registros de fallos»
en la sección de datos de Google Play.
