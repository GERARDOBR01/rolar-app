# 0069. Lista para enseñarla: topes que no se borran, secretos en su paso y la página nueva

**Fecha:** 2026-12-26. **Estado:** hecha en la rama; se aplica al mergear.

**Contexto.** El dueño quiere enseñar Rolar para que la prueben y la apoyen. Se revisó como si ya hubiera desconocidos usándola.

**Lo que se encontró y se arregló.**
- **El tope diario de la IA se podía reiniciar.** Se contaban filas de `parses` y `coach_turns`, que cada quien puede borrar, y
  muchas peticiones juntas pasaban todas. Ahora `ai_uses` cuenta aparte, solo la toca la service role, y `take_ai_turn` aparta
  el turno antes de llamar a la IA.
- **La ruta de un audio no tenía que ser de tu carpeta.** La función lo baja con la service role, que salta RLS. Ahora lo exigen
  la base y la función. Para aprovecharlo había que conocer dos ids al azar de otra persona.
- **`confirmed_json` no tenía tope de tamaño.** Ahora, 200 KB.
- **Los secretos de GitHub** (Supabase y Expo) estaban a la vista de `npm ci`, que corre código de otros. Ahora van solo en los
  pasos que los usan.
- **La política de privacidad** no nombraba el dictado del teléfono ni a Expo, y decía «nadie más recibe tus datos».

**La página** ([rolar](https://gerardobr01.github.io/rolar/)) enseñaba la app de noviembre. Ahora usa el cartel y las capturas de hoy,
y dice cómo ayudar: probarla, revisarla, pasarla y, cuando haya cuenta, donar.

**Lo que se acepta.**
- `npm audit` marca siete avisos: el lector de CSS de `react-native-svg`, que Rolar no importa, y `@expo/fingerprint`, que solo
  corre al compilar. El arreglo que propone baja de versión a Expo.
- El APK de pruebas va firmado con la llave de la plantilla, que es pública: cualquiera podría firmar una «actualización». Por eso
  **no se reparte**. Lo que reciban otros sale de `play.yml`, con la llave de subida.
- La app no enlaza a las donaciones: Google Play restringe llevar a la gente a pagos por fuera. El enlace vive en la página y en el README.
