# Barrio: la cara nueva de Rolar (en maqueta)

Relevo del 27 de diciembre de 2026. **Nada de esto está en la app todavía.**

## Lo que decidió el dueño

- La dirección es **Barrio** con el personaje **Atleta** (cabeza chica, piernas largas). Se comparó con otras ocho y se quedó.
- App muy inmersiva: que al abrirla parezca otro mundo, y que se pueda ver por horas. Los colores salen del diseño.
- **Sin pixeles en botones ni íconos:** los íconos son de línea. El pixel es del lugar y del Atleta.
- La referencia de iOS se queda.
- **No integrar hasta que él lo diga.** Antes de que algo llegue a los teléfonos, se le enseña el antes y después.

Sin contestar: si se empieza a integrar ya, y si el color lo pone solo el lugar o también avisa cuando el tapete está cerca.

## Qué trae la maqueta (cuarta vuelta)

La hora real cambia el lugar; las pestañas se recorren caminando; el Atleta responde al tocarlo; piel, pelo, peinado y cinta se
eligen; la hoja enseña los discos de cada lado; el cuarto guarda recuerdos (foto, planta, copa) y sale un gato; el cierre
pone el sello en el mes. Fuera, a propósito: rachas diarias, premios al azar por entrenar y avisos que insisten.

## Cómo entraría a la app

1. **La cara:** colores en `theme.ts`, la letra, los seis lugares y el Atleta. Cambia cómo se ve, no cómo funciona.
2. **Lo vivo:** hora real, caminar entre rincones, saludo y vibración (con interruptor).
3. **Lo tuyo:** armar tu Atleta, los discos de la barra y los recuerdos. Guarda datos nuevos.
4. **El ícono:** pide APK nuevo.

Pide una decisión nueva en `docs/decisions/` y cambiar `docs/ESENCIA.md`, que hoy dice que el movimiento no decora.
Los sprites y las escenas de la app son datos generados: se cambian en `tools/monito/` y `tools/escenas/`, no a mano.
Los colores también están repetidos en `tools/monito/sprites.mjs` y `tools/marca/sitio.mjs`.

## Los archivos

Se corren desde esta carpeta, con `npm ci` hecho en la raíz.

- `barrio.html`: la página. `node gen6.mjs` le mete los dibujos y deja `barrio/index.html`; `node foto6.cjs` la recorre y toma fotos.
- `lugares.mjs` repinta los seis lugares y escribe `lugares.json`. `monhoja.mjs` trae las paletas y arma las hojas del Atleta.
- `mon/sprites.mjs --estilo=atleta --pelo=copete|corto|chongo|chino --solo=push,legs,rest,bjj` dibuja al Atleta. La pose `pull` solo está en
  quieto: falta generarla con movimiento.
- `fuente/`: Archivo Black expandida (licencia OFL), para los títulos.
- `pendiente-botones-44.patch`: otra cosa, lo que quedó a medias de los botones de 44.

## Los botones de 44, a medias

`git apply tools/marca/barrio/pendiente-botones-44.patch` desde la raíz. El alfil aceptó la idea con condiciones y vetó el código por tres cosas:

1. `NumField.tsx`: en las filas de `LogEditor` hay 6 px entre vecinos, así que ahí el `hitSlop` va de 3 o menos, con su prueba.
2. `ideas.md` y las reglas afirman de más: faltan «Ver las N» (`Rewards.tsx`), MatNote (`(tabs)/index.tsx`) y «Ver lo que oí» (`confirmar/[id].tsx`).
3. El comentario «Lo demás se mide en las fotos» no es cierto.

Corregido eso, le toca una segunda revisión del alfil antes de mergear. El parche también trae `docs/research/marca.md`.
