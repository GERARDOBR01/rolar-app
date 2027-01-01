# Pruebas de Rolar en un Android de verdad y contra la nube

| Qué | Con qué Supabase | Dónde corre | Qué revisa |
|---|---|---|---|
| `recorrido.sh` | La de mentira (`apps/mobile/dobles`, `ROLAR_DOBLES=1`) | Workflow «Recorrido», en cada PR que toque la app | Días de jiu jitsu, gym y descanso (sin repetir lugar), «Otra opción» y deslizar, un entreno de punta a punta, Diario, Tú, los tres estilos y el modo oscuro. Con fotos. |
| `humo.sh` | **La real** | Workflow «Humo», a mano o con `[humo]` | Que la compilación de verdad abra, pida entrar y que la nube real conteste a un intento con un correo inventado. No crea cuentas ni escribe nada. |
| `nube.mjs` | **La real**, solo lectura y sin sesión | «Humo» y «APK» (antes de publicar el borrador); también a mano: `node tools/prueba/nube.mjs` | Que existan las tablas y columnas que la app lee (sacadas de su código) y escribe, sus funciones (sin correrlas) y sus Edge Functions. |
| `apk-real.sh` | — | «APK» y «Humo» | Que el APK traiga la dirección de la Supabase real y no los dobles. |
| `aab-real.sh` | — | «Paquete para Google Play» | Lo mismo en el AAB, más la firma (que no sea la llave de pruebas) y sus permisos contra una lista (`permisos.mjs` los lee del manifiesto). |

`ui.py` lee la pantalla del teléfono (`uiautomator dump`): dónde tocar un texto (el botón, no el título que dice lo mismo), si
algo está, qué monito o qué lugar se ve, y dónde está cada campo de texto.

Las fotos y el registro del teléfono quedan como artefactos de cada corrida. Nunca se sube el APK como artefacto: los
bajaría cualquiera (el repo es público).
