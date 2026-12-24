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

- [ ] `bash subir-secretos.sh` en `Documents\Palestra-Play`: los cuatro `ROLAR_UPLOAD_*` que pide `play.yml`.
- [ ] Supabase > SQL Editor, si no lo has hecho: `insert into public.app_admins (user_id) values ('<tu id>');` para publicar
      programas del libro.
- [ ] Supabase > Authentication > URL Configuration: Site URL `https://gerardobr01.github.io/rolar/legal/confirmada.html` y,
      en Redirect URLs, `rolar://**` y `https://gerardobr01.github.io/rolar/**`.
- [ ] La cuenta de Google Play Console, y ahí declarar Health Connect y llenar Data safety.

## Por decidir

- **El motor a fondo** (PR #20): el campamento baja poco a poco y no a la mitad de golpe, entre otras reglas ([investigación](docs/research/fuerza-para-competir.md)).
- **La voz:** el parser `gym-5` está sin medir en el Lab. No se despliega `parse-recording` sin medirlo.
- **Errores en teléfonos ajenos:** propuesta lista en el PR #24, sin mergear porque cambia la base y la privacidad.

## Después de que la usen

- El tema de la temporada, de la rama `jiu-jitsu`. «Tus rolas» y la fuerza para el tapete están en el PR #23; la guía de gym,
  en el #25.
- El widget «Hoy toca», una pose por ejercicio y los sellos en pixel art.
- MMA e Hyrox, con su propio catálogo.
