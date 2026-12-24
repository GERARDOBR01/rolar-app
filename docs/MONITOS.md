# Cómo se dibujan los monitos de Rolar

Estándar de calidad para cualquier monito nuevo o corregido. Sale de lo que ya hay en la app (decisión 0029,
`tools/monito/sprites.mjs`, `tools/monito/pixel.mjs`, `apps/mobile/src/figures/sprites.ts` y `spritePalette` en
`theme.ts`). Si una regla de aquí choca con el código, manda el código y se corrige este archivo.

## 1. Dónde vive un monito

- Se dibuja con formas en `tools/monito/sprites.mjs` y se genera `sprites.ts` con `node tools/monito/sprites.mjs`.
  **Nunca se edita `sprites.ts` a mano.** Para revisarlo en grande: `node tools/monito/sprites.mjs --ver`.
- Cada monito es una cuadrícula de letras. `.` es vacío y `o` es el contorno. Cada material tiene tres letras
  (base, sombra, brillo): piel `a A b`, pelo `h H i`, kimono `g G f`, cinta `e E d`, playera `t T u`,
  short `s S r`, tenis `w W v`, banda/cinturón/botella `n N m`, fierro `p P q`.
- Los colores no van en el dibujo: los pone `spritePalette(belt)`. La cinta del de kimono es la del usuario.

## 2. La cuadrícula

- **Alto fijo: 60 filas.** Todos los monitos miden lo mismo para que se vean de la misma familia.
- **Ancho según la pose** y siempre par si se puede: kimono 40, descanso 42, jalón 46, empuje 52, pierna 62.
- **`ground`** es la fila justo debajo del contorno de los pies (la última fila con dibujo, más uno). Tiene que ser
  exacto: la app coloca al monito con `top = suelo − ground × px`. Si `ground` está mal, el monito flota o se hunde.
- Deja **1 o 2 filas vacías** abajo como máximo, y nada de dibujo por debajo de `ground`.
- Cada pixel del dibujo mide **pixeles enteros del teléfono** (`pixelSize` en `Sprite.tsx`). No se escala con
  decimales ni se suaviza: siempre `shape-rendering="crispEdges"`.

## 3. Proporciones (juego de peleas)

- Cabeza grande: es la misma en todos (`head()` y `face()` en `sprites.ts`). No se redibuja por pose.
- Manos y pies grandes, se leen bien en chico.
- De frente. Hombros anchos y cintura angosta.
- Medidas de referencia en el de kimono (40 × 60): cabeza filas 1 a 14, torso y kimono 15 a 33, cinta 31 a 35,
  piernas 40 a 54, pies 55 a 57.

## 4. Luz, sombra y contorno

- Luz siempre **de arriba a la izquierda**. El brillo va del lado izquierdo de cada forma y la sombra del derecho y
  de abajo, en **las dos piernas y los dos brazos por igual** (no se espeja la luz).
- **Un solo tono de sombra y un solo brillo** por material. Nada de degradados ni tonos inventados.
- **Contorno de 1 pixel** alrededor de todo, cerrado, sin huecos ni dobles (`oo`) salvo donde dos formas se tocan a
  propósito, como el tobillo con el pie.

## 5. Piernas y brazos

- Una pierna es un **tubo de ancho constante** o que se angosta **de forma pareja** hacia el tobillo. Nunca ancho que
  sube y baja fila por fila (ancho 10, luego 11, luego 10): eso es lo que se ve «amorfo».
- Si la pierna va inclinada, el escalón es **regular**: un pixel de corrimiento cada mismo número de filas.
- El dobladillo del pantalón (kimono) es **una fila de sombra recta** antes del pie.
- El pie se ve completo: **planta plana** en la fila del suelo, apuntando un poco hacia afuera. El pie siempre es
  más ancho que el tobillo.
- Dos piernas: mismo ancho, misma altura y separadas igual del centro. Lo mismo con los brazos.
- Codos y rodillas doblados se marcan con un cambio de dirección claro, no con un bulto.

## 6. Nada flota: la regla del suelo

- Todo monito tiene **un punto de apoyo visible** que toca la línea del suelo: los pies si está de pie, la espalda o
  el costado si está acostado, las rodillas si está hincado, las manos en la barra si cuelga.
- La línea del suelo es el **borde de arriba del tapete o del piso** de la escena (la banda morada en las viñetas). El
  apoyo toca ese borde **exacto**: ni un pixel arriba (flota) ni dentro (se hunde), salvo que la pose sea hundirse.
- Bajo el apoyo va una **sombra de contacto**: una barra redondeada, oscura y translúcida (morado tinta al 25-30 %),
  un poco más ancha que el apoyo.
- Un monito acostado se coloca **girado 90°** y se mide su borde más bajo después de girarlo, no antes.
- El que cuelga de la barra no toca el suelo, pero la barra sí está anclada a algo visible.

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

1. Mide 60 de alto y el ancho es el de su pose.
2. `ground` es la fila debajo de los pies, y no hay dibujo debajo.
3. Solo usa letras de la paleta; cada material con su base, sombra y brillo.
4. Contorno de 1 pixel, cerrado, sin huecos.
5. Luz arriba a la izquierda en todo, también en la pierna y el brazo derechos.
6. Piernas de ancho parejo, mismo ancho las dos, dobladillo recto y pies con planta plana.
7. Se lee la pose en chico (a 2 px por pixel, unos 120 puntos de alto) y en grande (a 4 px).
8. En la escena, el apoyo toca la línea del suelo exacto y tiene su sombra.
9. Se ve bien con las cinco cintas (`sprites.test.ts` ya revisa que se pueda pintar con cualquiera).
10. Tiene su texto para lectores de pantalla en `SPRITE_ALT`.
11. Se revisa en el recorrido del emulador junto con las demás pantallas.

## 9. Lo que ya conviene corregir

- **Piernas del de kimono (`bjj`):** de la fila 41 a la 47 el ancho sube y baja un pixel, y los pies (filas 54 a 56)
  salen como una astilla de piel al lado del dobladillo. Propuesta probada en los bocetos: piernas que se angostan
  parejo de 11 a 9 pixeles, dobladillo de sombra recto en la fila 54 y pie de planta plana en las filas 55 a 57.
