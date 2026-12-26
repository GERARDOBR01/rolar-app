# 0068. Monitos y lugares con volumen

**Fecha:** 2026-12-26. **Estado:** aceptada. Cambia cómo se dibujan los monitos (0029, 0033) y los lugares (0033), y los
sellos (0023). Sigue al cartel (0067).

**Contexto.**
- Al dueño le gustó el cartel, pero pidió llevar el mismo diseño más lejos, sobre todo «los dibujos, los gimnasios y el
  monito», con más volumen.
- Los monitos tenían tres tonos por material y salían de formas planas. Los lugares eran dibujos planos a dos tintas.

**Decisión.**
- **Un solo cuerpo en 3D** (`tools/monito/volumen.mjs` y `sprites.mjs`). Cada pose dice dónde van la cadera, las manos y los
  pies; de ahí salen músculos, pliegues y sombras, y también los cuadros de su movimiento. Se redondea a pixeles con seis
  tonos por material: sigue siendo pixel art.
- **Se mueven** en Hoy, al terminar, al anotar, en la bienvenida, en Ejercicio y en Técnica. Quietos si el teléfono pide
  menos movimiento, si la pantalla no está al frente o si el ejercicio es por tiempo.
- **Los lugares son cuartos en 3D** (`tools/escenas/luz.mjs`): lámparas, sol, sombras, reflejos en el piso y espejo. Al
  final pasan por la imprenta de Rolar: tonos contados con trama de puntos y sombras moradas. Son los mismos siete.
- **Los sellos** llevan el busto del monito de ese día. El color del disco sigue diciendo la cercanía al tapete.
- **Ejercicio y Técnica** usan el lugar de la pose en vez del papel con puntos; el movimiento reemplaza a la flecha.
- Todo se genera antes y va en la app como datos e imágenes: el teléfono no calcula nada en 3D y no se agregó ningún paquete.

**Consecuencias.**
- Las siete imágenes pesan cerca de 1.5 MB (antes 0.8) y los monitos, 88 KB.
- Volver a pintar los lugares tarda varios minutos sin tarjeta de video; para revisar, `--ver --rapido`.
- El ícono de la app y las figuras de calentar siguen con los pictogramas de la decisión 0023.
