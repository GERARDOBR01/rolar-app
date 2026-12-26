# La marca: campaña y página

Generadores de las piezas de la campaña «Tu gym no sabe que peleas» y de la página de Rolar
([gerardobr01.github.io/rolar](https://gerardobr01.github.io/rolar/), repo `GERARDOBR01/rolar`). El arte de la
campaña es el atardecer de antes (`apps/mobile/src/figures/pictos.ts`); la página ya usa el cartel, los lugares y las
capturas de `docs/capturas` (decisión 0069).

```bash
cd tools/marca
npx esbuild ../../apps/mobile/src/figures/pictos.ts --bundle --format=esm --platform=node --outfile=pictos.mjs
node -e "import('./pictos.mjs').then(m=>require('fs').writeFileSync('pictos.json',JSON.stringify({PICTOS:m.PICTOS,FLOOR:m.FLOOR})))"
node campana.mjs Rolar        # png/: perfil, 9 publicaciones, destacadas e historia
node vista.mjs Rolar rolar.app  # png/vista-perfil.png: cómo se ve el perfil
node sitio.mjs ../../../rolar  # la página, en el clon del repo rolar. El enlace para donar es DONAR, arriba del archivo
```

Necesita Chrome (variable `CHROME` si no está en la ruta de Windows) y las fuentes Inter de `node_modules`.
`hoy.png` y `pantalla.jpg` son capturas del emulador con datos de prueba.
