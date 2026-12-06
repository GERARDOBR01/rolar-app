# 0032. Actualizaciones sin APK (EAS Update)

**Fecha:** 2026-12-06. **Estado:** aceptada.

**Contexto.**
- Cada arreglo pedía compilar otro APK y que cada quien lo instalara. Con la app publicada, eso deja a la gente con
  versiones viejas por semanas. Los programas del libro ya se cambian desde la nube (decisión 0031); esto es para todo lo
  demás: pantallas, textos, lógica.
- Plan gratis de EAS Update: 1,000 usuarios activos al mes, 100 GiB de descarga, sin cobro por pasarse (se detiene).

**Decisión.**
- `expo-updates` en la app, canal **production** (lo manda el APK en un encabezado, porque no se compila con EAS Build).
- **Versión nativa por fingerprint**: una actualización solo le llega a los APK con la misma parte nativa. Si cambia
  algo nativo, queda para el APK siguiente; los viejos siguen con lo suyo y nunca corren código que no pueden.
  - El APK y el AAB calculan la huella **antes** de generar `android/` y se la pasan a Gradle
    (`EXPO_UPDATES_FINGERPRINT_OVERRIDE`): así es la misma que calcula `eas update` aunque el workflow toque
    `build.gradle`. Se ve en el resumen de cada compilación.
- `ota.yml`: al entrar algo de la app a main, typecheck y pruebas, y luego `eas update`. Sin el secreto `EXPO_TOKEN`
  se salta y avisa.
- Las compilaciones de prueba (humo, recorrido) apagan las actualizaciones: prueban el código de su rama, no lo
  publicado.
- Los valores de Supabase son públicos por diseño y van también en el ambiente «production» de EAS.

**Lo que no entra.** Firmar las actualizaciones (code signing de EAS es de planes de pago). Lo que protege es el
token: solo vive en los secretos de GitHub y solo lo usa este workflow, en main.

**Consecuencias.**
- Una actualización se baja al abrir la app y se usa desde la siguiente vez que se abre.
- Un arreglo nativo sigue pidiendo APK: el resumen de `ota.yml` dice la versión nativa a la que le llega.
- Si el token se filtra, alguien podría publicar código a todos: se borra en expo.dev y se crea otro.
