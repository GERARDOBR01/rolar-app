// Las licencias de lo que va en la app (pantalla «Licencias»). Los datos los arma tools/licencias/licencias.mjs y pesan: se piden
// al abrir la pantalla, no al abrir la app.

export interface Licencias {
  directas: string[];
  letras: { nombre: string; licencia: string; aviso: string; texto: number }[];
  /** `ruta`: su lugar en package-lock.json. `texto`: cuál de `textos`. */
  paquetes: { ruta: string; nombre: string; version: string; licencia: string; aviso: string; texto: number }[];
  /** Cada texto una sola vez. */
  textos: string[];
}

export interface GrupoDeLicencia {
  nombres: string[];
  licencia: string;
  aviso: string;
  texto: number;
}

export const cargarLicencias = (): Promise<Licencias> => import('./licencias.json').then((m) => (m.default ?? m) as Licencias);

/** Los paquetes con el mismo aviso y el mismo texto, juntos: casi todos los de Expo son uno. */
export function porAviso(paquetes: Licencias['paquetes']): GrupoDeLicencia[] {
  const grupos = new Map<string, GrupoDeLicencia>();
  for (const p of paquetes) {
    const llave = `${p.texto}|${p.licencia}|${p.aviso}`;
    const g = grupos.get(llave) ?? { nombres: [], licencia: p.licencia.replace(/ AND /g, ', ').replace(/ OR /g, ' o '), aviso: p.aviso, texto: p.texto };
    const nombre = `${p.nombre} ${p.version}`;
    if (!g.nombres.includes(nombre)) g.nombres.push(nombre);
    grupos.set(llave, g);
  }
  // Primero los nombres sin «@»: «expo» dice más que «@expo/cli».
  for (const g of grupos.values()) g.nombres.sort((a, b) => Number(a.startsWith('@')) - Number(b.startsWith('@')));
  return [...grupos.values()];
}

/** «expo, expo-asset y 34 más», sin las versiones: esas van adentro. */
export function titulo(g: GrupoDeLicencia): string {
  const nombres = [...new Set(g.nombres.map((n) => n.replace(/ [^ ]+$/, '')))];
  if (nombres.length <= 2) return nombres.join(' y ');
  return `${nombres.slice(0, 2).join(', ')} y ${nombres.length - 2} más`;
}
