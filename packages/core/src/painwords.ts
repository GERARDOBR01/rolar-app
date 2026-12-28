// Qué te duele, leído de lo que escribes o dictas, sin IA (decisión 0085). «Me duele fuerte la rodilla y el hombro» son dos;
// «no me duele la rodilla» no es ninguno; «la traigo hinchada» también cuenta. Ante la duda se anota: antes de guardar, la app te enseña
// lo que entendió. Los casos están en painwords.test.ts: si algo se lee mal, se agrega ahí primero. Puro.
import type { Joint } from '@rolar/catalog';

import { heard, sounds } from './said';

/** Cada zona como la dice la gente. El catálogo solo guarda articulaciones: el pie va con el tobillo, y la ingle con la cadera. */
const ZONES: [Joint, RegExp][] = (
  [
    ['neck', '\\b(cuello|nuca|cervical(es)?|pescuezo)\\b'],
    ['shoulder', '\\b(hombros?|hombr[oe]|manguito|clavicula|omoplato)\\b'],
    ['elbow', '\\b(codos?|epicondilitis)\\b'],
    ['wrist', '\\b(munecas?|muniecas?)\\b'],
    ['hand', '\\b(manos?|dedos?(?! (gordo )?(del|de los) pies?)|nudillos?|pulgar(es)?)\\b'],
    // «La espalda» sola también: es la única parte de la espalda que se puede apartar. La alta no carga lo mismo.
    ['lower_back', '((?<!\\balta de la )\\bespalda\\b(?! (alta|media))|\\b(lumbar(es)?|lumbalgia|cintura|ciatica|coxis)\\b)'],
    ['hip', '\\b(caderas?|ingles?|pelvis)\\b'],
    ['knee', '\\b(rodillas?|rodilas?|meniscos?|rotulas?)\\b'],
    ['ankle', '(\\b(tobillos?|tobilos?|talon(es)?|empeine|aquiles)\\b|(?<!\\b(de|a) )\\bpies?\\b)'],
  ] as [Joint, string][]
).map(([joint, source]) => [joint, heard(source)]);

const HURT = 'due[lry]?e[ns]?|duel|duela[ns]?|dule[ns]?|dolor\\w*|doler\\w*|doliend\\w*|dolid\\w*|adolorid\\w*|lastim\\w*|lesion\\w*|torci\\w*|torcedura|me doble|esguin\\w*|golpe|golpead\\w*|golpee|pegue|pego|pegaron|inflam\\w*|hinch\\w*|\\w*itis|ciatica|lumbalgia|arden?|ardor|fregad\\w*|jod[ie]\\w*|chingad\\w*|chingue|madread\\w*|amolad\\w*|zafad\\w*|me jal(e|o|aron)|mal de|mal[ao] (la|el|de)|ando mal|no esta bien';
const BOTHER = 'molest\\w*|resentid\\w*|sentid[oa]s?|cargad\\w*|rar[oa]s?|entum\\w*|adormec\\w*|duermen?|dormid\\w*|hormigue\\w*|ties[oa]s?|trabad\\w*|engarrotad\\w*|incomod\\w*|truenan?|tronando|(da|dando|dado) (lata|guerra)|apretad\\w*';
/** Algo se rompió, se salió o no se puede mover: dolor fuerte, aunque no digas cuánto. */
const BROKEN = 'desgar\\w*|romp[ie]\\w*|rot[oa]s?|fractur\\w*|quebr\\w*|disloc\\w*|lux\\w*|se me (salio|zafo)|trono|troz\\w*|punzad\\w*|no (la |lo |me |las |los )?puedo (ni )?(bien )?(mover|doblar|estirar|apoyar|pisar|cargar|levantar|flexionar|cerrar|abrir|girar|voltear)\\w*';
/** «No se me quita», «no aguanto», «me sigue»: lleva un «no», pero duele. */
const STILL = 'no se me (quita|va|pasa|ha quitado|quiere quitar)|no (deja|ha dejado|para) de (doler|molestar)\\w*|no (aguanto|soporto|puedo con)|sigue[ns]?|sigo con|todavia|empezo a|volvio a';

const VERB = heard(`\\b(${HURT}|${BOTHER}|${BROKEN})\\b`);
const VERBS = heard(`\\b(?:(?:ya )?(?:no|casi no) )?(?:(?:se )?me )?(?:${HURT}|${BOTHER}|${BROKEN})\\b`, 'g');
const [hurt, bother, broken, still] = [HURT, BOTHER, BROKEN, STILL].map((s) => heard(`\\b(${s})\\b`)) as [RegExp, RegExp, RegExp, RegExp];

