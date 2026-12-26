# 0076. Tu edad y llevarte tus datos

26 de diciembre de 2026. Las dos las pidió el dueño, después de pasar la auditoría.

**El año en que naciste se pide al crear la cuenta.** Solo el año: basta para decidir y es menos dato. Con menos de 13 no se crea. De 13 a 17 hay una
casilla: su mamá, su papá o su tutor lo sabe y lo acepta. Rolar le cree a quien contesta; comprobarlo pediría documentos, que es peor. Como no se
sabe el día, quien cumple 13 este año espera al siguiente, y quien cumple 18 cuenta como menor.

**A quien ya tenía cuenta se le pide una vez, y se guarda primero en el teléfono.** Así nadie se queda fuera de su entreno por no tener señal. Si dice
que tiene menos de 13, puede salir o borrar su cuenta. Vuelve a pedirse si en Atleta cambias el año a uno de menor.

**Ya no se pregunta en la bienvenida**, que aceptaba desde 12 años y no cuadraba con el resto.

**Tus datos, en un solo archivo.** Una tabla que abre en Excel o en Hojas de cálculo, con una fila por serie, clase, dolor, medida y comida, con palabras y
no con ids. Un archivo por tabla sería más exacto para una máquina, pero esto es para una persona. Se baja por páginas, porque la nube da mil filas
por pregunta y si no, el archivo saldría cortado sin avisar. Un texto que parece fórmula lleva un apóstrofo, para que la hoja de cálculo no lo ejecute.

**Lo que no lleva:** ids, dónde está tu audio, lo que respondió la IA, tu correo, tu nombre, tu foto, ni lo de Health Connect. Si algo no ha subido, se
dice antes. El archivo vive en la memoria de paso y se borra al volver a la app pasada una
hora (antes podría dejar a medias a la app que lo lee), al pedir otro, al salir y al borrar la cuenta.

**La política cambió, y la app lo dice una vez.** La página lo prometía y no había cómo. A quien se le pide el año se le dice en esa misma
pantalla. `POLICY_VERSION` en `lib/consent.ts`.
