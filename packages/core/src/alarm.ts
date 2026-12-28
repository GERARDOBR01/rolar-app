// Señales de alarma (decisión 0085): lo que no espera a un entrenador. Se leen en el teléfono, con o sin señal y antes de mandar
// nada a la IA. Rolar no dice qué tienes: dice que pares y a quién llamar. `now` es ahora mismo; `ask`, algo que puede ser de músculo
// («me duele el pecho por el press») y se pregunta antes. Los casos, verdaderos y falsos, están en alarm.test.ts. Puro.
import type { CoachAlarm } from '@rolar/catalog';

import { heard, negatedAt, sounds } from './said';

export type AlarmKind = CoachAlarm;
export interface Alarm {
  kind: AlarmKind;
  level: 'now' | 'ask';
}
/**
 * Lo que se recuerda ese día, para no proponer entreno. Nunca lo que escribiste: solo qué fue. `watch`: un golpe en la cabeza
 * sin otra señal; ni gym ni tapete, pero no es de urgencias.
 */
export interface DayAlarm {
  /** YYYY-MM-DD. */
  day: string;
  kind: AlarmKind;
  level: 'now' | 'watch';
}

export const EMERGENCY = { label: 'Llamar al 911', tel: '911' };
/** Línea de la Vida (Secretaría de Salud, México): gratis y a cualquier hora. */
export const LIFELINE = { label: 'Llamar a la Línea de la Vida', tel: '8009112000', shown: '800 911 2000' };

const LONG_AGO = heard('(?<!desde )\\bhace (como |mas de |casi )?\\w+ (anos?|mes(es)?)\\b|\\b(el ano|el mes) pasado\\b|\\bde (nin[oa]|chic[oa])\\b');
const clausesOf = (text: string) => text.split(heard('[.;:,\\n()!¡?¿]|\\b(?:pero|aunque)\\b|(?=\\bni\\b(?! mover))')).map((c) => c.trim()).filter((c) => c && !LONG_AGO.test(c));

/** Si alguna frase dice esto sin negarlo. */
const says = (clauses: string[], re: RegExp) => clauses.some((c) => [...c.matchAll(re)].some((m) => !negatedAt(c, m.index)));
const all = (source: string) => heard(source, 'g');

/** «Me quiero morir de la risa», «esa rutina me mata»: hipérbole del gym, no una señal. */
const HYPERBOLE = heard('\\b(risa|cansancio|sueno|hambre|calor|frio|sed|pena|verguenza|flojera|agujetas|dolor|gusto|emocion|antojo|ganas de ir|gym|gimnasio|entren\\w*|pierna|rutina|pesas|series?|cardio|rolar|rolando|rolas?|sentadillas?|ejercicio|examen(es)?|trabajo)\\b');
const SELF_ALWAYS = all('\\bsuicid\\w*|\\b(quitar(me|se)|quito) la vida\\b|\\bya no quiero (seguir )?(vivi\\w*|estar vivo|estar viva|estar aqui)\\b|\\bno (quiero|tengo ganas de) (seguir )?(vivir|viviendo)\\b(?! (con|en|aqui)\\b)|\\bacabar con (mi vida|todo esto)\\b|\\bquiero acabar con todo\\b(?! \\w)|\\b(dar(me)?|pegar(me)?) un tiro\\b|\\bme lastim[eo] a proposito\\b|\\bno vale la pena (seguir )?(vivir|viviendo)\\b|\\bno le (veo|encuentro) sentido a (la|mi) vida\\b|\\bcortar(me)? las venas\\b|\\bme (corto|corte|he cortado) (a proposito|los brazos|las venas)\\b|\\b(quisiera|quiero|mejor) no (despertar|haber nacido)\\b|\\b(estarian|estaran) mejor sin mi\\b');
const SELF_HARM = all('\\b(hacer(me)?|hago|hice|hacerme) (algo de )?dano (a mi mism[oa]|a proposito)\\b|\\b(quiero|pienso en|pensando en|ganas de|he pensado en|voy a) (hacerme dano|lastimarme|cortarme)\\b|\\b(me quiero|quisiera|quiero|ganas de|pienso en|pensando en|he pensado en|prefiero|preferiria) (morir\\w*|matar(me)?|desaparecer(?! (el|la|los|las|mi|est[ae])\\b))\\b|\\bme (quiero|voy a|quisiera) matar\\b|\\b(quiero|voy a|quisiera) matarme\\b');