const LINK = '(me |se |te |le |ha |han |esta |estan |tengo |traigo |siento |hay |ningun\\w* |nada |de |mas |el |la |los |las |mi |mis |tanto |ya |con |es |fue |\\w+ (y |ni )?(el |la )?)';
const gone = heard(
  `\\bya no ${LINK}{0,3}(${HURT}|${BOTHER})|\\b(ya|hoy) (la |lo |las |los |me |se )?(esta|estan|siento|quedo|quedaron|ando) (la |el |mi )?(\\w+ )?(muy )?(bien|cura\\w*|sana\\w*|como nuev[oa]|recuperad\\w*|al cien)\\b|\\bse me (quito|paso|fue)\\b|\\bya (estoy|ando|voy) (muy )?bien de|\\bya (sano|se curo|se compuso|se me quito|se me paso|quedo)\\b|\\bdej(o|aron) de (doler|molestar)`,
);
const NO = `\\b(no|ni|sin|nunca|tampoco|jamas)`;
const not = heard(`${NO} (me |se |te |le |ha |han |tengo |traigo |siento |hay |ningun\\w* |nada |de |mas |el |la |los |las |mi |mis |ya |estoy |esta |estan |fue |es )*((cuello|hombros?|codos?|munecas?|manos?|dedos?|espalda|baja|caderas?|rodillas?|tobillos?) )?(me |esta |estan )?(${HURT}|${BOTHER}|${BROKEN})\\b`);
/** Miedo a lastimarse no es estar lastimado. */
const afraid = heard('\\b(miedo|evitar|prevenir|cuidar\\w*|para no|sin|no quiero|no vaya a|no me vaya a)\\b.*\\b(lastim|lesion|dol[eo]r|torcer|desgarr|romp)');
const past = heard('\\b(doli[ao]n?|dolieron|molestab\\w*|estaban?|tenia|traia|tuve|(hace|hace como|hace mas de) \\w+ (anos?)|el ano pasado|de nin[oa])\\b');
const now = heard(`\\b(due[lry]?en?|duel|molestan?|tengo|traigo|esta doliendo|${STILL})\\b`);

const HIGH = 'fuerte\\w*|fuertisim\\w*|much[oa]s?|muchisim\\w*|bastante|demasiad\\w*|horrible|insoportable|terrible|un chingo|un buen|un monton|canon|cabron|fe[oa]|feisimo|un huevo|agud\\w*|me mata|matando|llorar|mur?iendo|no (aguanto|soporto)';
const LOW = 'un poco|poco|poquit\\w*|tantit\\w*|leve\\w*|liger\\w*|apenas|algo de|dolorcit\\w*|molestit\\w*|nada grave|no (tanto|mucho|tan fuerte)';
const [high, low] = [HIGH, LOW].map((s) => heard(`\\b(${s})\\b`)) as [RegExp, RegExp];
/** «No me duele tanto», «ya casi no», «va mejor»: queda una molestia. */
const less = heard('\\bcasi (ya )?no\\b|\\bno (me |se )?(due[lry]?en?|molestan?) (la \\w+ |el \\w+ )?(tanto|mucho|tan|como antes)|\\bmenos (dolor|molestia)|\\b(duele[ns]?|molestan?) menos|\\b(va|esta|van|estan|voy|sigue|siento|anda) (\\w+ ){0,2}(mejor|mejorando)|\\bya (me )?(bajo|mejoro)');

/** Lo que puede acompañar a una zona sin decir nada más: «y también el hombro izquierdo». */
const FILLER = heard(
  `\\b(el|la|los|las|lo|mi|mis|un|una|de|del|en|al|a|me|se|es|que|si|no|ni|ya|tambien|tampoco|solo|nomas|nada|mas|izquierd[oa]s?|derech[oa]s?|amb[oa]s|otr[oa]s?|lado|parte|baja|est[aeo]s?|hoy|ahorita|ahora|bien|muy|tan|tanto|como|excepto|menos|salvo|ademas|medio|igual|con|casi|desde|ayer|antier|hace|dias?|semanas?|dos|tres|gordo|dedos?|pies?|cosa|${HIGH}|${LOW})\\b`,
  'g',
);

type Level = 0 | 1 | 2 | 3 | null;

/** Cuánto duele lo que dice esta frase: 0 a 3, o null si no dice que duela. */
function levelOf(c: string): Level {
  if (afraid.test(c)) return null;
  if (less.test(c)) return 1;
  const goes = still.test(c);
  if (!goes && gone.test(c)) return 0;
  if (!goes && !broken.test(c.replace(not, '')) && not.test(c)) return null;
  if (past.test(c) && !now.test(c)) return null;
  const ten = /\b(\d{1,2}) ?(?:de|\/|sobre) ?(?:10|dies)\b/.exec(c);
  if (ten && VERB.test(c)) return Number(ten[1]) >= 7 ? 3 : Number(ten[1]) >= 4 ? 2 : 1;
  if (broken.test(c)) return 3;
  if (hurt.test(c)) return low.test(c) && !/\bfuerte/.test(c) ? 1 : high.test(c) ? 3 : 2;
  return bother.test(c) ? (high.test(c) && !low.test(c) ? 2 : 1) : goes && /\bno (aguanto|soporto|puedo kon)/.test(c) ? 3 : null;
}

