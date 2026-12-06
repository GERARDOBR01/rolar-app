# 0031. Los programas del libro se cambian desde la nube

**Fecha:** 2026-12-06. **Estado:** aceptada.

**Contexto.**
- Los 18 programas del libro vienen dentro de la app. Cambiar uno (una serie, un ejercicio, otro programa) pedía sacar
  otro APK y que todos lo instalaran. El dueño quiere arreglar una rutina que no le guste sin eso, ya publicada la app.
- Eligió hacerlo **desde la app**, con el editor de rutinas que ya usa, y que solo su cuenta pueda publicar.

**Decisión.**
- Tabla `remote_programs` (id, programa en JSON, `hidden`). Todos la leen, también sin sesión; solo escribe quien está
  en `app_admins`, y a `app_admins` nadie se agrega desde la app: el dueño se pone una vez desde el editor SQL. La base
  pone quién y cuándo (trigger), no la app.
- La app junta los suyos con los de la nube (`mergePrograms` en el catálogo): el mismo id cambia el programa, uno nuevo
  va al final, `hidden` lo quita. **Lo que llega se valida con el mismo esquema del libro** y sus ejercicios tienen que
  existir en el catálogo de esa versión de la app; si no, se ignora y queda el de la app. Sin señal, lo último que llegó.
- Publicar (solo admin, en la hoja del programa): usas el programa, lo cambias con el editor de siempre y tocas
  «Publicar tu plan en este programa» (`programFromPlan` en core). Los días de gym se cambian en orden, los de combate
  se quedan, y la frecuencia se ajusta si cambia el número de días. Se valida antes de subir. «Volver al de la app» quita
  lo publicado; «Esconder para todos» lo quita del libro (el admin lo sigue viendo, al final).

**Lo que no entra (por ahora).** Ejercicios nuevos desde la nube (la voz, las fichas y los dibujos dependen del catálogo
de la app), editar el nombre o el «por qué» del programa desde la app, avisar a quien ya usa un programa que cambió.

**Consecuencias.**
- Un programa que usa un ejercicio nuevo solo se ve en las versiones de la app que lo traen: en las viejas queda el de la
  app. Por eso los ejercicios siguen en el catálogo.
- Lo que ya usaste es tuyo: cambiar un programa no toca tus rutinas; le llega a quien lo use después.
- Para cambiar todo lo demás sin APK está EAS Update (decisión 0032).
