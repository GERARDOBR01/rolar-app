// ¿Rolar se cayó durante el recorrido? Lee el registro del emulador y dice de quién fue cada caída (decisión 0075). Antes contaba
// cualquier «FATAL EXCEPTION», también la de la herramienta que lee la pantalla, y no veía los cierres nativos ni los congelamientos.
// Ante la duda, cuenta como de Rolar. Uso: node tools/prueba/logcat.mjs logcat.txt [paquete]
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

export function revisarRegistro(texto, paquete = 'com.gerardobr01.rolar') {
  const lineas = texto.split('\n');
  const malas = [];
  const ajenas = [];
  const lentas = [];
  // «12-04 10:01:36.564 16755 16769 E AndroidRuntime: …»: el tercer dato es el proceso.
  const proceso = (l) => /^\S+ \S+\s+(\d+)\s/.exec(l)?.[1];
  lineas.forEach((l, i) => {
    if (l.includes('FATAL EXCEPTION')) {
      // La línea que sigue, del mismo proceso, dice de quién es. La de la herramienta de Android no trae nombre: solo su hilo.
      const quien = lineas.slice(i + 1, i + 40).filter((x) => proceso(x) === proceso(l)).map((x) => /Process: ([\w.]+)/.exec(x)?.[1]).find(Boolean);
      const ajena = quien ? quien !== paquete : /FATAL EXCEPTION: UiAutomation\s*$/.test(l);
      (ajena ? ajenas : malas).push(l);
    } else if (/ReactNativeJS.*(Error|TypeError)/.test(l) && !l.includes('Warning')) malas.push(l);
    // Un cierre nativo: Android corta el nombre a sus últimas 15 letras.
    else if (l.includes(`>>> ${paquete} <<<`) || (l.includes('Fatal signal') && l.includes(`(${paquete.slice(-15)})`))) malas.push(l);
    else if (l.includes(`ANR in ${paquete}`)) lentas.push(l);
  });
  return { malas, ajenas, lentas };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const texto = fs.readFileSync(process.argv[2], 'utf8');
  if (!texto.trim()) {
    console.log('::error::El registro del emulador llegó vacío: no se sabe si la app falló.');
    process.exit(1);
  }
  const { malas, ajenas, lentas } = revisarRegistro(texto, process.argv[3]);
  for (const l of ajenas.slice(0, 5)) console.log(`No es de Rolar: ${l}`);
  for (const l of lentas.slice(0, 5)) console.log(`::warning::Rolar se congeló más de 5 segundos: ${l}`);
  for (const l of malas.slice(0, 20)) console.log(l);
  if (malas.length) {
    console.log('::error::Hubo errores de la app en el registro (logcat.txt).');
    process.exit(1);
  }
}
