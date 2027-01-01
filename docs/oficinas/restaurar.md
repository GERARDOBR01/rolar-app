# Devolver un respaldo

Para cuando se pierda la base: un proyecto borrado, una migración que salió mal o una cuenta de Supabase perdida. El respaldo es de cada domingo.

**Qué vuelve:** las cuentas y todo lo que se anotó. **Qué no:** los audios, las contraseñas y lo que se anotó después de ese domingo, salvo lo que
siga en cada teléfono.

1. Crea un proyecto nuevo en Supabase y aplícale las migraciones (`npx supabase link` y `npm run db:push`). Nunca sobre el que ya tiene gente.
2. Baja el respaldo: GitHub > Releases > «Respaldo …», que es un borrador y solo ves tú.
3. En tu computadora, con tu llave:

   ```bash
   node tools/respaldo/restaurar.mjs respaldo.rolar "C:\ruta\llave-privada.pem" restaurar.sql
   ```

4. Corre `restaurar.sql` contra el proyecto nuevo, con `psql` y la conexión directa. Es todo o nada, y se detiene si ya hay una cuenta.
5. Borra `restaurar.sql`: trae los datos de todos sin cifrar. No lo subas a ningún lado.
6. Configura las cuentas como estaban (correo propio, plantillas, doble confirmación) y corre `node tools/oficinas/revisar.mjs seguridad --nube`.
7. La app apunta a la dirección del proyecto: cambiarla es una versión nueva. Cada persona entra con «Olvidé mi contraseña».

**Ensayado:** de ida y vuelta con datos inventados en una base en memoria (`tools/respaldo/restaurar.test.mjs`), en cada cambio.
**Sin ensayar:** contra una Supabase de verdad, sobre todo que sus cuentas acepten lo que se les escribe y que llegue el correo para la contraseña.
