# 0078. La fábrica y sus piezas

26 de diciembre de 2026. Idea del dueño: juntar las oficinas con el ajedrez que empezó con los peones, para que haya puestos con distinto poder.

**Cada puesto es una pieza, con un poder y un límite**: rey, dama, torre, alfil, caballo y peón. La tabla está en [`proceso.md`](../oficinas/proceso.md).
Lo importante no es el nombre, es quién detiene a quién: el alfil puede vetar y la torre cerrar, aunque la dama ya haya terminado. El mismo día que se
escribió, el alfil vetó código de la dama porque una prueba había quedado vacía, y tenía razón.

**Los límites se cumplen con herramientas, no con palabras.** El peón no tiene con qué escribir ni correr comandos, y el alfil no tiene editor. La regla
`piezas` falla si alguien les da más. El alfil y el caballo sí tienen terminal, porque corren pruebas: que no suban nada con
ella depende de su instrucción. Ninguno hereda los conectores de la sesión, como el correo.

**Cada pieza piensa con lo que cuesta su error.** Peón: Sonnet, esfuerzo medio, porque son varios y se comprueba lo que traen. Dama y caballo: Opus,
medio, y alto en lo delicado. Alfil: Opus, alto siempre. La torre no usa modelo. Es el punto de partida que pidió el dueño, no una medición: todavía
no se ha comparado cuánto encuentra cada quien con más o menos esfuerzo.

**El código también se audita**, no solo la idea: la línea pasa de siete estaciones a ocho.

**Una rama es una orden abierta.** Había 31 y 26 ya estaban en main: parecían trabajo pendiente y no lo eran. La regla `ramas` avisa los lunes.
