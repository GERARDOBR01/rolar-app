// Leer lo que alguien escribe o dicta con prisa, sin IA: sin acentos, con faltas y como suena. «Rodiya», «rodilla» y
// «ombro», «hombro» son lo mismo. Lo usan los dolores (painwords.ts) y las señales de alarma (alarm.ts). Puro.

/** Minúsculas y sin acentos, para comparar. */
export const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

/** Una palabra como suena: b y v, s, c y z, ll y y, la h muda, qu y k. La «ch» queda como C, para no perderla. */
const byEar = (w: string) =>
  w
    .replace(/ch/g, 'C')
    .replace(/h/g, '')
    .replace(/ll/g, 'y')
    .replace(/qu?(?=[ei])/g, 'k')
    .replace(/c(?=[ei])/g, 's')
    .replace(/c/g, 'k')
    .replace(/z/g, 's')
    .replace(/v/g, 'b')
    .replace(/g(?=[ei])/g, 'j')
    .replace(/n(?=[bp])/g, 'm')
    .replace(/([a-z])\1/g, '$1');

/** Un texto entero como suena, con las abreviaturas del chat escritas completas. La puntuación se queda. */
export const sounds = (text: string) =>
  plain(text)
    .replace(/\b(xq|pq|porq|xk|pork)\b/g, 'porque')
    .replace(/\b[qk]\b/g, 'que')
    .replace(/\bx\b/g, 'por')
    .replace(/[a-z]+/g, byEar)
    .replace(/[^\S\n]+/g, ' ');

/** Una expresión escrita con buena ortografía que busca en un texto ya pasado por `sounds`. */
export const heard = (source: string, flags = '') => new RegExp(source.replace(/\\.|[a-z]+/g, (m) => (m.startsWith('\\') ? m : byEar(m))), flags);

/** Palabras que pueden ir entre un «no» y lo que niega: «no me duele», «no tengo dolor de». «No dormí y me duele» no niega el dolor. */
const BETWEEN = heard(`(?:me|se|te|le|nos|he|ha|han|tengo|traigo|siento|hay|tuve|estoy|esta|estan|anda|fue|es|son|que|ningun\\w*|nada|ni|mas|tanto|de|del|el|la|los|las|mi|mis|un|una|en|con|creo|mucho|dolor\\w*|ya|hoy)`).source;
const NEGATED = heard(`(?:\\b(?:no|ni|sin|nunca|tampoco|jamas)\\b)(?: ${BETWEEN}){0,5} ?$`);
/** Si lo que empieza en `at` va negado dentro de su frase. */
export const negatedAt = (clause: string, at: number) => NEGATED.test(clause.slice(0, at));
