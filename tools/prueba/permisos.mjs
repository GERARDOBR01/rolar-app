// Los permisos que pide un paquete de Google Play (.aab), uno por renglón. Ahí el manifiesto va en protobuf (XmlNode de aapt2): cada texto
// lleva antes su largo, que puede parecer una letra, así que buscarlos con grep inventa nombres o se salta los que no conoce. Uso:
//   unzip -p rolar.aab base/manifest/AndroidManifest.xml | node tools/prueba/permisos.mjs
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Los campos de un mensaje de protobuf: [número, contenido]. Solo interesan los que llevan largo (tipo 2). */
function campos(b) {
  const out = [];
  let i = 0;
  const entero = () => {
    let n = 0;
    for (let k = 1; ; k *= 128) {
      if (i >= b.length) throw new Error('manifiesto cortado');
      const c = b[i++];
      n += (c & 127) * k;
      if (c < 128) return n;
    }
  };
  while (i < b.length) {
    const llave = entero();
    const tipo = llave % 8;
    if (tipo === 0) entero();
    else if (tipo === 1) i += 8;
    else if (tipo === 5) i += 4;
    else if (tipo === 2) {
      const largo = entero();
      if (i + largo > b.length) throw new Error('manifiesto cortado');
      out.push([Math.floor(llave / 8), b.subarray(i, (i += largo))]);
    } else throw new Error('no es un manifiesto de AAB');
  }
  return out;
}
const de = (mensaje, n) => campos(mensaje).filter(([k]) => k === n).map(([, v]) => v);

/** XmlNode.element = 1; XmlElement: name = 3, attribute = 4, child = 5; XmlAttribute: name = 2, value = 3. */
export function permisos(nodo) {
  return de(nodo, 1).flatMap((e) => {
    const suyo = /^uses-permission/.test(String(de(e, 3)[0] ?? ''))
      ? de(e, 4).filter((a) => String(de(a, 2)[0]) === 'name').map((a) => String(de(a, 3)[0]))
      : [];
    return [...suyo, ...de(e, 5).flatMap(permisos)];
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log([...new Set(permisos(fs.readFileSync(0)))].sort().join('\n'));
