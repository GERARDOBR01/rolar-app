# 0067. El cartel, y una noche morada

**Fecha:** 2026-12-26. **Estado:** el dueño escogió la dirección (C, entre tres). Falta que la vea en su teléfono.

- **El problema:** los lugares y los monitos tenían carácter, pero lo de alrededor se veía apagado: beige sobre beige, botones que
  parecían desactivados y un modo oscuro en negro de iOS, sin relación con las escenas. La placa de «Hoy» tapaba el dibujo.
- **El cartel** (`components/Cartel.tsx`): lo principal va en un bloque impreso con el color de qué tan cerca está el tapete, con la
  trama de puntos arriba y la letra en papel (`cartelColors`). Está en Hoy, en el título de la hoja y en el cierre, en los tres estilos.
- **Hoy:** la fecha va en una etiqueta de papel. En Lugares, la semana baja: va después del cartel.
- **Los colores:** papel más claro y menos amarillo; los botones secundarios, en papel con orilla. En oscuro, la tinta morada de las
  escenas en vez del negro, y letra color papel. Todo pasa el contraste mínimo de 4.5 (`theme.test.ts`), también sobre el cartel.
- **La hoja:** el peso, grande y a la derecha (`lib/sheet-weight.ts`). Si las series llevan pesos distintos, cada línea dice el suyo.
- **Tu cuerpo:** primero el dibujo, con los mismos colores que las barras. Barra solo para lo cargado, lo que duele o lo que tocas; lo
  demás son nombres que se tocan igual que antes.
- **El color dice lo mismo en todos lados:** «Hecho» salía siempre en morado, aunque fuera gym. Ahora sigue la cercanía al tapete, y en
  «Tu semana» el jiu jitsu va en morado y el gym en azul.
- **El costo:** con una pregunta arriba, la semana queda casi tapada por la barra; se ve al deslizar.
- `packages/core` no cambió.
