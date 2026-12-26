// Lo que la oficina de seguridad sabe y acepta, con su razón y hasta cuándo. Nada se acepta para siempre: al vencer, avisa y
// se vuelve a mirar. Agregar algo aquí es una decisión: va en un commit y se puede discutir.

/**
 * Paquetes con avisos de `npm audit` que la app lleva pero no puede alcanzar. `noImporta`: lo que lo demuestra; la regla
 * «vulnerabilidades» revisa que siga siendo verdad.
 */
const SVG = { hasta: '2027-03-26', noImporta: 'react-native-svg/css', porque: 'lo usa react-native-svg/css para leer CSS de un SVG ajeno; los dibujos de Rolar son propios.' };
export const PAQUETES = {
  'css-what': SVG,
  domutils: SVG,
  minimatch: { hasta: '2027-03-26', noImporta: '@expo/fingerprint', porque: 'lo usa @expo/fingerprint, que solo corre al compilar y con patrones nuestros.' },
};

/** Los únicos paquetes que pueden correr código al instalarse. */
export const CON_SCRIPT = ['esbuild', 'fsevents', 'workerd'];

/** Los permisos de Android que pide la app. Uno nuevo cambia lo que se le promete a la gente: política y ficha de Play. */
export const PERMISOS = ['android.permission.health.READ_SLEEP', 'android.permission.health.READ_RESTING_HEART_RATE'];
export const BLOQUEADOS = ['android.permission.SYSTEM_ALERT_WINDOW', 'android.permission.READ_EXTERNAL_STORAGE', 'android.permission.WRITE_EXTERNAL_STORAGE'];

/** A dónde puede salir un dato, y con qué palabra lo dice la política de privacidad. null: no lleva datos. */
export const DESTINOS = {
  'api.cloudflare.com': 'Cloudflare',
  'generativelanguage.googleapis.com': 'Google',
  'gerardobr01.github.io': null,
};

/** Correos que sí pueden estar en el repo: el de contacto del proyecto y los inventados de las pruebas. */
export const CORREOS = /^(palestra\.dev@gmail\.com|.*@(ejemplo|email|correo|b)\.com|noreply@anthropic\.com|git@github\.com)$/;

/** Fechas que ya se saben. Se avisa `antes` días antes. */
export const FECHAS = [
  { que: 'Node 22 se queda sin arreglos de seguridad: subir la versión de los flujos', fecha: '2027-04-30', antes: 90 },
  { que: 'toca otra revisión a mano de la oficina (docs/oficinas/seguridad.md)', fecha: '2027-03-26', antes: 0 },
  { que: 'la política de privacidad cumple un año: releerla contra lo que guarda la app', fecha: '2027-12-26', antes: 30 },
  { que: 'cambiar los tokens de Supabase y Expo guardados en GitHub', fecha: '2027-06-26', antes: 14 },
];
