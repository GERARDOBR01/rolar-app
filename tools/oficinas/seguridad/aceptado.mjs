// Lo que la oficina de seguridad sabe y acepta, con su razón y hasta cuándo. Nada se acepta para siempre: al vencer, avisa y
// se vuelve a mirar. Agregar algo aquí es una decisión: va en un commit y se puede discutir.

/**
 * Paquetes con avisos de `npm audit` que la app lleva pero no puede alcanzar: { hasta, noImporta, porque }. `noImporta`: lo que
 * lo demuestra; la regla «vulnerabilidades» revisa que siga siendo verdad. Hoy no hay ninguno: antes de aceptar uno, intenta
 * subirlo con `overrides` en package.json.
 */
export const PAQUETES = {};

/** Lo mismo en la herramienta que publica a los teléfonos (tools/eas). */
export const PAQUETES_EAS = {
  tar: { hasta: '2027-04-01', porque: 'sus fallas son al abrir un .tar de otro; `eas update` no abre ninguno, y la versión corregida cambia de serie. Se quita al subir eas-cli.' },
};

/** Los únicos paquetes que pueden correr código al instalarse. */
export const CON_SCRIPT = {
  esbuild: { hasta: '2027-06-26', porque: 'al instalarse baja su programa ya compilado, de npm y con sello; arma las funciones de la nube.' },
  fsevents: { hasta: '2027-06-26', porque: 'solo se instala en una Mac, para ver qué archivos cambian; no corre en GitHub.' },
  workerd: { hasta: '2027-06-26', porque: 'revisa que su programa sirva en esta máquina; lo usa el laboratorio de voz, nunca la app.' },
};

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

/** Teléfonos públicos de ayuda que la app sí da: la Línea de la Vida (decisión 0085). */
export const TELEFONOS = /^\(?800\)? 911 2000$/;

/** Correos de otros que no se pueden quitar, uno por uno y por su huella (sha256): otro correo en el mismo archivo no pasa. */
export const CORREOS_AJENOS = {
  'apps/mobile/src/lib/licencias.json': { correos: ['a0d4602853a0c952', '4bafcb8c075f0e3a'], hasta: '2027-12-26', porque: 'son los avisos de autor de los paquetes, ya públicos; su licencia pide copiarlos tal cual.' },
};

/** Fechas que ya se saben. Se avisa `antes` días antes. */
export const FECHAS = [
  { que: 'Node 22 se queda sin arreglos de seguridad: subir la versión de los flujos', fecha: '2027-04-30', antes: 90 },
  { que: 'toca otra revisión a mano de la oficina (docs/oficinas/seguridad.md)', fecha: '2027-03-26', antes: 0 },
  { que: 'la política de privacidad cumple un año: releerla contra lo que guarda la app', fecha: '2027-12-26', antes: 30 },
  { que: 'cambiar los tokens de Supabase y Expo guardados en GitHub', fecha: '2027-06-26', antes: 14 },
];

/**
 * Las listas de las oficinas que no son un riesgo aceptado, y por qué. Todo lo demás de un aceptado.mjs lleva su razón y su fecha: lo
 * pide la regla «aceptados».
 */
export const NO_SON_RIESGO = {
  'seguridad/PERMISOS': 'es lo que la app pide y la política explica',
  'seguridad/BLOQUEADOS': 'son permisos prohibidos',
  'seguridad/DESTINOS': 'es lo que la política tiene que nombrar',
  'seguridad/CORREOS': 'es cómo se ven los correos que no son de una persona',
  'seguridad/TELEFONOS': 'es la línea de ayuda que enseña la app, de todos',
  'seguridad/NO_SON_RIESGO': 'es esta lista',
};
