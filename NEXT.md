# Qué sigue

**Meta:** que Rolar acierte todos los días y que la usen personas de verdad. Hasta que eso pase no se agregan funciones.

Lo de antes está en [`docs/historial.md`](docs/historial.md); las razones, en [`docs/decisions/`](docs/decisions/).

## En orden

1. **La nube, viva.** El proyecto gratis de Supabase se pausó en diciembre por falta de uso. El flujo «Vigilancia» la revisa
   dos veces al día. Antes de abrirla a más gente, decidir si se paga el plan que no se pausa.
2. **El motor.** Que la descarga termine y que el volumen vuelva después de un día suave (auditoría del 23 de diciembre).
3. **Lo que falta para publicar** (abajo, «Tu parte»).
4. **Dos semanas de uso propio**, anotando en qué se equivocó Hoy. Luego, 3 a 5 compañeros del tapete.
5. **Prueba cerrada en Google Play** (12 personas durante 14 días, si la cuenta es personal y nueva).

## Tu parte

- [ ] GitHub > Settings > Secrets and variables > Actions: `EXPO_TOKEN` (expo.dev > Account settings > Access tokens). Sin
      él, las actualizaciones sin APK no salen y `ota.yml` queda en rojo.
- [ ] `bash subir-secretos.sh` en `Documents\Palestra-Play`: los cuatro `ROLAR_UPLOAD_*` que pide `play.yml`.
- [ ] Supabase > SQL Editor, si no lo has hecho: `insert into public.app_admins (user_id) values ('<tu id>');` para publicar
      programas del libro.
- [ ] Supabase > Authentication > URL Configuration: Site URL `https://gerardobr01.github.io/rolar/legal/confirmada.html` y,
      en Redirect URLs, `rolar://**` y `https://gerardobr01.github.io/rolar/**`.
- [ ] La cuenta de Google Play Console, y ahí declarar Health Connect y llenar Data safety.

## Por decidir

- **Pierna y espalda con jiu jitsu entre semana.** Simulando 16 semanas de gym 3 días y jiu jitsu 2 o 3, salen todas suaves:
  casi siempre toca rolar al día siguiente. Y como un día suave nunca propone subir de peso, esa fuerza no avanza.
  Propuesta: que el día antes de rolar siga con menos series y sin fallo, pero sí pueda proponer subir el peso.
- **El campamento** baja a la mitad de las series durante cuatro semanas; la evidencia de esa mitad es para las 1 a 3 semanas
  antes de competir ([investigación](docs/research/fuerza-para-competir.md)).
- **La voz:** el parser `gym-5` está sin medir en el Lab. No se despliega `parse-recording` sin medirlo.
- **Errores en teléfonos ajenos:** hoy no hay reporte. Google Play junta los cierres de quien instala desde ahí; si hace falta
  más, se decide cómo y se dice en la política de privacidad.

## Después de que la usen

- La rama `jiu-jitsu`: diario de rolas, fuerza para el tapete y tema de la temporada (hay lógica, falta la interfaz).
- El widget «Hoy toca», una pose por ejercicio y los sellos en pixel art.
- MMA e Hyrox, con su propio catálogo.
