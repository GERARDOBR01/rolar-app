# Los correos de Rolar

Los correos de la cuenta (confirmar y nueva contraseña) los manda Supabase con el Gmail de la app por SMTP. El nombre
que ves en la bandeja y el texto **no salen del código**: viven en el panel de Supabase. Por eso, después del cambio de
nombre, seguían diciendo Palestra.

Las plantillas están en `supabase/templates/` y `supabase/config.toml` las apunta (para la base local). En la nube se
pegan a mano, una vez:

1. **Remitente:** Supabase > Project Settings > Authentication > SMTP Settings > *Sender name*: `Rolar`.
2. **Confirmar cuenta:** Authentication > Emails > *Confirm signup*. Asunto `Confirma tu cuenta de Rolar`; cuerpo, el de
   `supabase/templates/confirmar.html`.
3. **Nueva contraseña:** Authentication > Emails > *Reset password*. Asunto `Tu nueva contraseña de Rolar`; cuerpo, el de
   `supabase/templates/nueva-clave.html`.
4. **Gmail:** en la cuenta del remitente, Google > Información personal > Nombre: `Rolar`. Algunos correos muestran ese
   nombre en vez del de Supabase.

Las plantillas usan `{{ .ConfirmationURL }}`: el enlace lleva a donde la app pidió (la página de «cuenta confirmada» o
`rolar://nueva-clave`), así que no cambia nada del flujo.

**Los colores** son los de Barrio, copiados de `theme.ts` porque un correo no puede leerlos; la oficina de diseño revisa que sigan siendo esos.
Van en tablas, con estilos en línea y sin imágenes, que es lo que Gmail respeta. **Si cambia una plantilla, hay que pegarla otra vez en el
panel:** desde el 27 de diciembre de 2026 hay unas nuevas (antes eran moradas).

No uses `supabase config push` para esto: sube todo `config.toml`, y la `site_url` de ahí es la local.
