# 0088. Editar tu rutina desde la hoja

**Fecha:** 2027-01-01. **Estado:** hecha y auditada en la rama; se aplica al mergear. La pidió el dueño: «que editar sus rutinas sea muy fácil y
agradable». Amplía la [0013](0013-la-hoja-y-como-entrenas.md), la [0014](0014-el-gym-de-quien-pelea.md) y la
[0018](0018-tus-rutinas-y-tu-cuerpo.md).

**El problema.**
- Después de «Cambió algo», lo que agregabas nacía sin marcar y se perdía al guardar: seis ejercicios en la hoja, cinco guardados. Cambiar
  sentadilla por curl dejaba el curl con 100 kg.
- «Guardar como rutina» guardaba la hoja de hoy encima de la tuya. En un día suave, cuatro series quedaban en dos para siempre.
- Desde la hoja no se podía agregar un ejercicio, ni moverlo, ni cambiarle las series.

**Decisión.**
- **«Cambió algo» quiere decir que ya terminaste.** Se guarda en el borrador. Desde ahí lo que agregas nace hecho, «Cambiar» trae el peso del
  nuevo y abre su fila, y no se sugiere subir. «Me duele» y «No me gusta» solo se anotan: no entra un ejercicio que nadie hizo. Al reabrir la app
  vuelves a la lista, no a la hoja.
  Mientras no corrijas nada, «Deshacer» regresa a la hoja con sus marcas, también al reabrir. Si acabas de abrirla, la línea lo sugiere. No se
  adivina por la hora: hay quien abre la hoja después de entrenar, solo para anotarla.
- **Se aplica la diferencia, nunca la hoja** (`core/keep.ts`). Se compara el borrador con la hoja como abrió y eso se le hace a la rutina entera,
  tal como está en ese momento. Cada ejercicio recuerda su lugar, no su nombre, porque puede ir dos veces.
  - Lo que no entró por dolor, gusto, tiempo o equipo se queda en su lugar. Quitar o mover a su sustituto no toca al original.
  - Si las series venían recortadas, cuántas son no se ofrece. El peso y las repeticiones nunca: salen de tus sesiones.
  - Dejar series sin marcar no es quitarlas. Lo que agregaste y no hiciste no cuenta. Aceptar «cambia a X», sí.
  - Lo nuevo entra con las series de un día fuerte, si hoy venían recortadas.
- **Una línea al terminar, que se puede ignorar:** «Agregaste curl con barra. Dejarlo en Día A». Con varios, «Cambiaste 3 cosas». Lo que
  sale de tu rutina va siempre por su nombre: «Agregaste curl con barra y quitaste press militar». Después, «Deshacer» la regresa. Nunca dice
  que algo te dolió. Si la hoja la armó Rolar: «Guardar como rutina tuya», que crea otra fuera de tu plan o dice que ya la tienes. Si no cabe, lo dice y no borra otra.
- **En la hoja, una entrada más:** «Acomodar», con subir, bajar, superserie, una serie más y una menos. El menú no se cierra, y lo que no se puede
  se apaga en su lugar para que nada se mueva bajo el dedo. Al pie, «+ Agregar ejercicio». La hoja sigue sin ± ni casillas.

**Lo que cuesta.**
- Si la rutina cambió o la borraste mientras entrenabas, no se ofrece nada. Un entreno que ya estaba abierto al actualizar, tampoco.
- La línea sale una vez. Si cierras «Hecho», los cambios de hoy quedan en la sesión y la rutina se edita en Tus rutinas.
- Terminar con «Contarlo con la voz» no ofrece la línea.
- En el guiado, «Guardar como rutina» ya no está a media sesión: sale al terminar. A mano y desde el Diario sigue en la lista, y corregir una
  sesión guiada nunca cambia una rutina que ya tienes.
- Mover un ejercicio lo saca de su superserie si sale por la orilla. Uno de fuera la salta entera: no se mete en medio.
- En el teléfono queda una copia del último entreno guardado, para esa línea. No sube a la nube.