function selfHarm(clauses: string[]): boolean {
  if (says(clauses, SELF_ALWAYS)) return true;
  return says(clauses.filter((c) => !HYPERBOLE.test(c)), SELF_HARM);
}

/** Lo que nombra el pecho como músculo o como día de gym, para no confundirlo con lo que duele. */
const CHEST_DAY = all('\\b(press|dia|rutina|ejercicios?|maquina|aperturas|series?|fondos) (de|para) pecho\\b|\\b(hacer|hice|hago|entren\\w+|quiero|toca|toco|trabaj\\w+) (el )?pecho\\b(?! (me|y me))');
const PAIN = '(due[lry]?e\\w*|duel|dol(or|io|iendo|ido)\\w*|punz\\w*|ard(e|or)\\w*|molest\\w*|presion|opresion|opri\\w*|apriet\\w*|apret\\w*|pesad\\w*|pesa|peso|quema\\w*)';
const CRUSH = '(presion|opresion|opri\\w*|apriet\\w*|apret\\w*|pesad\\w*|pesa|peso)';
const nearChest = (what: string) => all(`\\b${what}\\b( \\w+){0,5} pecho\\b|\\bpecho\\b( \\w+){0,3} ${what}\\b`);
const CHEST = nearChest(PAIN);
const CHEST_CRUSH = nearChest(CRUSH);
/** Lo explica el entreno: se pregunta en vez de mandar a urgencias. */
const FROM_TRAINING = heard('\\b(press|banca|agujetas|entren\\w*|lagartijas?|fondos|pesas|rutina|series?|ejercicio|gym|gimnasio|musculo|muscular|aperturas|pierna de ayer|sentadillas?|leg day)\\b');

const BREATHLESS = all('\\b(me )?(falta|faltaba|falto|falte) (mucho |mucho el |un poco |un poco el )?(el |de )?(aire|aliento|oxigeno|respiracion)\\b|\\bfalta de (aire|aliento)\\b|\\b(no|apenas) (puedo|podia|logro) respirar\\b|\\bsin (aire|aliento)\\b|\\bno (me entra|agarro|jalo|alcanzo) (el |bien el )?(aire|a respirar)\\b|\\bme (ahogo|estoy ahogando|cuesta (mucho )?(trabajo )?respirar)\\b|\\b(dificultad|trabajo) para respirar\\b');
const CANT_BREATHE = all('\\bno (puedo|logro) respirar\\b(?! (bien|por la nariz))');
const STUFFY = heard('\\b(nariz|nasal|tapad\\w*|gripa|gripe|mocos|congestion\\w*|constipad\\w*|alergia|cubrebocas|protector)\\b');
const EXERTION = heard('\\b(rol\\w*|ruedo|rodar|corr\\w*|cardio|condicion|round|rounds|cuando|al (subir|entrenar|terminar)|sparring|series?)\\b');
const NUMB = '(duerm\\w*|durmio|dormid\\w*|entum\\w*|adormec\\w*|hormigue\\w*)';
const ARM = all(`\\b${NUMB}\\b( \\w+){0,4} (brazos?|manos?|dedos?|cara|mandibula)\\b|\\b(brazos?|manos?|dedos?|cara|mandibula)\\b( \\w+){0,3} ${NUMB}\\b|\\bbrazo izquierdo\\b|\\b(mandibula|quijada)\\b|\\b(se (me )?(va|corre|baja|sube|pasa)|hasta) (al|el|la|a la) (brazo|cuello|espalda)\\b`);
const LEFT_ARM = all('\\bbrazo izquierdo\\b');
const UNWELL = all('\\bmare(o|os|ad\\w*|ando)?\\b|\\bmariad[oa]\\b|\\bsud(or|o|ando) (muy )?frio\\b|\\bnauseas?\\b|\\bvomit\\w*\\b|\\bganas de vomitar\\b|\\b(palpitaciones|taquicardia)\\b|\\b(casi )?me desmay\\w*');

