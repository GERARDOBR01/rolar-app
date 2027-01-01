# Oficina de seguridad

Cuida que nadie vea, cambie ni borre lo de otra persona, y que una sola cuenta no pueda tumbar lo de todos.
Las reglas viven en `tools/oficinas/seguridad`; los ataques a la base, en `packages/nube/src/ataques.test.ts`.

## De quién se defiende

| Quién | Qué intentaría | Qué lo detiene |
|---|---|---|
| Un extraño, sin cuenta | Leer la base o los audios con la llave pública de la app | RLS en todas las tablas; bucket privado; las funciones piden una sesión válida |
| Alguien con cuenta | Leer lo de otro, colgar datos en su sesión, usar la IA sin tope, llenar la base o los audios | Políticas por dueño, topes que no se pueden borrar, tope de filas, tamaños y espacio |
| Quien te manda un enlace | Meterte en su cuenta para leer lo que anotes, o robarte la tuya | PKCE: el enlace del correo solo sirve en el teléfono que lo pidió |
| Un paquete o una acción de otros | Robar los tokens de Supabase o Expo al compilar | SHA y versiones fijas, sello de cada paquete, secretos solo en su paso |
| Un sitio que cargamos | Leer la contraseña en la página de borrar la cuenta | Sin código de terceros y con CSP cerrada |
| Quien se meta en la herramienta que publica | Mandar su código a todos los teléfonos con el token de Expo | `tools/eas`: cada paquete fijo y sellado, sin correr nada al instalarse |
| Un descuido nuestro | Subir una llave, un correo o un audio al repo público | Las reglas «secretos» y «personal», en cada cambio |

## Las reglas

| Regla | Qué revisa |
|---|---|
| `secretos` · `personal` · `autores` | Nada privado en un repo público |
| `flujos` · `acciones-fijas` | Lo que corre en GitHub: permisos, secretos, versiones, artefactos, que checkout no deje el token del repo a la mano y que nada sin sello corra junto a un secreto |
| `paquetes` · `vulnerabilidades` | De dónde viene cada paquete y qué fallas se le conocen, también en las herramientas: corren junto a los secretos |
| `sesion` · `telefono` · `llaves-de-la-app` | Cómo se entra, qué permisos se piden y qué va dentro de la app |
| `funciones` · `paginas` | Quién puede llamar a la nube y qué cargan las páginas públicas |
| `migraciones` · `ataques` | Que la base no cambie por detrás y que nadie apague una prueba |
| `privacidad` · `fechas` · `respaldo-llave` | Lo que se prometió, lo que vence y con qué se cifra el respaldo |
| `nube-*` | Lo mismo, contra la Supabase de verdad: permisos, configuración de cuentas, datos fuera de lugar, espacio, migraciones y respaldo |

El registro de Actions es público: ahí, una falla de la nube dice qué regla fue y no su detalle.

Cómo se devuelve un respaldo: [`restaurar.md`](restaurar.md).

## Cuando aparece una vulnerabilidad

1. Se sube el paquete. Si quien lo pide no deja, va en `overrides` de `package.json`, y se quita cuando ya no haga falta.
2. Se prefiere una versión corregida con varios días publicada a una de ayer: así entran los paquetes robados.
3. Que `npm audit` diga cero no basta: `npm ls --all` sin errores, y la huella nativa (`expo-updates fingerprint:generate`) igual que
   antes, o el arreglo no llega como actualización.
4. Aceptarla en `aceptado.mjs` es lo último, con fecha.

## Los secretos de publicación

Viven en un environment de GitHub que solo se abre desde main. Cómo se prepara y qué hacer si uno se filtra: [`secretos.md`](secretos.md).

## El paquete de Google Play

`tools/prueba/aab-real.sh` lo revisa al compilarlo (`play.yml`): que hable con la nube de verdad, que no traiga los dobles, que no vaya firmado
con la llave de pruebas y que no lleve un permiso fuera de la lista. Una librería puede sumar el suyo al compilar, y `app.json` no se entera.

