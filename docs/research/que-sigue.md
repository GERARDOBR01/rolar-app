# Qué agregar y qué afinar (24 de diciembre de 2026)

Propuestas, no decisiones. Todo a costo cero. El rediseño va aparte: nada de aquí mueve pantallas sin acordarlo.

## Para que la app siempre funcione

Lo que ya hay: pruebas en cada cambio, recorrido con fotos en emulador, Vigilancia de la nube, avisos de error y 48 personas
inventadas que usan el motor 120 días.

1. **No publicar a todos sin abrir la app.** Hoy un merge a main se publica al momento con las pruebas de código, sin emulador. Si la
   pantalla de inicio truena, se entera la gente. Propuesta: primero abre en el emulador y luego se publica.
2. **Un botón para volver atrás.** Un flujo que regresa a la versión del APK (`eas update:roll-back-to-embedded`). expo-updates se
   recupera solo si truena antes de dibujar la primera pantalla; después ya no regresa.
3. **Que los errores avisen.** `app_errors` ya junta los fallos, pero hay que ir a verla. Propuesta: una revisión diaria que avise si
   hay uno nuevo. Cambia la base.
4. **Respaldo.** El plan gratis de Supabase no incluye respaldos. Propuesta: copia semanal cifrada, fuera del repo, porque es
   público y ahí cualquiera podría bajarla.
5. **Quién vigila a Vigilancia.** GitHub puede retrasar o saltarse un horario sin avisar.
6. **Pruebas que inventan secuencias** (fast-check) para la cola sin señal: guardar, perder la red, cerrar, volver, repetir. La regla:
   nada se pierde ni se duplica.

## Funciones que encajan con la esencia

1. **«Esto no me tocaba».** En la hoja, un toque para decir en qué se equivocó Hoy. Es la forma más barata de afinar el motor con uso real.
2. **Traer tu historial** de Strong o Hevy (CSV) **y llevarte el tuyo.** Quien ya entrena no empieza de cero, y hoy no hay cómo exportar.
3. **Gym y jiu jitsu el mismo día.** Los meta-análisis favorecen la fuerza primero, y varias horas en medio, para la fuerza y la
   potencia de pierna. No son estudios de jiu jitsu: serviría como una línea de consejo, no como regla.
4. **Calentar y estirar con reloj,** paso a paso, sobre la guía que ya existe.
5. **El widget «Hoy toca».** Necesita un APK nuevo.

## Lo que no conviene ahora

- **Un puntaje de riesgo de lesión.** No se encontró un estudio que lo respalde en jiu jitsu, y la encuesta más grande no vio relación con las horas
  por semana.
- **Reloj inteligente, red social o un entrenador de IA que platique.** Mucho trabajo, y ya lo ofrecen otras.

## Qué hacen otras

- Hevy y Strong: registro. Fitbod: arma el día según el músculo recuperado.
- Las de jiu jitsu que salieron en la búsqueda: diario, técnicas y pulso. No se vio ninguna que acomode el gym a tus rolas; no se revisaron por dentro.

## Fuentes

- Recuperación y reversa de Expo: https://docs.expo.dev/eas-update/error-recovery/ y https://docs.expo.dev/eas-update/rollbacks/
- Respaldos de Supabase: https://supabase.com/pricing
- Pruebas por modelo: https://fast-check.dev/docs/advanced/model-based-testing/
- Orden de fuerza y resistencia: https://pubmed.ncbi.nlm.nih.gov/28917030/ y https://pubmed.ncbi.nlm.nih.gov/28783467/
- Misma sesión o separadas: https://link.springer.com/article/10.1007/s40279-021-01426-9 y https://link.springer.com/article/10.1007/s40279-021-01587-7
- Lesiones en jiu jitsu (1,140 personas): https://journals.sagepub.com/doi/full/10.1177/23259671211062568