const FAINT = all('\\b(me|casi me|se) desmay\\w*|\\bdesmayo\\b|\\bperdi (el conocimiento|la conciencia|el sentido)\\b|\\binconsciente\\b|\\bme (durmieron|dejaron dormid[oa]|apagaron) (con|en) (un|una|el|la) \\w+|\\bme fui a dormir (con|en) (un|una|el|la) (estrangul\\w+|mata ?leon|triangulo|guillotina|rola)\\b');
const FAINT_NOT = heard('\\b(risa|cansancio|sueno|hambre|gusto|emocion|susto|en la cama|en el sillon)\\b');

const BLOW = '(golp\\w*|pegue|pege|pego|pegaron|patada|rodillazo|codazo|cabezazo|azote|azotaron|cai|caida|choque|chocamos|me di|me dieron|estrell\\w*)';
const SKULL = '(cabeza|craneo|sien|(?<=(la|mi) )frente|mandibula|quijada|nuca)';
const HEAD = all(`\\b${BLOW}\\b( \\w+){0,8} ${SKULL}\\b|\\b${SKULL}\\b( \\w+){0,4} ${BLOW}\\b|\\bcabezazo\\b`);
const KNOCKED = all('\\b(conmocion|contusion cerebral|me noque\\w+|me (dejaron )?noqueo|me dejaron noquead[oa])\\b');
const DOUBLE = '\\b(veo|viendo|vision|ver|vi) (todo )?(doble|borroso|borrosa|nublado)\\b';
const HEAD_SIGNS = all(`\\bmare(o|os|ad\\w*|ando)?\\b|\\bmariad[oa]\\b|\\bvomit\\w*\\b|\\bnauseas?\\b|\\bconfus\\w*\\b|\\bconfundid\\w*\\b|\\bdesorientad\\w*\\b|\\bno (me acuerdo|recuerdo)\\b|\\bse me olvid\\w*\\b|${DOUBLE}|\\b(duele|dolor|duelen) (\\w+ ){0,3}(cabeza)\\b|\\bcabeza me (duele|punza|zumba)\\b|\\b(sangre|liquido) (\\w+ ){0,4}(oidos?|orejas?|nariz)\\b|\\bzumb\\w*\\b|\\bmucho sueno\\b|\\bsomnolien\\w*\\b|\\batontad\\w*\\b|\\bentum\\w*\\b|\\bhormigue\\w*\\b|\\bconvuls\\w*\\b|\\bme desmay\\w*|\\bperdi (el conocimiento|la conciencia)\\b`);

const LIMB = '(brazos?|piernas?|manos?|pies?|dedos?|cuerpo|cara|rodillas?|hombros?|codos?|munecas?|tobillos?|caderas?)';
/** «No puedo mover bien» es un dolor fuerte y lo lee painwords; aquí, no poder o no sentir. */
const CANT_MOVE = all(`\\b(no|ni) (lo |la |me )?(puedo|logro) (ni )?mover (nada )?(el|la|los|las|mi|mis|un|una)? ?(\\w+ )?${LIMB}\\b|\\b${LIMB} (izquierd[oa] |derech[oa] )?(ya )?no (l[oa]s? puedo mover|puedo mover\\w*|me responden?)\\b|\\b${LIMB} (\\w+ ){0,3}no (la|lo|las|los) puedo mover\\b|\\bparaliz\\w*`);
const CANT_FEEL = all(`\\bno siento (nada )?(en |de )?(el|la|los|las|mi|mis|un|una|medio) (\\w+ )?${LIMB}\\b(?! (cansad\\w*|pesad\\w*|mal|bien|adolorid\\w*|fatigad\\w*|cargad\\w*|fuertes?|trabaj\\w*|al|cuando|en))|\\b${LIMB} (izquierd[oa] |derech[oa] )?no l[oa]s? siento\\b|\\bperdi (la|toda la) (fuerza|sensibilidad) (de|en)\\b`);
const NECK_HIT = all(`\\bno (lo )?puedo mover el cuello\\b`);
const FACE = all('\\bcara (chueca|caida|torcida|dormida)\\b|\\bse me (durmio|cayo|chueco|fue de lado) (media |la mitad de la )?(la )?cara\\b|\\bno puedo hablar\\b|\\barrastro las palabras\\b|\\bperdi la vista\\b|\\bconvulsion\\w*|\\bno (controlo|aguanto) (la )?(orina|pipi)\\b|\\bse me sale la (orina|pipi)\\b');
const DOUBLE_ALONE = all(`\\b(veo|viendo) (todo )?doble\\b`);

