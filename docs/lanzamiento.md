# Lanzamiento

Textos listos para copiar. Cambia lo que no suene a ti. Una publicación por lugar, y contesta a quien comente.
La página: https://gerardobr01.github.io/rolar/

## Orden

1. **Tu academia** (WhatsApp y en persona). De aquí salen casi todas las 12 personas: te conocen y te van a decir la verdad.
2. **Grupos de jiu jitsu en español** (Facebook, Discord). Pide permiso a quien administra antes de publicar.
3. **Instagram**, con el video de la app en tu teléfono.
4. **Reddit**, al final. En r/bjj lee las reglas del día: las copias que encontré dejan una sola publicación por proyecto. La app está
   solo en español, así que ahí sirve más para opiniones que para usuarios.

## WhatsApp, tu academia

> Hice una app de gym para los que también rodamos. Le dices qué días entrenas jiu jitsu y te acomoda el gym: el día antes de rolar
> te baja series de pierna y espalda, sin llegar al fallo, y si te duele algo cambia la rutina.
>
> Es gratis. Para subirla a Google Play necesito 12 personas con Android que la usen 14 días. Si le entras, mándame el correo con el
> que bajas tus apps.
>
> https://gerardobr01.github.io/rolar/

## Grupos en español

> ¿Cómo acomodan el gym con el jiu jitsu?
>
> A mí me pasaba llegar a rolar con las piernas muertas porque el día antes me tocó sentadilla. Las apps de gym no saben que ruedas,
> así que hice una que sí: le dices tus días de tapete, cómo llegas y qué te duele, y te dice qué toca hoy y por qué.
>
> Se llama Rolar, es gratis y para Android. Busco gente que la pruebe 14 días antes de que salga en Google Play, y me sirve igual que
> me digan en qué se equivoca.
>
> https://gerardobr01.github.io/rolar/

## Instagram

> Tu gym no sabe que peleas. Rolar sí.
>
> Mañana ruedas: hoy, menos series y sin fallo. Te duele el hombro: el día cambia. Gratis, para Android, en pruebas. Escríbeme «rolar» si quieres
> ser de las primeras 12 personas.

## Reddit, en inglés

> **I built a gym app that plans lifting around your mat days. Looking for feedback on the rules**
>
> Most lifting apps don't know you're sparring tomorrow. Mine asks which days you train, then cuts leg and back sets and stays short of failure
> the day before, tapers before a tournament, and swaps exercises when a joint hurts.
>
> It's free, Android, and Spanish only for now, so I'm mostly after opinions: how do you place your heavy days around hard rounds?
> The rules are readable here: https://github.com/GERARDOBR01/rolar-app

## Ficha de Google Play

**Nombre** (30 máximo): Rolar: gym para jiu jitsu

**Descripción corta** (80 máximo): Tu gym, acomodado a tu jiu jitsu: qué toca hoy según cuándo ruedas.

**Descripción completa:**

> Tu gym no sabe que peleas. Rolar sí.
>
> Rolar es la app de gym para quien entrena jiu jitsu o MMA. Cada día te dice qué toca y por qué, según cuándo ruedas, cómo llegas y lo
> que te duele.
>
> Es para quien tiene 18 años o más.
>
> MAÑANA RUEDAS
> El día antes de rolar, la pierna y la espalda van con menos series y sin llegar al fallo.
>
> TE DUELE ALGO
> Márcalo y sale de tu rutina lo que carga esa zona.
>
> LA HOJA
> El día entero de un vistazo. Al terminar, un toque lo guarda. También puedes ir serie por serie o contarlo con la voz.
>
> TU TAPETE
> Anota tu clase, tus rolas y en qué quieres trabajar. El día de tu siguiente clase, Rolar te lo pone enfrente.
>
> TUS RUTINAS
> Ármalas, pega la de tu entrenador o toma un programa del libro. Más de 150 ejercicios con cómo se hacen.
>
> SIN SEÑAL
> Lo que anotas sube cuando vuelve internet.
>
> Sin anuncios. Tus datos no se venden y puedes borrar tu cuenta desde la app.
>
> IMPORTANTE
> Rolar no es un dispositivo médico y no diagnostica, trata, cura ni previene ninguna enfermedad o condición. Para consejo, diagnóstico o
> tratamiento, consulta a un profesional de la salud. Si algo duele fuerte o dura más de una semana, que lo vean.