Para subir `eas-cli`: cambiar la versión en `tools/eas/package.json` y correr ahí `npm install --package-lock-only --ignore-scripts`.

## A las otras oficinas

Una oficina que no mira es peor que no tenerla, porque se le cree. Estas reglas revisan a las cuatro, también a esta:

| Regla | Qué revisa |
|---|---|
| `oficinas` | Cada una de `tools/oficinas/lista.mjs` corre en CI, va a la junta de los lunes, la pregunta el guardián y tiene su documento. La que mira la red, además, en la Vigilancia |
| `reglas-con-prueba` | Cada regla tiene una prueba que la rompe, y ninguna prueba de oficinas está apagada |
| `aceptados` | Todo riesgo aceptado dice por qué y hasta cuándo. Una huella (Leyes) no es un riesgo: no vence, falla sola si cambia el texto |
| `sin-ocultar` | Cada regla dice de qué depende, y si no pudo mirar no se da por buena |

`mutantes.test.mjs` lo comprueba de verdad: apaga una regla a la vez y corre las pruebas de su oficina, que tienen que fallar. No
puede ver si una regla mira lo correcto, ni un riesgo que se acepte dentro de `reglas.mjs`: eso lo lee el alfil.

## Lo que queda fuera, y por qué

Ninguna app es impenetrable. Esto se sabe y se acepta:

- **Quien tenga tu teléfono desbloqueado, o tu contraseña, entra.** La sesión se guarda en el espacio privado de la app, sin otra
  capa de cifrado: en un teléfono con acceso root se puede leer. Rolar no tiene segundo factor.
- **El dueño del proyecto puede ver los datos** en el panel de Supabase. No van cifrados de punta a punta: la nube los necesita
  para leer la voz. Lo dice la política. Por eso, la cuenta de Supabase, la de GitHub y la de Expo valen lo que valen los datos.
- **Supabase, Cloudflare, Expo, GitHub y Google** guardan o procesan una parte. Si les falla a ellos, nos falla a nosotros.
- **Muchas cuentas a la vez.** Los topes son por cuenta. Alguien que cree muchas, cada una con su correo confirmado, podría
  gastar lo gratis de todos; «nube-espacio» avisa antes de que se llene. Contra eso es el captcha, si llega a hacer falta.
- **Subidas al mismo tiempo.** Storage revisa el permiso antes de guardar cada archivo: una ráfaga puede pasarse del tope de 40,
  y la siguiente ya no entra.
- **Los avisos de error se pueden llenar.** Caben 200 distintos al día entre todos, y una sola cuenta puede gastarlos. La Vigilancia
  lo dice en rojo. Un tope por cuenta obligaría a guardar quién mandó avisos, y se prometió que no (decisión 0039).
- **Las actualizaciones sin APK** no van firmadas por nosotros: Expo solo lo da en sus planes de pago. Quien entre a la cuenta de Expo, o tenga
  su token, puede mandar código a todos. Por eso ahí importa más que en ningún lado el segundo factor.
- **Lo de cómo entrenas** (también si te enfermaste y tus datos de atleta) va en la cuenta, y Supabase lo copia dentro del pase de sesión. Ese
  pase solo viaja cifrado a Supabase y dura una hora: nunca se pega en un aviso ni se manda a otro servicio.
- **El APK de pruebas** va firmado con una llave pública. No se reparte: lo que reciban otros sale de Google Play.

## Revisión a mano

Lo que una máquina no ve. Toca cada tres meses (la regla «fechas» avisa) y antes de abrir una función nueva:
¿qué puede hacer alguien con cuenta y malas intenciones?, ¿qué pasa si lo hace mil veces?, ¿qué queda cuando se borra una cuenta?
Quién tiene acceso a Supabase, GitHub y Expo, y si cada una tiene segundo factor.
