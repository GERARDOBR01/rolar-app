# 0041. Que siempre quede qué entrenar con un dolor

**Fecha:** 2026-12-24. **Estado:** lo pidió el dueño.

**Contexto.** Se midió cada día de gym con cada zona que duele, en cada lugar y con cada experiencia. Sin equipo, el empuje
quedaba en 0 ejercicios con el hombro lastimado y en 1 con la muñeca; la espalda, en 2 o 3 con el codo o la mano.

**Decisión.**
- Trece ejercicios, casi todos con liga o sin equipo. `CATALOG_VERSION = 8`, de 161 a 174. Las reglas del motor no cambian.
- **Muñeca:** presses con liga, isométrico en el marco de la puerta, lagartija delfín (sobre los antebrazos).
- **Hombro:** solo tríceps con el codo pegado al cuerpo. Todo empuje de pecho carga el hombro, así que no se inventa uno: ese
  día queda en 2 y el motor ya lo manda al final.
- **Codo y mano:** jalón con brazos rectos, dominada escapular, elevación en Y, curl con liga.
- Las lagartijas con los puños no se cuentan como «sin muñeca»: la muñeca va recta, pero sigue cargando el peso.
- La voz no los conoce todavía (`since: 8`): el parser no se toca sin medirlo.

**Efecto en quien no tiene dolor.** En gym, las rutinas de partida quedan iguales. Sin equipo entran algunos de liga donde
faltaba (bíceps, press de hombro).

**La prueba** «con un dolor siempre queda qué entrenar» recorre todas las combinaciones: al menos 4 ejercicios, o 2 en empuje y
espalda con el hombro lastimado.

**Pendiente.** Que un fisioterapeuta revise qué articulación carga cada uno, junto con «Volver de un dolor».
