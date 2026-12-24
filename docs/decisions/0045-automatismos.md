# 0045. Automatismos para que la app siga funcionando

**Fecha:** 2026-12-24. **Estado:** los pidió el dueño.

1. **Nada se publica sin abrirse antes.** `ota.yml` compara el contenido exacto de main con lo que ya pasó el recorrido en su pull
   request. Si es igual, publica; si no, lo recorre en el emulador y solo entonces publica.
2. **Volver atrás.** Actions > «Volver atrás»: a la actualización anterior o a la del APK. Sin marcar «hacerlo» solo dice qué haría.
3. **Errores nuevos.** «Vigilancia» lee `app_errors` una vez al día y sale en rojo si hay uno que no se había visto. El registro
   es público: solo imprime pantalla, versión y cuántos.
4. **Respaldo semanal.** El plan gratis de Supabase no hace copias. Se cifra en el mismo flujo con una llave pública y se guarda
   como borrador de release, las últimas cuatro. La llave privada solo la tiene el dueño. No lleva audios ni contraseñas.
5. **Secuencias inventadas** (fast-check) contra el buzón: la app que muere, el reloj que cambia, algo que se corrige a media subida.

**Lo que ya encontró la 5.** Si el reloj del teléfono estaba adelantado y se corregía, lo pendiente esperaba hasta esa hora: podía
tardar horas en subir. Ahora una espera más larga que la máxima se ignora.
