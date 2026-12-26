# 0070. La oficina de seguridad

**Fecha:** 2026-12-26. **Estado:** hecha en la rama; se aplica al mergear.

**Contexto.** El dueño pidió que cada área de Rolar (seguridad, técnico, diseño) tenga sus reglas y se revise sola, empezando por
seguridad. Se atacó la base con dos cuentas de prueba y se leyó todo lo demás. Leer o cambiar lo ajeno no se pudo. Entró esto:

- **Los audios no tenían ningún tope.** `20261206000000_endurecer` dice en su comentario que pone 10 MB y solo audio, pero la
  instrucción no está. Ahora: 10 MB por archivo, solo audio, 40 al día y 200 MB por cuenta, y solo el nombre que pone la app.
- **Una cuenta podía llenar la base** (500 MB, de todos): sin máximo de filas y con campos sin tope.
- **Una cuenta borrada podía seguir subiendo audios** hasta una hora, y uno en una subcarpeta sobrevivía al borrado.
- **Se podía colgar un ejercicio en la sesión de otro**, sabiendo su id. La otra persona no lo veía.
- **El enlace de «Olvidé mi contraseña» traía la sesión entera.** Con uno preparado, alguien podía dejarte dentro de su cuenta y leer lo
  que anotaras ahí. Ahora trae un código que solo sirve en el teléfono que lo pidió (PKCE).
- **La página de borrar la cuenta**, donde se escribe la contraseña, cargaba una biblioteca de otro sitio. Ya no carga nada.
- **El respaldo semanal no podía correr:** `.gitignore` dejaba fuera la llave pública con la que se cifra.
- **Lo que corre en GitHub** iba por etiqueta y no por SHA; el AAB de Play quedaba como artefacto que cualquiera podía bajar; las funciones
  contaban hacia afuera por qué fallaban.

**Decisión.** `tools/oficinas` tiene lo común y `tools/oficinas/seguridad` sus reglas. Corre en cada cambio, dos veces al día contra
la nube y los lunes con los avisos en rojo. [Qué revisa y qué queda fuera](../oficinas/seguridad.md).

**Razones.**
- Los topes van en la base y no en la app: a la app se la salta cualquiera.
- Colgar de lo ajeno se cerró con políticas y no con llaves foráneas dobles, que dejarían a PostgREST sin saber cuál usar.
- Los paquetes con avisos se aceptan con fecha y con una prueba de que la app no los alcanza.

**Lo que cuesta.** Los enlaces de contraseña pedidos con la versión anterior dejan de servir: hay que pedir otro. El enlace ya no se
puede abrir en un teléfono distinto del que lo pidió. El tope diario de la voz no se aplica hasta desplegar `parse-recording`.
