// Cómo se lee un flujo de GitHub (.github/workflows) sin instalar nada: sus pasos y qué oficinas corre.

/** Los pasos de un flujo, como texto: desde un «- » al siguiente de la misma sangría. */
export function pasos(yml) {
  const out = [];
  let steps = -1;
  for (const l of yml.split('\n')) {
    const s = l.search(/\S/);
    if (/^\s*steps:\s*$/.test(l)) steps = s;
    else if (steps >= 0 && s > steps && /^\s*- /.test(l) && (out.at(-1)?.s === s || !out.at(-1)?.abierto)) out.push({ s, abierto: true, texto: l });
    else if (steps >= 0 && s >= 0 && s <= steps) {
      steps = -1;
      if (out.length) out.at(-1).abierto = false;
    } else if (out.at(-1)?.abierto) out.at(-1).texto += `\n${l}`;
  }
  return out.map((p) => p.texto);
}

/** Los trabajos de un flujo, sin comentarios: { nombre, texto }. Null si está escrito de una forma que aquí no se sabe leer. */
export function trabajos(yml) {
  const s = yml.replace(/(^|\s)#.*$/gm, '');
  const desde = s.search(/^jobs:\s*$/m);
  if (desde < 0 || /\\[xuU][0-9a-f]/i.test(s)) return null;
  const nombres = s.slice(desde).split('\n').slice(1).filter((l) => /^ {0,3}\S/.test(l));
  if (!nombres.length || nombres.some((l) => !/^ {2}[\w-]+:\s*$/.test(l))) return null;
  return s.slice(desde).split(/^(?= {2}[\w-]+:\s*$)/m).slice(1).map((texto) => ({ nombre: texto.trim().split(':')[0], texto }));
}

/** Con esto un paso puede fallar sin que el flujo salga en rojo, o no correr. `if: always()` sí corre siempre. */
const FLOJO = /continue-on-error:\s*(?!false)\S|\bset \+e\b|\bexit 0\b|^\s*(?:- )?shell:|^\s*(?:- )?if:(?!\s*always\(\)\s*$)/m;

/** Las oficinas que corre un flujo: { oficina, op: sus opciones, firme: si falla, el flujo sale en rojo }. */
export function oficinasDe(yml) {
  const s = yml.replace(/^\s*#.*$/gm, '');
  const trabajo = /^ {4}(if|continue-on-error):|^\s*defaults:/m.test(s);
  return pasos(s).flatMap((p) =>
    [...p.matchAll(/^(.*)\bnode tools\/oficinas\/revisar\.mjs (\w+)(.*)$/gm)].map(([, antes, oficina, despues]) => ({
      oficina,
      op: despues.match(/--\w+/g) ?? [],
      firme: !trabajo && !FLOJO.test(p) && !/[|;&]/.test(despues) && /^\s*(- )?(run:\s*)?$/.test(antes),
    })),
  );
}

/** ¿El flujo corre esta orden, sola en su paso, y sale en rojo si falla? */
export function corridoFirme(yml, orden) {
  const s = yml.replace(/^\s*#.*$/gm, '');
  return !/^ {4}(if|continue-on-error):|^\s*defaults:/m.test(s) && pasos(s).some((p) => !FLOJO.test(p) && p.split('\n').some((l) => l.trim().replace(/^- /, '') === `run: ${orden}`));
}