/** Las zonas de una frase, en el orden en que se dicen. */
const zonesIn = (c: string): Joint[] =>
  ZONES.flatMap(([joint, re]) => {
    const m = re.exec(c);
    return m ? [{ joint, at: m.index }] : [];
  })
    .sort((a, b) => a.at - b.at)
    .map((z) => z.joint);

/** Si, quitando zonas, dolores y relleno, no queda nada: la frase solo completa a la de al lado. */
function onlyZones(c: string): boolean {
  let rest = c;
  for (const [, re] of ZONES) rest = rest.replace(new RegExp(re.source, 'g'), ' ');
  return !rest.replace(VERBS, ' ').replace(new RegExp(still.source, 'g'), ' ').replace(FILLER, ' ').replace(/[\d/]/g, '').trim();
}

const BREAK = heard('[.;:,\\n()!¡?¿]|\\b(?:pero|aunque|porque|sino|y|e)\\b|(?=\\bni\\b)|(?=\\b(?:quiero|voy a|manana)\\b)');

/**
 * Los dolores que dice un texto. 0: ya no duele; 1: molestia; 2: duele; 3: fuerte. Uno por zona: vale lo último que dijiste de ella.
 */
export function readPains(text: string): { joint: Joint; level: 0 | 1 | 2 | 3 }[] {
  const out = new Map<Joint, 0 | 1 | 2 | 3>();
  const all = sounds(text);
  if (heard('\\bya no (me |tengo |siento )(duele|dolor|molesta) (de )?nada\\b').test(all)) return ZONES.map(([joint]) => ({ joint, level: 0 }));

  // Dictado, sin comas: si una frase ya dijo zona y dolor y empieza otro dolor, ahí se parte.
  const clauses = all.split(BREAK).flatMap((c) => {
    const parts: { c: string; glued?: true }[] = [];
    let from = 0;
    for (const m of c.matchAll(VERBS)) {
      const before = c.slice(from, m.index);
      if (m.index > from && zonesIn(before).length && VERB.test(before)) {
        parts.push({ c: before.trim(), ...(from ? { glued: true as const } : {}) });
        from = m.index;
      }
    }
    return [...parts, { c: c.slice(from).trim(), ...(from ? { glued: true as const } : {}) }];
  });

  const set = (zones: Joint[], level: 0 | 1 | 2 | 3 | null) => {
    for (const z of zones) if (level === null) out.delete(z);
      else out.set(z, level);
  };
  /** Zonas dichas antes de su dolor: «la rodilla y el hombro me duelen». */
  let waiting: Joint[] = [];
  let last = null as { zones: Joint[]; level: Level } | null;
  for (const { c, glued } of clauses) {
    if (!c) continue;
    const zones = zonesIn(c);
    const says = VERB.test(c) || gone.test(c) || less.test(c) || still.test(c) || past.test(c);
    const bare = onlyZones(c);
    if (zones.length && says) {
      const level = levelOf(c);
      // «Ni la rodilla ni el hombro me duelen»: lo que esperaba va con el mismo «no».
      set([...waiting, ...zones], level);
      last = { zones: [...waiting, ...zones], level };
      waiting = [];
    } else if (zones.length && bare) {
      if (!last) {
        waiting.push(...zones);
        continue;
      }
      const yes = heard('\\b(si|solo|nomas|excepto|menos|salvo)\\b').test(c);
      const level: Level = heard('\\bya no\\b').test(c) || (last.level === 0 && /^ni\b/.test(c))
        ? 0
        : heard('\\b(no|ni|tampoco|bien)\\b').test(c)
          ? null
          : low.test(c)
            ? 1
            : high.test(c)
              ? 3
              : yes && !last.level
                ? 2
                : last.level;
      set(zones, level);
      last = { zones: [...last.zones, ...zones], level };
    } else if (!zones.length && bare) {
      const about: Joint[] = waiting.length ? waiting : last ? (glued ? last.zones.slice(-1) : last.zones) : [];
      const level = says ? levelOf(c) : heard('\\bya no\\b').test(c) ? 0 : low.test(c) ? 1 : high.test(c) ? 3 : undefined;
      if (level === undefined) continue;
      set(about, level);
      last = { zones: about, level };
      waiting = [];
    } else if (zones.length) {
      // «Quiero hacer hombro»: habla de otra cosa.
      last = null;
      waiting = [];
    } else if (VERB.test(c)) {
      // «Me duele el glúteo y la cadera»: el glúteo no es una articulación, pero el dolor sigue en la que viene.
      last = { zones: [], level: levelOf(c) };
      waiting = [];
    }
  }
  return [...out].map(([joint, level]) => ({ joint, level }));
}
