# 0082. Al borrar una sesión contada con la voz se va también su audio

**Fecha:** 2026-12-27. **Estado:** lo encontró la oficina de leyes y lo aceptó el dueño.

Antes, borrar en Diario quitaba la sesión y dejaba en la nube el audio y lo que se entendió. Quien borra espera que se vaya todo.

- El buzón (`lib/voice-delete.ts`) borra la sesión, luego el archivo y al final su fila, que se lleva sus lecturas. Si falla a la mitad,
  se repite entero: el audio nunca se queda sin la fila que dice dónde está.
- «Lo que cuenta el usuario es inmutable» sigue igual: nadie lo cambia. Borrarlo es un derecho suyo, y no se puede deshacer.
- El tope diario de la voz no se reinicia al borrar: se cuenta aparte (0069).
- **No cambia:** las grabaciones que se descartan sin guardar y las de sesiones borradas antes. La política lo dice, y se quitan si alguien lo pide.
- Un teléfono con la versión de antes sigue dejando el audio hasta que se actualice.
