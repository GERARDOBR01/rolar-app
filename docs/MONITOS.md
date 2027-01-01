# Cómo se dibujan los monitos de Rolar

Estándar para cualquier monito nuevo o corregido (decisiones [0029](decisions/0029-lugares-y-monitos.md) y
[0068](decisions/0068-monitos-y-lugares-con-volumen.md)). Si una regla de aquí choca con el código, manda el código y se
corrige este archivo.

## 1. Dónde vive un monito

- El motor es `tools/monito/volumen.mjs`: formas en 3D, luz y redondeo a pixeles. El cuerpo y las poses están en
  `tools/monito/sprites.mjs`.
- `node tools/monito/sprites.mjs` escribe `apps/mobile/src/figures/sprites.ts`. **Nunca se edita a mano.** También
  escribe `hair.ts` (peinados) y `look.ts` (la postura de cargado y las vendas, [0087](decisions/0087-hoy-inmersiva.md)); tarda unos minutos. Con `--ver`
  hace además `sprites.html`; con `--ver --quietos` o `--ver --solo=push`, más rápido y sin tocar la app.
- Los colores no van en el dibujo: los pone `spritePalette(belt)` en `theme.ts`. La cinta es la del usuario.

## 2. La cuadrícula

- Una unidad del cuerpo es un pixel. **Todas las poses van a la misma escala**: alguien parado mide `SPRITE_STAND`.
- Cada material tiene **seis tonos**, de la línea al brillo (`SPRITE_LETTERS`). `.` es vacío y `o` el contorno. Las letras no
  pueden ser números: al guardar, los números son conteos.
- `ground` es la fila justo debajo de los pies, y es la misma en todos los cuadros.
- En la app cada pixel mide pixeles enteros del teléfono (`pixelSize`), salvo en los dibujos muy chicos.

## 3. El cuerpo

- Proporción de juego de peleas: cabeza, manos y pies grandes, hombros anchos, cintura angosta.
- Es **uno solo**. Una pose nueva no dibuja músculos: dice dónde van cadera, pecho, cabeza, manos y pies, y hacia dónde
  doblan codos y rodillas.
- La cara va pixel por pixel (`marks`): a este tamaño, un ojo son unos cuantos pixeles.
- La luz viene **de arriba a la izquierda** y no se espeja.

## 4. El movimiento

- `build(t, low)`: `low` es 1 si viene cargado. `t` va de 0 (la pose quieta) a 1 (la otra punta). El cuadro 0 es el que se ve cuando no se mueve.
- Los pies apoyados no se mueven entre cuadros. El ritmo de cada pose está en `PACE` (`Sprite.tsx`).

## 5. Nada flota: la regla del suelo

- Todo monito tiene un apoyo visible en la línea del suelo. El que cuelga lleva su barra con postes.
- Bajo el apoyo va una sombra de contacto, un poco más ancha.

## 7. Dos personas (técnicas de BJJ)

- **Tú siempre con kimono blanco y tu cinta.** El compañero con **kimono morado** de la paleta y otra cinta, para que
  se distingan sin texto.
- Los dos a la **misma escala** y sobre la **misma línea de suelo**.
- Donde se tocan (agarre, gancho, pierna en la cadera), los contornos se unen: no queda hueco de aire entre ellos.
- Hasta que existan poses propias de dos personas en `sprites.mjs`, se arma con las poses que hay; cuando se use
  mucho, se dibujan poses nuevas (guardia cerrada abajo, de pie en guardia, montada, cien kilos).
- Flechas: naranja del tapete, gruesas, numeradas 1, 2, 3 en el orden del movimiento, sin tapar caras ni manos.

## 7 bis. Las figuras de calentar y estirar

- Las figuras articuladas de `figures/moves.ts` (en la rama `para-probar`) siguen las mismas reglas de suelo y de
  piernas: el talón o la punta que apoya cae en la línea del piso en **cada** postura, no solo en la última, y las dos
  piernas miden lo mismo de cadera a rodilla y de rodilla a talón.
- La de colgado no lleva piso, pero sí la barra. La vista desde arriba usa el tapete en lugar del piso.

## 8. Lista de revisión antes de dar por bueno un dibujo

1. Se lee en chico (en un sello de 40 puntos) y en grande.
2. No hay pixeles sueltos ni partes que se atraviesen en ningún cuadro.
3. El movimiento va y viene sin brincos, y los pies no patinan.
4. En la escena, los pies tocan el piso y tienen su sombra.
5. Se ve bien con las cinco cintas (`sprites.test.ts` revisa que se pueda pintar con cualquiera).
6. Tiene su texto para lectores de pantalla en `SPRITE_ALT`.
