# Historial: lo que decía NEXT.md hasta el 6 de diciembre de 2026

Queda como registro de cómo se llegó hasta aquí; lo vigente está en [`NEXT.md`](../NEXT.md). Muchos pendientes de abajo ya se
hicieron o se descartaron.

Objetivo: **Palestra en uso diario, con la voz en beta y en mejora continua.** Ver la decisión [0008](decisions/0008-beta-con-mejora-continua.md).

La meta de la voz no cambia: útil en 85% o más de los registros, sin errores silenciosos y sin que se rompa.
- **Útil:** todo bien, o lo que está mal quedó marcado para preguntarte.
- **Silencioso:** algo mal se guardaría como seguro.
- **Roto:** no salió ningún registro.

Lo que cambia es dónde se mide: con tus registros de todos los días en la app, no solo con audios grabados para probar.

Punto de partida, con tu voz: el oído acierta 92% de las palabras; el cerebro solo, 78% perfecto y 9% roto. Los números están en [`docs/research/voz.md`](research/voz.md#línea-base-con-tu-voz-2026-11-11). Son de antes de `gym-3`.

## 6 de diciembre: atleta, comida, programas desde la nube, interiores y actualizaciones sin APK

- **Atleta y Comida** ([0030](decisions/0030-atleta-y-comida.md)): peso con tendencia, categoría, campamento
  para el pesaje sin cortes de agua, fuerza por tu peso en cada ejercicio; Comida en porciones del SMAE con buscador de
  162 alimentos. Hoy dice cuánto comer según lo que entrenas.
- **Programas del libro desde la app** ([0031](decisions/0031-rutinas-en-la-nube.md)): solo tu cuenta publica.
- **Actualizaciones sin APK** ([0032](decisions/0032-actualizaciones-sin-apk.md)): al entrar algo a main.
- **Interiores** ([0033](decisions/0033-interiores.md)): academia, tatami, hierro y sótano; monitos con proporción.

**Tu parte:**
1. Supabase > SQL Editor, una vez (tu id está en Authentication > Users):
   `insert into public.app_admins (user_id) values ('<tu id>');` Sin esto no ves «Para todos» en el libro.
2. expo.dev > Account settings > Access tokens: crea uno y guárdalo en GitHub > Settings > Secrets and variables >
   Actions como `EXPO_TOKEN`. Sin él, `ota.yml` se salta.
3. Instala el APK nuevo (el primero que recibe actualizaciones) y acepta el aviso de privacidad otra vez: ahora incluye
   peso y comida.
4. Sin confirmar: que el APK instalado baje una actualización. Lo vemos con el primer arreglo después de instalarlo.

## 1 de diciembre: lugares impresos y monitos en pixel art ([decisión 0029](decisions/0029-lugares-y-monitos.md))

- **Hoy** tiene un lugar cada día: jiu jitsu en Japón, Brasil o California; gym en la playa, Miami o una azotea;
  descanso en el lago o la hamaca. Encima, tu monito en pixel art (el de kimono con tu cinta) y lo que toca en letra de
  póster. Deslizar cambia el monito por el de la otra opción.
- **Tú > Cómo se ve:** Lugares (por defecto), Atardecer o Emblema, los tres con el monito nuevo. En claro, la app es de papel.
- **Probado:** Vitest (la escena del día y los monitos), la app en el navegador con una Supabase de mentira y el
  **recorrido en el emulador** (workflow «Recorrido», en cada PR de la app): días de jiu jitsu, gym y descanso, un entreno
  de punta a punta, los tres estilos y el modo oscuro, con fotos.
- **Tu parte, al llegar a casa:**
  1. En el teléfono, abre GitHub (la app o github.com con tu sesión) > `GERARDOBR01/rolar-app` > Releases > el borrador
     «Rolar para Android» > `rolar.apk`. Solo tú lo ves. Se instala encima de la anterior sin perder nada; si tenías
     Pankra, esa es otra app: entra con tu cuenta de siempre en Rolar.
  2. Entra con tu correo y contraseña: habla con la Supabase real (lo revisan el contrato, el humo y el candado del APK).
  3. Dime qué lugar o qué monito cambiarías.
  - Sigue pendiente de antes (28-nov), si no lo hiciste: Supabase > Authentication > URL Configuration con `rolar://**`
    para que los enlaces de confirmar cuenta y de nueva contraseña abran la app.
- **Después, en otras actualizaciones:** los sellos de la semana en pixel art; una pose por ejercicio; que el monito
  respire en guardia (dos cuadros); escoger tu academia (Japón, Brasil o EUA) y el tono de piel del monito; la vista web
  con la nube de verdad (hoy solo abre con los dobles: falta esperar a que abra la base, como `dobles/entrada-web.js`).

## 28 de noviembre, noche: el nombre es Rolar ([decisión 0028](decisions/0028-el-nombre-rolar.md))

- Repo `GERARDOBR01/rolar-app`, paquete `com.gerardobr01.rolar`, esquema `rolar://`, páginas legales en
  `https://gerardobr01.github.io/rolar/legal/`.
- **Tu parte:**
  - En el teléfono: quita Pankra e instala `rolar.apk` (el paquete cambió). Lo de la nube sigue; vuelves a entrar.
  - Supabase > Authentication > URL Configuration: Site URL `https://gerardobr01.github.io/rolar/legal/confirmada.html`;
    en Redirect URLs agrega `rolar://**` y `https://gerardobr01.github.io/rolar/**` (puedes quitar los de pankra).
  - Supabase > Authentication > Emails: el remitente y las dos plantillas, a Rolar.
  - Para el AAB de Play: `bash subir-secretos.sh` en `Documents\Palestra-Play` (ya apunta a `rolar-app`).
- **Minutos de Actions:** el repo es público, así que CI, el APK y el emulador no gastan minutos. Lo que se acabó es la
  cuota de los repos privados (el respaldo `Palestra`).

## Lo del 27 y 28 de noviembre: lista para usarse

Todo pasó por el recorrido completo en el emulador antes de entrar a main.
- **#31 y #32:** rutinas en la nube, permiso de salud, progresión con «Bajar» si te estancas, tu próximo torneo, el
  aviso de gym (apagado, se ofrece una vez) y 7 ejercicios nuevos.
- **#33** (decisiones [0022](decisions/0022-recompensas.md) y [0023](decisions/0023-pictogramas.md)): racha de
  semanas, insignias, récords y «Hecho» al guardar; pictogramas en atardecer o emblema (Tú > Estilo de los dibujos).
- **#34** ([decisión 0024](decisions/0024-para-la-proxima.md)): «Para la próxima» en jiu jitsu, el momento de la
  clase, el día suave a la mitad de series y topes de texto en la base.
- **Tu parte:**
  - Aplicar la migración de topes: `npm run db:push -- --yes`.
  - Renovar `SUPABASE_ACCESS_TOKEN` en GitHub (Settings > Secrets > Actions) para que el flujo Nube vuelva a desplegar
    solo; hoy falla con «Invalid access token».
  - Google Play pide una prueba cerrada con 12 personas durante 14 días antes de publicar: la ficha, las capturas y la
    cuenta del revisor están en `Documents\Palestra-Play`.
- **Después:** el widget «Hoy toca» en Android (una pose por ejercicio y la vista web pasaron al 1 de diciembre).

**28 de noviembre (#35, #36 y #37, en ese orden):**
- **#35:** el estilo atardecer en todas partes (Tú > Cómo se ve) y, sin señal, el buzón nunca se rinde: espera y
  reintenta cada minuto como máximo. Probado sin red en el emulador: abre con lo guardado, se anota y sube al volver.
- **#36** ([decisión 0025](decisions/0025-perfil-y-health-connect.md)): tu tarjeta en Tú (foto, nombre, cinta,
  desde cuándo y tus números) y «Tu año». La foto y el nombre se quedan en el teléfono.
- **#37:** Health Connect, solo lectura: tu sueño de anoche y tu pulso en reposo llenan «Cómo llegas» si tú no lo
  dijiste. Y la hoja que sube queda encima del teclado (antes tapaba «Tu nombre»).
- **Tu parte, antes de publicar con Health Connect:** declararlo en Play Console (hasta 7 días de aprobación y otros
  5 a 7 hábiles para activarse) y actualizar la política de privacidad y Data safety.
- **Compilar sin gastar minutos de GitHub:** EAS Build gratis (30 al mes) con tu sesión de Expo, o hacer público el
  repo (minutos ilimitados) después de revisar que no haya nada privado. Los minutos se renuevan el 1 de cada mes.

## El plan de ahora (2026-11-21): una idea clara

**Palestra es el gym de quien pelea:** tu gym, acomodado a tu tapete. La app es tu coach. Las razones están en la
[decisión 0014](decisions/0014-el-gym-de-quien-pelea.md).

1. **La idea y el arranque sin estrés** (rama `una-idea`): ✅ hecho, falta probarlo en el teléfono.
   - Hoy solo tiene lo que toca (con el aviso de salud adentro y «Hoy es distinto»), la semana y tus rutinas.
   - La barra queda en Hoy · Progreso · Historial · Tú, sin la voz al centro.
   - La hoja es el modo por defecto, y en el guiado el descanso arranca solo o cuando lo pidas.
   - Dolores, próximo jiu jitsu y tus días pasan a Tú; «Anotar» (jiu jitsu, escribir, con la voz) pasa a Historial;
     «Cómo llegas» pasa al entrenador.
   - Se esconden la estatua, la estela, la carta del domingo y la tarjeta para compartir.
2. **Tocar el ejercicio: la app aprende** (rama `tocar-ejercicio`): ✅ hecho, falta probarlo en el teléfono.
   - Al tocar un ejercicio en la hoja (en la lista: mantener presionado o «Me duele o no me gusta»; en foco, igual) salen
     Cambiar · Me duele · No me gusta · Quitar hoy (`components/ExerciseActions.tsx`).
   - «Me duele» anota «Duele» en esa articulación, por el buzón como en Dolores, y cambia el ejercicio por uno que no la cargue.
   - «No me gusta» lo cambia y no vuelve a salir (`lib/exercise-prefs.ts`, en el teléfono); se deshace en Tú > Ejercicios que no quieres.
   - En `core`: `exercise-prefs.ts` (`dislike`, `replacementFor`), y `exclude` en `buildRoutine`, `routineFromTemplate`,
     `candidates` y `similarExercises`. Un test comprueba que lo que cambias seguido sale primero.
   **Pulido (rama `pulido`, 2026-11-21 noche)**, probado en la vista web, flujo por flujo:
   - **«Cómo llegas» no se quedaba marcado**: se marcaba y, al subir, se borraba. La causa era que lo que subía salía del buzón
     sin pasar a la copia del día. Ahora sí pasa (`settleDelivered`), y `useCached` se entera cuando cambia su llave. Vuelve a Hoy,
     dentro de la tarjeta del día: Cansado · Normal · Con energía.
   - **Recomendaciones:**
     - antes de técnica y rolas decía «suave» pero daba un día fuerte;
     - con jiu jitsu tres veces por semana solo salía empuje;
     - las dos cosas quedan cubiertas por las semanas simuladas de `recommend.weeks.test.ts`.
   - **«1 minuto» al anotar después:** con menos de 10 minutos entre abrir y guardar, la duración queda sin decir.
   - **Buscador:** ya no ofrece crear «Sentadilla» si es un alias del catálogo. Lo dicho tal cual sale primero.
   - **Hoy:** «Entrenar gym también» después de jiu jitsu.
   - **Entrar:** dice la idea nueva.
   - **Accesibilidad:** las opciones dicen cuál está elegida, y las filas del buscador son botones.
3. **El libro en main** (rama `libro-en-main`, 2026-11-26, [decisión 0016](decisions/0016-el-libro.md)): ✅ 154 ejercicios
   (99 de antes y 55 nuevos), cada uno con cómo se hace y qué evitar; 18 programas y 13 principios; catálogo 5.
   - «Cambiar» y «Me duele» buscan primero el mismo movimiento y nunca algo más difícil arriba.
   - «Cómo se hace» en el menú de la hoja y en la pantalla de cada ejercicio.
   - La voz sigue con sus 99 (`VOICE_EXERCISES`), con los alias del libro: parser `gym-5`. **Medirlo en el Lab antes de `fn:deploy`.**
   - No se trajo la copia del libro en Postgres: la app no la necesita.
3b. **La bienvenida que arma tu plan y «Me duele» en Hoy** (rama `bienvenida`, 2026-11-26,
   [decisión 0017](decisions/0017-la-bienvenida-y-me-duele.md)): ✅ visto en web.
   - Qué es Palestra en una pantalla, siete preguntas (meta, semana, experiencia, lugar, tiempo, dolores, unidad) y «Tu plan».
   - Tu semana entra a las reglas: un día que no es de gym va a descanso; lo pendiente de la semana va primero.
   - «Me duele» junto a «Cómo llegas»: lo que carga esa zona sale al momento, y si deja medio día vacío, ese día va al final.
   - Tú: «Tu plan» (meta, semana, experiencia, lugar, tiempo y «Contestar otra vez»).
3c. **Tus rutinas y tu cuerpo** (rama `rutinas`, 2026-11-26, [decisión 0018](decisions/0018-tus-rutinas-y-tu-cuerpo.md)): ✅ visto en web.
   - Tus rutinas: crear y editar, pegar la de tu entrenador (se lee sin IA), tomar un programa del libro; tu plan en orden.
   - Hoy propone la rutina de tu plan que sigue; lo que duele se cambia también en tus rutinas.
   - Historial de dolores en Diario > Tu cuerpo, con lo que se repite.
   - **Sigue:** peso corporal con su historial y la biblioteca de ejercicios con filtros.
3d. **Tus rutinas en la nube y el permiso de salud** (rama `nube-y-permiso`, 2026-11-27,
   [decisión 0020](decisions/0020-rutinas-en-la-nube-y-permiso-de-salud.md)): falta aplicar la migración.
   - Lo que sigue, aprendido de Hevy ([`docs/research/referencia-hevy.md`](research/referencia-hevy.md)): el
     recordatorio opcional del día de gym y el widget «Hoy toca» en Android. La racha y la felicitación de Hevy no entran
     (ESENCIA: sin rachas ni aplausos); el avance va como hechos.
4. **El diseño** (rama `diseno`, 2026-11-24, [decisión 0015](decisions/0015-personas-y-cercania.md)): ✅ hecho y visto en web, en claro y oscuro;
   falta probarlo en el teléfono.
   - Personas planas y quietas (el movimiento se quitó el 26-nov), sellos en la semana y el mes, cuerpo por zonas, cinta e ícono del disco.
   - El color es la cercanía al tapete (`core/mat.ts`): azul lejos, morado en el tapete.
   - Tres pestañas (Hoy · Diario · Tú) con barra que flota, «+» y el entreno en curso arriba de ella.
   - La hoja con menú junto al ejercicio, el foco con el disco de botón y el descanso en aro.
   - Pendiente: la letra del sistema en iPhone, probar con TalkBack y letra grande, y una pose por ejercicio.
5. **Después:** tu plan propio (`plan.ts`, rama `plan`).

## El plan anterior (2026-11-17)

Que no se rompa, que sepa qué entrenar hoy y que dé gusto abrirla. Las razones están en la [decisión 0010](decisions/0010-criterio-y-ambiente.md).

1. **Que no se rompa** (rama `robustez`): ✅ hecha.
2. **El criterio** (rama `criterio`): ✅ las reglas, los datos y el buzón.
3. **El lugar:** ✅ la función y lo visual (2026-11-16). ✅ Lista para el uso diario: APK desde GitHub, descanso, progreso,
   récords, ejercicios propios y cuenta ([decisión 0011](decisions/0011-apk-y-uso-diario.md)).
4. **El entrenador (BETA):** ✅ escrito y probado (2026-11-17, [decisión 0012](decisions/0012-el-entrenador.md)): la IA lee, las reglas deciden.
   ✅ Desplegado el 2026-11-17 desde GitHub (flujo Nube): tabla `coach_turns` y función `coach`.

## Tu parte (una sola vez, desde el celular)

1. **Arreglar la variable del APK** (GitHub > Settings > Secrets and variables > Actions > **Variables**):
   `EXPO_PUBLIC_SUPABASE_URL` hoy tiene la llave pegada (con saltos de línea) en vez de la URL. Debe decir solo
   `https://ckzbjztpmnjmesvkdhry.supabase.co`. Mientras, el APK usa ese valor conocido y avisa en la compilación.
2. ✅ **Secreto para la nube:** `SUPABASE_ACCESS_TOKEN` (con permisos de escritura) ya está. Actions > Nube > Run workflow
   aplica las migraciones y despliega el entrenador; la voz, marcando «voz».
3. **Supabase > Authentication > URL Configuration:** agregar `rolar://**` a Redirect URLs.
4. **Probar en el teléfono el diseño nuevo (decisión 0015) y lo de la 0014:** claro y oscuro,
   deslizar las opciones de Hoy, el menú al tocar un ejercicio de la hoja, «+» para anotar, Diario > Tu cuerpo, Tú > Tu cinta,
   «Hoy es distinto», y en guiado «El descanso arranca: Cuando lo pida».
5. **Probar en el teléfono**, sobre todo lo que aquí no se pudo: la bienvenida y la hoja (Tú > Cómo entrenas > Con la hoja),
   «Total / Por lado» en la barra, el dictado de series (Entreno > «Dictar series»), el aviso del descanso
   con la pantalla apagada y una nota de voz de punta a punta.

## Lo que sigue (ambición, en orden)

Lo difícil ya está: el entrenador, la descarga, la carta, el dictado y el despliegue sin PC. Lo de abajo se apoya en eso.
Cada punto dice dónde va y qué ya existe. Reglas de siempre: lógica en `packages/core` con tests, textos como pide `docs/ESENCIA.md`.

**A. El gym al nivel de Hevy y Strong** (casi todo es pantalla: el esquema `GymSet` ya trae `set_type`, `rpe`, `rir`, `to_failure` y
`superset_group`, y `gym_sets` los guarda)
1. (Hecho: mantener presionado el número en la lista, o «Tipo» en foco; `core/sets.ts`.) **Calentamiento y tipo de serie:** en `components/LogEditor.tsx`, mantener presionado el número de la serie para elegir
   normal, calentamiento, al fallo o descendente. `progressionFor` ya ignora las de calentamiento; falta que `fatigue.ts` y `records.ts` también.
   `rows.ts > toSet` no lee `set_type`: agregarlo (y revisar que `save_gym_session` lo guarde).
2. (Hecho: «Esfuerzo» de 6 a 10 por serie, en foco y en la lista.) **RPE o RIR por serie:** un campo opcional al abrir la serie. `fatigue.ts > setEffort` ya lo usa.
3. (Hecho: «Superserie con el siguiente» al abrir un ejercicio; `core/supersets.ts`.) **Superseries:** unir dos ejercicios vecinos en `guided.ts` (`superset_group`); el descanso arranca al terminar la pareja.
4. (Hecho en el teléfono: «+ Nota fija» al abrir un ejercicio, se ve en foco; `lib/exercise-notes.ts`. Pasarla a la nube cuando se pueda desplegar.) **Notas fijas por ejercicio:** tabla nueva `exercise_notes (user_id, exercise_id, note)` con RLS, por el buzón; se ven en Entreno.
5. (Hecho: en foco, para lo que va en barra; tu barra y tus discos se eligen en Tú. `core/plates.ts`.) **Calculadora de placas:** función pura en `core` (barra de 20 kg o 45 lb, placas disponibles en `prefs`) y una línea bajo el peso.
6. (Hecho: «Guardar como rutina» en Entreno y «Tus rutinas» en Hoy, en el teléfono; `core/templates.ts`.) **Rutinas guardadas:** guardar el entreno de hoy como plantilla (`prefs` o tabla nueva) y ofrecerla en «Otra opción».
7. (Hecho: «Cambiar ejercicio» abre primero los parecidos; `similarExercises`.) **Cambiar un ejercicio por otro parecido** dentro de la rutina: `candidates()` de `routine.ts` ya da la lista por grupo.

**B. La escultura como cuerpo**
8. (Hecho, versión de cápsulas; tocar una zona dice qué la cargó y cuándo vuelve a estar fresca. Falta una figura más escultórica.) **La estatua de fatiga** en Progreso: una figura de frente y de espalda (`react-native-svg`, con `npx expo install`), seis zonas
   (`ZONES`) pintadas según `zoneState`: fresca sin relleno, recuperándose en bronce tenue, cargada en bronce. Sin números. La lista en palabras se queda debajo.
9. (Hecho: empuje, jalón, pierna, descanso y jiu jitsu.) **Una escultura por día:** `Backdrop` recibe el foco del día (empuje, jalón, pierna, descanso). Obras de dominio público del Met,
   tratadas igual que `fondo.jpg`; anotar cada crédito en `docs/ESENCIA.md`.
10. (Hecho: la estela en Progreso y la tarjeta al abrir una sesión desde Historial; `core/stele.ts`.) **La estela del año** y **la tarjeta para compartir** una sesión (una imagen sobria, sin ranking): `react-native-view-shot` + `expo-sharing`.

**C. El luchador**
11. (Hecho, sin tocar la nube: qué se trabajó, con quién y una nota, en `bjj_sessions.note`; `core/bjjlog.ts`. La nota de voz y las técnicas del catálogo, después.) **Bitácora de jiu jitsu:** qué se trabajó (posiciones y técnicas del catálogo, `CatalogKind` ya las contempla), con quién y una nota de voz.
12. (Hecho: de 3 a 14 días antes, todo suave en `recommend.ts`, y la carta lo dice desde tres semanas antes.) **Modo competencia:** con `next_bjj.kind = competition`, las dos semanas previas bajan volumen por reglas (`recommend.ts`) y la carta lo dice.
13. **Health Connect** (`react-native-health-connect`): sueño y pulso en reposo llenan «cómo llegas» solos; escribir las sesiones de vuelta.
    Solo se puede probar en el teléfono.

**D. El entrenador, segunda vuelta**
14. **Medir la lectura:** bajar `coach_turns` al Lab (`npm run lab:pull`) y armar casos, como con la voz.
15. **La carta redactada por la IA:** los hechos de `weekLetter` entran al prompt y el modelo solo los redacta; si falla, queda la de reglas.
16. (Hecho: domingo 7 p. m., se apaga en Tú; `lib/notify.ts`.) **Aviso del domingo:** una notificación local cuando hay carta nueva (la única que no es del descanso; se puede apagar en Tú).
17. (Hecho: canal `entreno`, se apaga en Tú; `core/lockscreen.ts`. Probar en el teléfono.) **El entreno en la pantalla de bloqueo:** notificación fija con la serie que sigue y el descanso (`expo-notifications`, canal `descanso`).

**E. Lo que dejó el gym** (2026-11-19, [brief](ideas/2026-11-19-primer-entreno.md); lo que hacen los mejores, en
[`research/como-entrenan-los-mejores.md`](research/como-entrenan-los-mejores.md))
Todo hecho el 2026-11-19 ([decisión 0013](decisions/0013-la-hoja-y-como-entrenas.md)). Falta probarlo en el teléfono.
18. (Hecho: catálogo 4 con `load`; `core/weight.ts`.) **El peso bien contado:** total, por mano o por lado según el ejercicio, y los récords lo respetan.
19. (Hecho: `components/Sheet.tsx`, `core/sheet.ts`.) **La hoja:** el día como hoja impresa, sin descanso ni avisos, y «Salió como en la hoja» al terminar.
20. (Hecho: `app/bienvenida.tsx`, `core/profile.ts`.) **El formulario de entrada:** hoja o guiado, estilo, tiempo, días de jiu jitsu, dolores y unidad.
21. (Hecho.) **La intensidad de cada serie** en la rutina, el **reloj visible** y **los estilos en las reglas**.
22. (Hecho.) **La línea de cierre con la duración** («Segunda sesión de la semana, 58 minutos.»); el entrenador y Progreso usan tus días fijos.
23. **Después:** MMA e Hyrox (catálogo propio), y llevar estilo y días a `profiles` si algo en la nube los necesita
    (hoy el entrenador decide en el teléfono, así que no hace falta).

## El ciclo

```
App: grabar → confirmar y corregir → guardar
                        │
                        ▼  registros corregidos
Lab: npm run lab:pull → casos reales → buscar el error → arreglar → volver a pasar todos los audios
                        │
                        ▼  parser nuevo
App: mejor la próxima vez (y los registros viejos se pueden reprocesar)
```

Mientras tanto, cada corrección ya mejora la app sola: se guarda como alias personal.

## Ya hecho

- **Lo que dejó el gym (2026-11-19, [decisión 0013](decisions/0013-la-hoja-y-como-entrenas.md)):**
  - **La hoja:** el día entero de un vistazo, con el peso y la intensidad de cada serie; «Salió como en la hoja» guarda todo de un toque.
  - **El peso bien contado:** total, por mano o por lado según el ejercicio; 40 por lado en sentadilla son 100 con la barra.
  - **La bienvenida:** cómo entrenas, tu estilo, tu tiempo y tus días de jiu jitsu. Todo se cambia en Tú.
  - **La última serie al fallo** en un día fuerte de bodybuilding; el atleta, básicos primero y sin fallo. **El reloj del entreno** arriba.
  - [Brief](ideas/2026-11-19-primer-entreno.md) y [cómo entrenan los mejores](research/como-entrenan-los-mejores.md).

- **Que abra y lo de Hevy y Strong (2026-11-17, segunda vuelta):**
  - **La app ya no se cierra al abrir.** La causa: la variable de la URL traía la llave. `lib/env.ts` valida y el flujo usa el valor
    conocido. **Humo** (`.github/workflows/humo.yml`) la abre en un emulador de Android y falla si se cierra: pasó.
  - **Superseries**, **rutinas guardadas** («Tus rutinas» en Hoy), **notas fijas por ejercicio**, **esfuerzo por serie** en foco y en lista,
    **tu barra y tus discos** en Tú.
  - **La estela del año** (Progreso) y **la tarjeta de una sesión** (al abrirla desde Historial), para compartir como imagen.
  - **Bitácora de jiu jitsu:** qué trabajaste, con quién y una nota. **La carta avisa si compites pronto.**
  - **Tocar una zona** de la estatua dice qué la cargó y cuándo vuelve a estar fresca.
  - **El entreno en la pantalla de bloqueo** y **el aviso del domingo** (los dos se apagan en Tú).
  - **Esculturas** para el descanso (Eros dormido) y el jiu jitsu (dos luchadores), del Met.

- **El entrenador y la vista larga (2026-11-17, [decisión 0012](decisions/0012-el-entrenador.md)):**
  - **El entrenador** (`app/entrenador.tsx`, desde Hoy): cuentas cómo llegas, ves lo que entendió y guardas. También contesta preguntas
    de tu historial. Con poco tiempo arma una rutina corta. Sin nube lee con reglas.
  - **Función `coach`** y tabla `coach_turns`, escritas y probadas (la migración, en un Postgres en memoria). Sin desplegar.
  - **Nube sin PC:** `.github/workflows/nube.yml`.
  - **Dictar series** en Entreno y **dictar** en el entrenador, con el reconocimiento de voz del teléfono.
  - **Semana de descarga** tras cinco semanas fuertes y **la carta de la semana** arriba de Progreso.

- **Lista para el uso diario (2026-11-16, [decisión 0011](decisions/0011-apk-y-uso-diario.md)):**
  - **APK sin PC:** `.github/workflows/apk.yml` lo compila en GitHub y lo deja en un borrador de release (desde el
    28-nov, que el repo es público, solo lo ve el dueño). Necesita las variables
    `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` en Settings > Secrets and variables > Actions > Variables.
  - **Descanso:** al marcar una serie arranca el reloj (−15, +15, saltar), vibra al terminar y avisa con la pantalla apagada.
    La pantalla no se apaga en Entreno.
  - **Cuándo subir:** si llegaste a lo alto del rango en todas las series, Entreno sugiere subir el peso («Subir»).
  - **Progreso:** tus 8 semanas, cómo está cada zona en palabras y tus ejercicios con su mejor marca. Cada ejercicio tiene su pantalla
    (marcas, 1RM estimado, tendencia y cada vez que lo hiciste). La línea de cierre dice «récord» cuando lo hay.
  - **Catálogo 3:** 99 ejercicios; los nuevos incluyen agarre y cuello para el jiu jitsu. **Ejercicios propios** desde el buscador.
  - **Tú:** kilos o libras, descanso, cambiar la contraseña y salir. **Olvidé mi contraseña** en Entrar. **Borrar una sesión.**
  - **El lugar:** un solo modo oscuro, vidrio sobre una cabeza de atleta romana (The Met, dominio público), ícono propio.
  - Barra de abajo: Hoy, Progreso, la voz al centro, Historial y Tú.

- **Etapa 3, la función (2026-11-16):**
  - **Barra de abajo:** Hoy, la voz al centro (botón de bronce que abre la grabación) e Historial.
  - **Hoy:** qué toca hoy (`recommend`) con sus razones, «Empezar entreno» y «Otra opción»; un aviso de salud a la vez;
    «¿Fuiste a jiu jitsu ayer?»; cómo llegas (tres opciones); qué te duele y el próximo jiu jitsu a un toque.
    Si ya entrenaste, la línea de cierre. Si hay un entreno sin terminar, «Seguir».
  - **Entreno** (`app/entreno.tsx`): la rutina del día (`buildRoutine`) con lo de la última vez; cada serie se marca al tocar su número
    y se ajusta con ±. También para escribir una sesión a mano y para corregir una guiada o escrita desde Historial.
    El avance se guarda en el teléfono con cada cambio; al terminar va al buzón. La lógica está en `packages/core/src/guided.ts`, con tests.
  - **Jiu jitsu** (`app/jiu-jitsu.tsx`): anotar una sesión (tipo, día, minutos y esfuerzo con lo típico de cada tipo) y marcar la próxima.
  - **Dolores** (`app/dolores.tsx`): nivel por articulación; cada cambio va al buzón al momento.
  - **Revisar más rápido:** ± en reps, peso (2.5 kg o 5 lb) y segundos; la unidad se cambia para todo el ejercicio. El editor es el mismo de Entreno (`components/LogEditor.tsx`).
  - **Historial:** gym y jiu jitsu juntos, con lo que aún no sube marcado «por subir».
  - Vistas en la web con una nube simulada, también sin señal (lo guardado aparece al instante y espera en el buzón).

- **Criterio (etapa 2):**
  - **Reglas** en `packages/core`, con tests de los casos de todos los días:
    - `fatigue.ts`: carga por zona que se recupera con las horas; el jiu jitsu con perfil por tipo.
    - `recommend.ts`: qué toca hoy y «otra opción», con sus razones.
    - `routine.ts`: la rutina con tus ejercicios y pesos.
    - `health.ts`: un aviso a la vez.
    - `body.ts`: nombres de grupos, articulaciones y los tres días.
  - **Catálogo v2:** cada ejercicio dice su grupo (`muscle`) y sus articulaciones (`joints`).
  - **Migración `*_contexto_y_jiu_jitsu.sql`** (aplicada el 2026-11-12, probada antes en PGlite con 25 comprobaciones):
    - `bjj_sessions`, `checkins`, `pains`, el próximo jiu jitsu en `profiles` y `gym_sessions.source`;
    - `save_gym_session()` para guardar sin grabación.
  - **App:** el buzón de salida conectado (`lib/outbox.tsx`). `fetchDay` trae todo lo que pide Hoy y `withPending` (`lib/rows.ts`) pinta encima lo que aún no sube.
- **Robustez (etapa 1):**
  - **Cola de audios:** cada paso tiene tiempo límite (subir 60 s, guardar 30 s, interpretar 120 s), así una conexión colgada ya no la traba.
    Lo que no tiene arreglo (archivo perdido, 400, 404, 413, 422) o falla 12 veces se deja de intentar sin borrarse: Hoy ofrece «Reintentar» o «Descartar».
  - **`parse-recording` no gasta dos veces:** si la grabación ya dio un registro con este parser, devuelve esa fila (200). Con `force: true` reprocesa.
  - **Sin señal:** Hoy e Historial pintan lo último guardado en el teléfono (`lib/cache.ts`) y dicen «Sin conexión». Las lecturas cortan a los 12 s.
  - **Buzón de salida** (`lib/outbox-steps.ts`): lo que se anote sin audio se guarda en el teléfono y se manda con reintentos. Se conecta en la etapa 2.
  - **Grabar:** un segundo toque en «Terminar» no hace nada, un fallo al detener no pierde el archivo y salir a media grabación pregunta.
  - **Pantalla de error** en vez de una en blanco (`components/ErrorScreen.tsx`).
  - **El `.m4a` sí pasa:** dos de tus audios convertidos a AAC mono de 64 kbps, como graba el teléfono, se transcribieron bien en Whisper turbo (1 a 2 s).
- **Parser `gym-4`: tus palabras.** Los alias personales (`user_aliases`) llegan al oído, al cerebro y al anclaje.
  - Antes solo iban a la pista del oído, y el anclaje marcaba como dudoso todo lo que no se nombraba con palabras del catálogo:
    lo que ya corregiste se volvía a preguntar cada vez.
  - Solo entran al prompt los alias del catálogo (hasta 80, los más recientes). Sin alias, el prompt es idéntico al de `gym-3`,
    así que las mediciones del Lab siguen valiendo.
- **Parser `gym-3`:**
  - **Respaldo** (`parseWithFallback`): si el cerebro falla, tarda o se traba, reintenta y luego pasa al de respaldo. Dice quién respondió y por qué.
  - **Anclaje al texto** (`groundLog`): quita lo que no se dijo, marca lo dudoso, quita las zonas sueltas y anota lo que se perdió. No estropea ninguno de los 38 casos correctos.
  - **Pista del oído:** la lista corta D (`speechPrompt`).
- **Lab** en Cloudflare: grabar, revisar y guardar; modo diario; lo dudoso aparece como pregunta.
- **13 audios con tu voz** en `evals/audio/gym/` (no van al repo público: se quedan en el privado de respaldo).
- **Edge Function `parse-recording`** (`supabase/functions/parse-recording/`):
  - Recibe el `recording_id`, baja el audio, transcribe con la pista y tus alias, interpreta con respaldo, ancla y guarda una fila en `parses`.
  - La lógica está en `packages/parser/src/pipeline.ts` (`processRecording`) y `edge.ts`, con tests. Es el mismo camino del Lab.
  - **Deno y el parser:** se resolvió con un bundle de esbuild (`npm run fn:build` → `supabase/functions/_shared/rolar.js`, no va al repo). El parser usa imports sin extensión, nombres de paquete y JSON, que Deno no resuelve solo.
  - **Proveedores** en `providers.ts`: Whisper turbo y GPT-OSS 120B por la API REST de Workers AI; Gemini como oído y cerebro de respaldo si está su clave.
  - El oído también tiene respaldo: si se acaba la cuota de Workers AI, sin oído no habría registro.
  - Probada en Deno con Supabase simulado y Cloudflare real. Ese día la cuota estaba agotada: guardó la fila con el motivo, como debe.
- **Migración `*_parses_grounded_and_confirmed.sql`:**
  - `parses` guarda el registro anclado, las notas, los intentos, quién respondió y por qué, y lo que confirmaste.
  - El usuario solo puede cambiar el estado y lo confirmado, nunca lo que dijo el modelo.
  - Probada en un Postgres en memoria con las migraciones.
- **Migración `*_confirm_parse.sql`:** confirmar es una sola transacción.
  - Marca el parse como confirmado y rehace la sesión (`gym_*`). Reconfirmar reemplaza, no duplica.
  - Guarda los alias aprendidos y vota por ellos como alias globales; los ejercicios propios (`u_*`) no votan.
- **App** (`apps/mobile`):
  - **Entrar:** correo y contraseña con Supabase Auth.
  - **Grabar:** con medidor de nivel, tope de 5 minutos y aviso si casi no se oyó nada o fue muy corto.
  - **Cola sin conexión:**
    - el audio pasa a Documentos y su estado a SQLite;
    - se sube, se crea la fila en `recordings` y se llama a `parse-recording`, con reintentos que esperan cada vez más;
    - cada paso se puede repetir sin daño;
    - el audio del teléfono se borra solo cuando la nube ya lo procesó.
  - **Revisar** (antes «Confirmar»): la sesión como bitácora.
    - Arriba, solo lo que hay que contestar («¿Fue…?», «Dijiste…, ¿qué era?»).
    - Cada ejercicio es una línea («Press banca: 4 de 8 con 85 kg»); al tocarla se abre para corregir.
    - «Lo que oí» va plegado, con lo que ajustó el anclaje y el audio original para escucharlo.
    - Si la voz falló, se captura a mano.
  - **Hoy:** la semana en siete marcas, una sola cosa de estado y el botón «Contar mi sesión».
    Después de guardar, la línea de cierre: «Segunda sesión de la semana. Press banca: 5 kg más que la última vez.»
  - **Historial:** las sesiones por día; al tocar una, se abre para verla o corregirla.
  - **Esencia y tema:** [`docs/ESENCIA.md`](ESENCIA.md) y `apps/mobile/src/theme.ts` (mármol, noche y bronce).
  - Las reglas de confirmar están en `packages/core/src/confirm.ts`; las fechas y la línea de cierre, en `dates.ts` y `progress.ts`;
    los pasos de la cola, en `apps/mobile/src/lib/upload-steps.ts`. Todas tienen tests.

## 1. Probarlo de verdad (tú, en el celular)

**La nube ya está lista (2026-11-12):**
- las 4 migraciones aplicadas;
- los secretos `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` y `GEMINI_API_KEY` cargados;
- `parse-recording` desplegada con `gym-4`. Sin token responde 401, y eso confirma que arranca y lee los secretos.

```bash
npm run mobile                                     # Expo: escanea el QR con Expo Go
```

- **Si cambia el parser o la función:** `npm run fn:deploy`. Si cambia el esquema: `npm run db:push`.
  - Desde Claude Code (modo agente) la CLI de Supabase pide `--yes` para tocar la nube; tú, en tu terminal, solo confirmas.
  - Los valores de los secretos son los mismos de `evals/.env.local`. El token de Cloudflare necesita permiso de Workers AI.
  - Ningún secreto va en la app ni en el repo.
- La app necesita `apps/mobile/.env.local` con la URL y la publishable key (ver `.env.example`).
- Todos los módulos que usa vienen en Expo Go: no hace falta una compilación propia para probar.
  - Si el celular no ve la PC en la red, usa `npx expo start --tunnel`.
  - Para instalarla sin la PC: `npx eas-cli@latest build --profile preview --platform android`, que da un APK y entra en el plan gratis.
- **Entrar:** si Supabase tiene activa la confirmación de correo, al crear la cuenta llega un enlace.
  - Al abrirlo, la cuenta queda confirmada aunque la página a la que lleva no cargue. Luego entras en la app.
- Whisper ya aceptó `.m4a` convertidos como los del teléfono. Falta uno grabado de verdad en el teléfono: si fallara, `parses.errors` lo dice y se captura a mano.
- Lo que falta probar: la app en un teléfono real y un registro exitoso de punta a punta, con tu voz.

## 2. Afinar la app con el uso

- **Redesplegar la voz con el catálogo 3** (`npm run fn:deploy`, desde la PC): antes, `npm run eval:text` para ver que los 57 ejercicios
  nuevos en el prompt no empeoran ni gastan de más. Hasta entonces la voz no los conoce: se eligen al revisar.
- **«Olvidé mi contraseña»:** en Supabase > Authentication > URL Configuration, agregar `rolar://**` a Redirect URLs.
- **Una llave de firma propia** si algún día va a una tienda (hoy se firma con la de depuración de la plantilla).
- **EAS (opcional):** el token del entorno es de un robot de `gerardobrs-team` y el proyecto es de `gerardobr`. Ya no hace falta para el APK.
- **Tus referencias visuales:** cuando las tengas, se ajustan paleta y tipografía en `theme.ts` (ver «Pendiente» en `docs/ESENCIA.md`).
- **Reprocesar:** volver a pasar un audio con un parser nuevo desde la app.

## 3. De la app al Lab

- `npm run lab:pull` también baja de Supabase los registros confirmados. Corre en tu PC.
  - Usa la service role key, que va solo en `evals/.env.local`, nunca en la app ni en el repo.
- Cada registro se vuelve un caso real (`source: "real"`): el audio, lo que oyó, lo que interpretó y lo que confirmaste.
- Los que corregiste son los que importan: dicen qué falla y dónde (oído, cerebro o anclaje).
- La página del Lab para grabar deja de hacer falta cuando la app grabe. El Lab queda como banco para repetir audios y comparar versiones.

## 4. Medir y elegir, de forma continua

La cuota gratis de Workers AI (10 000 neurons al día) se reinicia a las 00:00 UTC. Ahora la comparten la app, el Lab y las mediciones.
- GPT-OSS 120B gasta unos 150 por llamada: unas 60 interpretaciones al día.
- Medir con Gemini, que tiene su propia cuota, o repartir las corridas entre días, para no dejar la app sin voz.

```bash
npm run eval:text -- cf-gpt-oss-120b-low,cf-gemma-4-26b,cf-mistral-small-3.1,cf-glm-4.7-flash   # 38 casos, 1 vez cada uno
npm run eval:text -- cf-gpt-oss-120b-low --heard --reps 3                                       # lo que oyó Whisper de tus audios, 3 veces
npm run eval:audio                                                                               # camino completo con tus audios
```

- `.` perfecto, `?` lo pregunta, `x` silencioso, `!` roto.
- Con la clave de Gemini en `evals/.env.local` entran también Gemini como oído, cerebro y camino directo.
- En el Lab, «Avanzado» → «Comparar vocabularios» prueba la variante E (frases) contra la D.
- **Elegir:** cerebro principal y de respaldo. Criterio: útil > cero silenciosos > cero rotos > velocidad > cuota. Anotar en `docs/decisions/0006-proveedores.md` cuando haya datos reales.

Los textos y registros correctos de `libre-002` a `004` los propuse yo y conviene que los revises; el `libre-001` se descartó porque era la instrucción leída en voz alta.

## Después

- Fatiga por zona en `packages/core`.
- BJJ.
- Antes de que haya otros usuarios: pedirles permiso para usar sus audios en el Lab.
