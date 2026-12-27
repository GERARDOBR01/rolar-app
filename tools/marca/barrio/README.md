# Barrio: la maqueta

De aquí salió la cara nueva de Rolar. Lo decidido y sus razones están en la [decisión 0079](../../../docs/decisions/0079-barrio.md).
**Ya en la app:** colores, letra, los seis lugares con su hora y el Atleta. Se cambian en `apps/mobile/src/theme.ts`,
`tools/escenas/barrio.mjs` y `tools/monito/sprites.mjs`, no aquí.

**Solo en la maqueta**, hasta que el dueño lo pida:

- Las pestañas se recorren caminando, y el Atleta contesta al tocarlo.
- Armar tu Atleta: piel, pelo, peinado y cinta. Guarda datos nuevos.
- Los discos de cada lado de la barra, y los recuerdos del cuarto (foto, planta, copa y gato).

Fuera, a propósito: rachas diarias, premios al azar por entrenar y avisos que insisten.

## Los archivos

Se corren desde esta carpeta, con `npm ci` hecho en la raíz. `node gen6.mjs` le mete los dibujos a `barrio.html` y deja
`barrio/index.html`; `node foto6.cjs` la recorre y toma fotos. `lugares.mjs` y `monhoja.mjs` arman los dibujos, y `mon/` trae los cuatro
peinados (`mon/sprites.mjs --estilo=atleta --pelo=corto`).