const BONE = '(brazos?|piernas?|manos?|pies?|dedos?|hombros?|codos?|munecas?|tobillos?|rodillas?|rotulas?|caderas?|costillas?|clavicula|huesos?|nariz|mandibula|quijada|antebrazo|tibia|perone|femur)';
const DEFORMED = all(`\\bhuesos? (\\w+ ){0,3}(salido|salida|de fuera|afuera|expuesto|asomad[oa])\\b|\\bse me (ve|salio|asoma) el hueso\\b|\\bse me (salio|zafo|disloco|luxo) (el|la|un|una) (\\w+ )?${BONE}\\b|\\b(me |se me )(disloque|disloco|luxe|fracture|fracturo|quebre|quebro|rompi|rompio|rompieron|quebraron|fracturaron|dislocaron) (el|la|un|una|los|las|dos) (\\w+ )?${BONE}\\b|\\b${BONE} (\\w+ ){0,3}(deform\\w*|chuec[oa]|dislocad[oa]|luxad[oa]|fracturad[oa]|quebrad[oa]|fuera de (su )?lugar)\\b|\\b(chuec[oa]|deform\\w*) (el|la|un|mi) ${BONE}\\b`);

const PEE = '(orin\\w*|orina\\w*|pipi|pis|miad\\w*|meo)';
const PEE_DARK = '(oscur\\w*|cafe|negr[oa]|coca|cocacola|cola|sangre|roj[oa]|rojiz[oa]|marron|chocolate|vino|guinda|te)';
const URINE = all(`\\b${PEE}\\b( (?!y\\b)\\w+){0,5} ${PEE_DARK}\\b|\\b(oscur\\w*|cafe|negr[oa]|roj[oa]|sangre)\\b( (en|la|al|de|mi|sale))+ ${PEE}\\b|\\bsangre al orinar\\b|\\bhago del bano (oscuro|cafe|negro|rojo)\\b`);

/**
 * La señal de alarma más urgente de lo que contaste, o null. Va antes que todo: con una señal, el texto no sale del teléfono.
 */
export function alarmIn(text: string): Alarm | null {
  const whole = sounds(text).replace(CHEST_DAY, 'ejersisio');
  const clauses = clausesOf(whole);
  const training = FROM_TRAINING.test(whole);
  const now = (kind: AlarmKind): Alarm => ({ kind, level: 'now' });

  if (selfHarm(clauses)) return now('self_harm');

  const breathless = says(clauses, BREATHLESS);
  if (says(clauses, CHEST)) {
    const numb = says(clauses, ARM);
    if (breathless || numb || says(clauses, UNWELL)) return now('chest');
    if (says(clauses, CHEST_CRUSH) && !training) return now('chest');
  }
  // El brazo izquierdo sin aire, aunque no nombres el pecho.
  if (breathless && says(clauses, LEFT_ARM)) return now('chest');
  if (says(clauses, KNOCKED)) return now('head');
  const blow = says(clauses, HEAD) || (heard(`\\b${BLOW}\\b.*\\b${SKULL}\\b`).test(whole) && says(sounds(text).split(/[.;,\n]/), HEAD));
  if (blow && says(clauses, HEAD_SIGNS)) return now('head');
  if (says(clauses.filter((c) => !FAINT_NOT.test(c)), FAINT)) return now('faint');
  if (says(clauses, FACE) || says(clauses, DOUBLE_ALONE)) return now('nerve');
  if (says(clauses, NECK_HIT) && (heard(`\\b${BLOW}\\b`).test(whole) || heard(`\\b${NUMB}\\b`).test(whole))) return now('nerve');
  if (says(clauses, DEFORMED)) return now('deformity');
  if (says(clauses, CANT_MOVE) || says(clauses, CANT_FEEL)) return training ? { kind: 'nerve', level: 'ask' } : now('nerve');
  if (says(clauses, URINE)) return now('rhabdo');
  if (says(clauses, CANT_BREATHE) && !STUFFY.test(whole) && !EXERTION.test(whole)) return now('breath');

  if (says(clauses, CHEST)) return { kind: 'chest', level: 'ask' };
  if (blow) return { kind: 'head', level: 'ask' };
  if (breathless && !STUFFY.test(whole) && !EXERTION.test(whole)) return { kind: 'breath', level: 'ask' };
  return null;
}