**Categoría:** Salud y bienestar. **Privacidad:** https://gerardobr01.github.io/rolar/legal/
**Borrar la cuenta:** https://gerardobr01.github.io/rolar/legal/borrar-cuenta.html

**Términos de uso:** https://gerardobr01.github.io/rolar/legal/terminos.html

**Seguridad de los datos** (sale de la política): correo, id de la cuenta, año en que naciste y sexo; información de salud y de ejercicio;
grabaciones de voz, opcional; notas; registros de fallas, y un número por instalación. Todo cifrado en camino, se puede borrar y nada es
para publicidad. Las respuestas una por una están abajo.

## Formularios de Google Play

Sacadas del código el 27 de diciembre de 2026 y revisadas el 1 de enero de 2027. **Los envía el dueño**, y él responde por ellas ante Google. Si cambia lo que la app guarda, se
revisan otra vez. «Opinión» es que Google no lo dice claro.

### Seguridad de los datos

| Pregunta | Respuesta | De dónde sale |
|---|---|---|
| ¿Recopila o comparte datos? | Sí | |
| ¿Van cifrados en tránsito? | Sí | Todo por HTTPS |
| ¿Cómo se crea la cuenta? | Usuario y contraseña | `entrar.tsx` |
| Enlace para borrar la cuenta | https://gerardobr01.github.io/rolar/legal/borrar-cuenta.html | `delete-account` |
| ¿Se pueden borrar datos sin borrar la cuenta? | Sí: en la app, o por correo | Política, «Tus derechos» |
| ¿Revisión de seguridad independiente? | No | No se ha pagado una |
| ¿Comparte datos? | No, ninguno | Supabase, Cloudflare, Gmail, GitHub y Expo procesan por encargo, y Google no lo cuenta como compartir. El dictado lo inicia la persona |

Para cada tipo marcado: **se recopila, no se comparte y no es efímero**.

| Tipo de datos | ¿Obligatorio? | Propósito |
|---|---|---|
| Información personal: **correo** | Sí | Administración de la cuenta |
| Información personal: **ID de usuario** (el de Supabase) | Sí | Funciones de la app, administración de la cuenta |
| Información personal: **otra información** (año en que naciste, sexo) | Sí: el año se exige | Funciones de la app; seguridad y cumplimiento |
| Salud y fitness: **información de salud** (dolores, enfermedad, cómo llegas, peso, medidas, comida) | Sí: el permiso se exige | Funciones de la app, personalización |
| Salud y fitness: **estado físico** (gym y jiu jitsu) | Sí | Funciones de la app, personalización |
| Audio: **grabaciones de voz** | Opcional | Funciones de la app |
| Actividad en apps: **otro contenido generado por usuarios** (notas, rutinas, lo que le cuentas al entrenador) | Opcional | Funciones de la app, personalización |
| Rendimiento: **registros de fallas** | Opcional en Rolar, pero Expo recibe el error si una actualización falla: marcar Sí | Análisis (ahí pone Google corregir fallas) |
| **Dispositivo u otros ID** (el número al azar por instalación que manda `expo-updates`) | Sí | Funciones de la app |

**No se marcan:** ubicación (la IP no se usa para saberla), nombre y foto (no salen del teléfono), sueño y pulso de Health Connect (se leen y
se usan solo en el teléfono, y Google no lo cuenta como recopilar), contactos, mensajes, compras y navegación.

### Aplicaciones de salud

- **Actividad y forma física:** sí. **Nutrición y control del peso:** sí.
- **Fisioterapia y rehabilitación:** no. Es categoría médica y pide cuenta de organización, y la cuenta es personal. «Volver de un
  dolor» está apagado ([decisión 0094](decisions/0094-volver-de-un-dolor-apagado.md)): antes de enviar, ver que la versión que se sube lo
  traiga apagado. Que anotar un dolor y apartar ejercicios no cuente como rehabilitación es opinión.
