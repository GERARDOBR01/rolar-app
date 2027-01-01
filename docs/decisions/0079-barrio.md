# 0079. Barrio: la cara nueva de Rolar

**Fecha:** 2026-12-27. **Estado:** el dueño eligió la dirección y dijo que se integre. Falta que vea el antes y después.
Cambia los colores (0015, 0067), la letra (0029), los monitos y los lugares (0068). El nombre no cambia.

**Contexto.**
- El azul y el morado del día son también colores de cinta: decían dos cosas a la vez.
- Convivían cuartos casi en 3D, un monito en pixeles y listas de iOS. El dueño quiere una app inmersiva, que se pueda ver por horas.

**Decisión.**
- **El color lo pone el lugar de hoy**, en toda la app: ladrillo en el sótano y el hierro, verde en el tatami y la academia, ciruela
  en el lago y naranja quemado en la hamaca. Hoy lo escoge y el teléfono lo recuerda para abrir ya con él (`lib/place.ts`).
- **La cercanía al tapete ya no es un color.** La dicen el porqué del día y los aros de la semana.
- **Lo que se anota sí tiene color fijo:** gym ladrillo, jiu jitsu verde (`kindTone`), igual en sellos, aros y semanas.
- **Los lugares van en pixeles**, en la misma cuadrícula que el monito, y **cambian con la hora del teléfono**: amanecer (6), día (9),
  tarde (17) y noche (20). La hora no cambia lo claro u oscuro de la app: eso lo sigue diciendo el teléfono.
- **El monito es el Atleta:** cabeza chica y piernas largas, sobre el mismo cuerpo y las mismas poses.
- **Los títulos, en Archivo expandida** (licencia OFL, `assets/fonts`). Lo demás sigue en Inter.
- **Sin pixeles en botones ni íconos.** El pixel es del lugar, del Atleta y de la orilla del cartel.

**Consecuencias.**
- Las imágenes pesan menos: 25 en unos 480 KB (antes siete en 1.5 MB). No hay paquetes nuevos: llega como actualización.
- Cada lugar tiene su paleta clara y oscura, y `theme.test.ts` revisa el contraste de las doce.
- **El ícono no va aquí.** Cambiarlo cambia la huella de la versión (`runtimeVersion`): los teléfonos con el APK de antes dejarían de
  recibir actualizaciones hasta instalar el nuevo. Va en su propio cambio, cuando el dueño escoja el logo.
- El mismo día el dueño pidió tres cosas de la maqueta: armar el Atleta, los discos de la barra y los recuerdos ([0080](0080-atleta-discos-recuerdos.md)).
  Caminar entre rincones y saludar al Atleta quedan fuera.
- La página, los correos y las piezas de la campaña siguen con los colores de antes.