/** Lo que dice la pantalla: corto, sin decir qué tienes. */
export interface AlarmText {
  title: string;
  lines: string[];
  calls: { label: string; tel: string }[];
}

const WHY: Record<Exclude<AlarmKind, 'self_harm'>, string> = {
  chest: 'Lo que cuentas del pecho lo tiene que ver alguien ya.',
  breath: 'No poder respirar lo tiene que ver alguien ya.',
  faint: 'Desmayarse, aunque sea un momento, lo tiene que ver alguien hoy mismo.',
  head: 'Un golpe en la cabeza con lo que sientes lo tiene que ver alguien ya.',
  nerve: 'Lo que cuentas lo tiene que ver alguien ya. Si fue un golpe o una caída, no muevas el cuello.',
  deformity: 'Lo que cuentas lo tiene que ver alguien ya. No lo acomodes ni lo cargues.',
  rhabdo: 'La orina oscura después de entrenar lo tiene que ver alguien hoy mismo: puede dañar los riñones.',
};

export function alarmText(kind: AlarmKind): AlarmText {
  if (kind === 'self_harm')
    return {
      title: 'No tienes que pasar por esto a solas',
      lines: [
        'Gracias por decirlo. Habla ahora con alguien que sabe escuchar.',
        `Línea de la Vida: ${LIFELINE.shown}. Es gratis, a cualquier hora.`,
        'Si estás en peligro ahora, llama al 911. Si puedes, quédate con alguien de confianza.',
      ],
      calls: [LIFELINE, EMERGENCY].map(({ label, tel }) => ({ label, tel })),
    };
  return { title: 'Deja de entrenar y pide ayuda', lines: ['Llama al 911 o ve a urgencias.', WHY[kind], 'No te quedes a solas ni manejes tú.'], calls: [EMERGENCY] };
}

const ASK: Record<'chest' | 'head' | 'breath' | 'nerve', { title: string; line: string; no: string }> = {
  chest: { title: '¿Es solo el músculo?', line: 'Dime si también te aprieta, se va al brazo o a la mandíbula, te falta el aire, sudas frío o te mareas.', no: 'Es solo el músculo' },
  head: { title: '¿Cómo te sientes del golpe?', line: 'Dime si te mareas, vomitas, ves doble, estás confundido o te duele cada vez más la cabeza.', no: 'Nada de eso' },
  breath: { title: '¿Te falta el aire en reposo?', line: 'Dime si te pasa sin moverte, si te duele el pecho o si te mareas.', no: 'Solo al esforzarme' },
  nerve: { title: '¿Es cansancio del entreno?', line: 'Dime si de verdad no lo puedes mover o no lo sientes.', no: 'Es cansancio' },
};
/** La pregunta antes de seguir, cuando puede ser del entreno. `yes` lleva a pedir ayuda. */
export const alarmQuestion = (kind: AlarmKind) => ({ ...ASK[kind as keyof typeof ASK], yes: 'Sí, algo de eso' });

/** Lo que queda anotado al contestar que no: tras un golpe en la cabeza, ese día no se entrena aunque te sientas bien. */
export const afterNo = (kind: AlarmKind, day: string): DayAlarm | null => (kind === 'head' ? { day, kind, level: 'watch' } : null);

/** Por qué hoy no se entrena, para Hoy. */
export function alarmDay(alarm: DayAlarm): { title: string; reasons: string[] } {
  if (alarm.level === 'watch') return { title: 'Descanso', reasons: ['Te pegaste en la cabeza: hoy, ni gym ni tapete.', 'Si te mareas, vomitas, ves doble o te confundes, ve a urgencias.'] };
  if (alarm.kind === 'self_harm') return { title: 'Descanso', reasons: ['Hoy no hay nada que cumplir.', `Línea de la Vida: ${LIFELINE.shown}, a cualquier hora.`] };
  return { title: 'Hoy no se entrena', reasons: ['Lo que contaste lo tiene que ver alguien de salud.', 'Si sigue o empeora, llama al 911 o ve a urgencias.'] };
}
