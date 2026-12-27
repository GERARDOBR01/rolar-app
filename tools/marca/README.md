# La marca: campaña y página

## El logo

```bash
node tools/marca/logo.mjs --ver=foto.png
```

De un dibujo saca los íconos de la app, el del arranque, el de Google Play (`play/`) y el fondo en `app.json`. Para cambiarlo, cambia la línea
`ELEGIDO` y corre el guion ([decisión 0081](../../docs/decisions/0081-el-logo.md)). Un dibujo nuevo lleva `seguro` (el círculo que no se debe cortar) y, si algo se
sale a propósito, `sangra`. La oficina de diseño avisa si falta correrlo o si Android recortaría algo.

`capturas.mjs` vuelve a tomar `docs/capturas` con datos inventados (cómo, arriba del archivo). `tema.mjs` lee los colores de `theme.ts`: aquí no se
copian.

## La campaña y la página

Generadores de las piezas de la campaña «Tu gym no sabe que peleas» y de la página de Rolar
([gerardobr01.github.io/rolar](https://gerardobr01.github.io/rolar/), repo `GERARDOBR01/rolar`). El arte de la
campaña es el atardecer (`apps/mobile/src/figures/pictos.ts`) con los colores de Barrio; la página usa el cartel, los lugares y las
capturas de `docs/capturas` (decisión 0069).

```bash
cd tools/marca
npx esbuild ../../apps/mobile/src/figures/pictos.ts --bundle --format=esm --platform=node --outfile=pictos.mjs
node -e "import('./pictos.mjs').then(m=>require('fs').writeFileSync('pictos.json',JSON.stringify({PICTOS:m.PICTOS,FLOOR:m.FLOOR})))"
node campana.mjs Rolar        # png/: perfil, 9 publicaciones, destacadas e historia
node vista.mjs Rolar rolar.app  # png/vista-perfil.png: cómo se ve el perfil
node sitio.mjs ../../../rolar  # la página, en el clon del repo rolar. El enlace para donar es DONAR, arriba del archivo
```

Necesita Chrome (variable `CHROME` si no está en la ruta de Windows) y las fuentes Inter de `node_modules`; `logo.mjs` y
`capturas.mjs`, Playwright. `hoy.png` y `pantalla.jpg` son capturas viejas del emulador, con datos de prueba: ya nada de aquí las usa.