- **Gestión del sueño:** no. Rolar lee tu sueño para acomodar el día; no lo mejora ni lo vigila. **Lo demás de medicina:** no.
- **Ojo:** Google pide cuenta de organización a las apps «de salud» y solo pone de ejemplo las médicas y de investigación, pero su página de
  categorías también llama de salud a las de fitness ([requisitos](https://support.google.com/googleplay/android-developer/answer/10788890),
  [categorías](https://support.google.com/googleplay/android-developer/answer/13996367)). El dueño escogió cuenta personal sabiendo eso.
- **¿Es un dispositivo médico?** No. **¿Es investigación con personas?** No.

### Health Connect

Uso aprobado que se declara: **actividad física, bienestar y coaching**. Solo lectura, sin segundo plano y sin historial de más de 30 días.

| Permiso | Justificación para pegar |
|---|---|
| `READ_SLEEP` | Rolar propone el entreno de cada día. Si la persona lo activa, lee cuánto durmió anoche para proponer un día más suave cuando durmió menos de 6 horas. Se usa solo en el teléfono: no se guarda ni se sube. |
| `READ_RESTING_HEART_RATE` | Rolar compara el pulso en reposo de hoy con el de los 15 días anteriores. Si está claramente arriba de lo normal de la persona, propone un día más suave. Se usa solo en el teléfono: no se guarda ni se sube. |

El enlace de privacidad de la ventana de Health Connect abre la política desde el APK del 27-dic-2026; antes de enviarlo, verlo en un teléfono.

### Edades y contenido

- **Público objetivo:** solo 18 o más ([decisión 0097](decisions/0097-solo-mayores-de-18.md)). **¿Atrae a niños sin querer?** No
  (opinión: hay un gato y pixeles, pero es un gym).
- **«Restringir el acceso a menores»:** déjalo sin marcar. Es opcional, Google no dice si se puede quitar después, y la app ya pide el
  año ([ayuda](https://support.google.com/googleplay/android-developer/answer/9867159)).
- **Anuncios:** no. **Id de publicidad:** no. **Noticias, gobierno, funciones financieras:** no.
- **Clasificación (IARC):** categoría de utilidad, no juego. Violencia, sexo, lenguaje, drogas, apuestas y compras: no. Las personas no se
  hablan ni ven lo de otras. No comparte la ubicación.

### Acceso para quien revisa

Google pide que sirva siempre, desde cualquier país, sin códigos y **en inglés**. La cuenta la crea el dueño con un correo solo para esto, ya
confirmado, y con datos inventados. **El correo y la contraseña van en Play Console, nunca en este repo.**

> All features require an account. Use the email and password provided above; no verification code is needed.
> 1. Open the app and tap "Ya tengo cuenta" (I already have an account). Enter the credentials and tap "Entrar".
> 2. The app is for adults (18+). If "Antes de seguir" appears, enter the birth year 1995 if asked, tick the health data consent box and
>    tap "Seguir".
> 3. If the welcome questions appear, they can all be skipped.
> 4. Health Connect is optional: "Tú" tab > "Usar Health Connect".
> 5. Privacy policy, data export and account deletion: "Tú" tab > "Cuenta". Please do not delete this account.
> The app is in Spanish only. There are no payments or ads.

## El hueco del responsable

La política dice `[NOMBRE Y DOMICILIO DEL RESPONSABLE]` hasta que el dueño dé los datos. Al llenarlo, en un solo cambio:

1. `web/legal/index.html`: el nombre y el domicilio en lugar del hueco, y «Vigente desde el …» con el día en que se publica.
2. `apps/mobile/src/lib/consent.ts`: los mismos datos en `RESPONSABLE` (el aviso corto junto a la casilla).
3. `tools/oficinas/leyes/aceptado.mjs`: la fecha y la huella nuevas de la política (la saca la oficina de Leyes). Si la versión 5
   ya se publicó, además sube `POLICY_VERSION`.
4. En `GERARDOBR01/rolar`: copiar `web/legal/index.html` y `terminos.html` a `legal/`.

Sin esto, o si la página publicada no es igual a la del repo, `play.yml` no hace el paquete de Play. Después lo revisa Seguridad, porque esos datos quedan públicos. Los datos no se escriben en ningún otro lado.

## Antes de publicar

- [ ] El hueco del responsable, lleno.
- [ ] El cambio mergeado, y la página nueva en línea.
- [ ] Los cuatro secretos `ROLAR_UPLOAD_*` y el paquete de `play.yml` arriba en la prueba cerrada.
- [ ] Una cuenta nueva, creada con otro correo, llega hasta su primer entreno.
- [ ] Los formularios de arriba, releídos contra la app de ese día.
- [ ] Más de 12 personas apuntadas (unas 20): si alguien se sale, no te quedas corto.
