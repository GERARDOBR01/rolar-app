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
  /** Ese día también te pegaste en la cabeza: si quitas la señal, eso se queda. */
  watch?: true;
}

export const EMERGENCY = { label: 'Llamar al 911', tel: '911' };
/** Línea de la Vida (Secretaría de Salud, México): gratis y a cualquier hora. */
export const LIFELINE = { label: 'Llamar a la Línea de la Vida', tel: '8009212000', shown: '800 911 2000' };

// Dos reglas para que un filtro no calle algo grave (decisión 0085):
// - Lo de hacerse daño nunca se calla por una palabra suelta (trabajo, dolor) ni por la fecha. Solo pasa la broma pegada a la frase
//   («me quiero morir de la risa»); si hay duda, se pregunta.
// - Lo que explica otra cosa (gripa, el entreno, hace años) se mira en la misma frase, no en todo lo que escribiste.

const LONG_AGO = heard('(?<!desde )\\bhace (como |mas de |casi |unos |varios |muchos )?(\\w+ )?(anos?|mes(es)?)\\b(?! que)|(?<!desde )\\b(el ano|el mes) pasado\\b|\\bde (nin[oa]|chic[oa]|nacimiento)\\b');
/** «A mi compañero se le salió el hombro»: no eres tú. Se quita solo eso, y se lee lo demás. */
const OTHER = heard('\\b(companer[oa]s?|amig[oa]s?|papa|mama|espos[oa]|novi[oa]|herman[oa]|hij[oa]|profe\\w*|senora?|wey|guey|tipo|chav[oa]|vecin[oa]|tio|tia|abuel[oa]) (casi )?(se|le|tuvo|tiene|trae|sufrio)( le)? (\\w+)', 'g');
const cut = (text: string) => text.split(heard('[.;:,\\n()!¡?¿]|\\b(?:pero|aunque)\\b|(?=\\bni\\b(?! mover))')).map((c) => c.trim()).filter(Boolean);

/** Si alguna frase dice esto sin negarlo. */
const says = (clauses: string[], re: RegExp) => clauses.some((c) => [...c.matchAll(re)].some((m) => !negatedAt(c, m.index)));
const all = (source: string) => heard(source, 'g');

// ── Hacerse daño ──────────────────────────────────────────────────────────────────────────────────────────────────

/** La broma, pegada a la frase: «me quiero morir de la risa», «me voy a matar en el gym». Sola no quita lo demás que digas. */
const JOKE = '(?! (de|del|con|en|por|x)( (la|el|las|los|un|una|tant[oa]s?|est[aeo]s?|pur[oa]|mi|toda|todo))* (risa|hambre|sueno|cansancio|calor|frio|sed|pena|verguenza|flojera|antojo|agujetas|cruda|gusto|emocion|ganas|curiosidad|coraje|gym|gimnasio|pierna|pecho|espalda|brazo|rutina|entreno|entrenamiento|rol|rola|rolas|sentadillas?|burpees?|series?|cardio|ejercicios?|wod|clase|tapete|torneo)\\b)';
const END = '(?= *$)';
const DIE = '(morir(me)?|matarme|suicidarme|colgarme|ahorcarme)';
const WANT = '(quiero|quisiera|queria|quise|voy a|iba a|ganas de|pienso|pienso en|pensando en|pensado en|pense en|pensaba en|intente|intentado|prefiero|preferiria|antoja|mejor|planeo|planeando)';
const HARM_NOW = all(
  [
    `\\b${WANT} (volver a )?${DIE}\\b${JOKE}`,
    `\\bme (quiero|quisiera|queria|quise|voy a|iba a|intente) (volver a )?(morir|matar|suicidar|colgar|ahorcar)\\b${JOKE}(?! de la (barra|jaula))`,
    '\\bme suicid\\w*|\\bsuicidarme\\b|\\b(pensamientos?|ideas?|pensando en el|pienso en el) suicid\\w*',
    '\\b(quitar(me|se)?|quito|quite|quitado) la vida\\b|\\b(dar(me)?|pegar(me)?) un tiro\\b|\\bcortar(me)? las venas\\b',
    '\\b(quisiera|quiero|ojala|prefiero|preferiria|mejor) (ya )?(estar|estuviera) muert[oa]\\b|\\bya no (quiero|quisiera) existir\\b|\\b(quisiera|quiero|ojala) (ya )?no (existir|existiera|haber nacido|despertar|despertara|despertarme)\\b|\\bno (quiero|quisiera) (despertar|existir)\\b|\\b(y|para) (ya )?no despertar\\b',
    // «No quiero vivir con mis papás» y «en el gym» hablan de dónde; «con este dolor», no.
    '\\bno (quiero|quisiera|tengo ganas de) (seguir )?(vivir|viviendo|estar viv[oa])\\b(?! (aqui|alla|en|con (mi|mis|ell[oa]s?|el|ella|la|los|una?) (\\w+ )?(papas?|mamas?|padres|suegr[oa]s?|familia|espos[oa]|novi[oa]|ex|roomies?|herman[oa]s?|tios?|gente|mujer|marido)|con ell[oa]s?)\\b)',
    `\\bya no quiero estar aqui\\b${END}|\\b(para que|no vale la pena) (seguir )?(vivir|viviendo)\\b|\\b(cansad[oa]|harto|harta|canse) de (vivir|la vida|estar viv[oa])\\b|\\bno le (veo|encuentro|hallo) sentido a (la|mi) vida\\b|\\bmi vida no (vale|tiene)\\b`,
    `\\bacabar con mi vida\\b|\\b(quiero|voy a) acabar con todo( esto)?\\b${END}|\\b(estarian|estaran) mejor sin mi\\b`,
    `\\b(quiero|quisiera) desaparecer\\b(${END}| del mundo| para siempre)`,
    '\\bme (quiero|voy a|quisiera) (aventar|tirar|lanzar) (a|al|de|del|desde) (la |las |los |un |una )?(puente|metro|vias|azotea|edificio|carro|coche|camion|barranco|balcon|ventana|tren)\\b',
    '\\bme (tome|trague|quiero tomar|voy a tomar) (\\w+ )?(\\w+ )?(de )?(pastillas|medicinas|veneno|cloro)\\b(?= *$| (de golpe|juntas))',
    '\\b(hacerme|me (hago|hice|quiero hacer|voy a hacer)) (algo de |mucho )?dano\\b(?! (en|al|entren\\w*|con|rol\\w*|la|el))|\\b(lastim[oe]|lastimarme|cort[eo]|cortarme|quem[eo]) (a proposito|los brazos|las venas|las munecas)\\b',
    '\\b(quiero|pienso en|pensando en|ganas de|he pensado en|voy a) (lastimarme|cortarme)\\b(?! (el|la|las|los|un)\\b)',
  ].join('|'),
);
/** Puede ser un decir: se pregunta. */
const HARM_ASK = all(
  [
    `\\b(quiero|quisiera|prefiero|mejor) (me )?(muero|morir\\w*)\\b${JOKE}|\\bme muero\\b${END}`,
    `\\b(ya )?no quiero seguir\\b${END}|\\bsentido a nada\\b|\\bnada (tiene|vale) (sentido|la pena)\\b|\\bodio mi vida\\b|\\bque (se )?acabe todo\\b|\\bno valgo nada\\b`,
    `\\bme (estoy cortando|corte otra vez|volvi a cortar)\\b|\\bsuicid\\w*|\\bya no (aguanto|puedo) (mas )?(la|esta|con (la|mi|esta)) vida\\b|\\bpastillas (para|de) dormir de mas\\b`,
  ].join('|'),
);
/** Lo que pasó en una película o le pasó a alguien más. */
const FICTION = heard('\\b(pelicula|serie de|novela|libro|noticias?|documental|cancion|podcast|capitulo)\\b|\\bse suicid\\w*');

function selfHarm(clauses: string[]): Alarm | null {
  const mine = clauses.filter((c) => !FICTION.test(c));
  // «Me quise matar el año pasado» puede ser de antes; «me quiero morir desde el año pasado» es de hoy.
  if (says(mine.filter((c) => !(LONG_AGO.test(c) && heard('\\b(quise|queria|intente|iba a)\\b').test(c))), HARM_NOW)) return { kind: 'self_harm', level: 'now' };
  if (says(mine, HARM_NOW) || says(mine, HARM_ASK)) return { kind: 'self_harm', level: 'ask' };
  return null;
}

// ── Pecho y aire ──────────────────────────────────────────────────────────────────────────────────────────────────

/** Lo que nombra el pecho como músculo, como día de gym o como lo que cargas, para no confundirlo con lo que duele. */
const CHEST_DAY = all(
  '\\b(press|dia|rutina|ejercicios?|maquina|aperturas|series?|fondos) (de|para) pecho\\b|\\b(hacer|hice|hago|entren\\w+|quiero|toca|toco|trabaj\\w+) (el )?pecho\\b(?! (me|y me))',
);
const PAIN = '(due[lry]?e\\w*|duel|dol(or|io|iendo|ido)\\w*|punz\\w*|ard(e|or)\\w*|molest\\w*|presion|opresion|opri\\w*|me apriet\\w*|apret\\w*|apachurr\\w*|me pesa|(siento|sentia|traigo|tengo|como) (un |mucho )?peso|quema\\w*|elefante|truena|trono)';
const CRUSH = '(presion|opresion|opri\\w*|me apriet\\w*|apret\\w*|apachurr\\w*|elefante|(siento|sentia|traigo|tengo|como) (un |mucho )?peso)';
const nearChest = (what: string) => all(`\\b${what}\\b( \\w+){0,5} pecho\\b|\\bpecho\\b( \\w+){0,3} ${what}\\b`);
const CHEST = nearChest(PAIN);
const CHEST_CRUSH = nearChest(CRUSH);
const HEART = all('\\b(duele|dolor|punza|punzada|late|acelera|brinca) (\\w+ ){0,3}corazon\\b|\\bcorazon (\\w+ ){0,3}(duele|late|punza|acelera|brinca)\\b');
/** «Me está dando un infarto». Lo del precio y el susto es broma. */
const ATTACK = all('\\bme (esta |va a |esta por )?(dando|dar|dio|da) (un |algo como un )?(infarto|preinfarto|paro|ataque (al|del) corazon)\\b(?! (de|del|por|ver|con|cuando|al) )');
const SEVERE = all('\\b(muy|bien|super) (fuerte|fuertisimo|gacho|feo|mal)\\b|\\b(horrible|insoportable)\\b|\\bsiento que me (muero|voy a morir)\\b');
/** Lo explica el entreno: se pregunta en vez de mandar a urgencias. */
const FROM_TRAINING = heard('\\b(press|banca|agujetas|entren\\w*|lagartijas?|fondos|pesas|rutina|series?|ejercicio|gym|gimnasio|musculo|muscular|aperturas|pierna de ayer|sentadillas?|leg day|rol(ar|ando|e|o|a|as)|tapete|cardio)\\b');

const AIR = '(aire|aliento|oxigeno|respiracion)';
const BREATHLESS = all(`\\b(me )?(falta|faltaba|falto|falte) (mucho |mucho el |un poco |un poco el )?(el |de )?${AIR}\\b|\\bfalta de (aire|aliento)\\b|\\b(no|apenas|sin) (puedo|podia|logro|poder) (\\w+ )?(respirar|jalar aire|agarrar aire)\\b|\\bsin (aire|aliento)\\b|\\bno (me entra|agarro|jalo|alcanzo) (el |bien el |bien )?(aire|a respirar)\\b|\\bme (ahogo|estoy ahogando|sofoco|estoy sofocando|cuesta (mucho )?(trabajo )?respirar)\\b|\\b(dificultad|trabajo) para respirar\\b`);
/** No hay con qué confundirlo. */
const CHOKING = all('\\b(me|que me) (estoy |esta )?(asfixi\\w*)\\b|\\bataque de asma\\b|\\b(cerro|cerrando|cierra|hincho|hinchando|hinchad[oa]) (\\w+ ){0,2}(garganta|lengua)\\b|\\b(garganta|lengua) (\\w+ ){0,3}(cerro|cerrando|cierra|hincho|hinchando|hinchad[oa])\\b');
const CANT_BREATHE = all('\\bno (puedo|logro) (ni )?(respirar|jalar aire|agarrar aire)\\b(?! bien\\b)|\\bno (me entra|jalo|agarro) (el |nada de )?aire\\b|\\bsin poder respirar\\b|\\bme estoy ahogando\\b');
/** Sin moverte: el esfuerzo ya no lo explica. */
const AT_REST = heard('\\b(acostad[oa]|sentad[oa]|parad[oa]|en reposo|sin hacer nada|dormid[oa]|en la noche)\\b');
const NOSE = heard('\\b(nariz|nasal|mocos|cubrebocas|protector|bucal)\\b');
const COLD = heard('\\b(nariz|nasal|gripa|gripe|mocos|congestion\\w*|constipad\\w*|cubrebocas|protector|bucal)\\b');
const EXERTION = heard('\\b(rol(ar|ando|e|o|a|as)|ruedo|rodar|corr(er|iendo|o|i)|cardio|condicion|rounds?|burpees?|escaleras|altura|guardia|aplast\\w*|encima|cuando (me|hago|subo|corro|entreno|nado|salto)|al (subir|entrenar|terminar|correr|final)|sparring|series?|bici|caminadora)\\b');
const NUMB = '(duerm\\w*|durmio|durmieron|dormid\\w*|entum\\w*|adormec\\w*|hormigue\\w*|toques)';
const ARM = all(`\\b${NUMB}\\b( \\w+){0,4} (brazos?|manos?|dedos?|cara|mandibula)\\b|\\b(brazos?|manos?|dedos?|cara|mandibula)\\b( \\w+){0,3} ${NUMB}\\b|\\bbrazo izquierdo\\b|\\b(mandibula|quijada)\\b|\\b(se (me )?(va|corre|baja|sube|pasa)|hasta) (al|el|la|a la) (brazo|cuello|espalda)\\b|\\bpecho al brazo\\b`);
const LEFT_ARM = all('\\bbrazo izquierdo\\b');
const COLD_SWEAT = '\\bsud(or|o|ando|e) (muy )?frio\\b';
const UNWELL = all(`\\bmare(o|os|e|ad\\w*|ando)?\\b|\\bmariad[oa]\\b|${COLD_SWEAT}|\\bsudando\\b|\\bnauseas?\\b|\\bvomit\\w*\\b|\\b(palpitaciones|taquicardia)\\b|\\b(casi )?me desmay\\w*|\\bme siento (muy |bien )?mal\\b`);

// ── Desmayo y cabeza ──────────────────────────────────────────────────────────────────────────────────────────────

const CHOKE = '(estrangul\\w+|mata ?leon|triangulo|guillotina|ahorc\\w*|llave|katagatame|anaconda|darce|rola|rol|sparring|lucha)';
const FAINT_JOKE = '(?! (de|del|en|por) ((la|el|un|puro|pura|mi) )?(risa|sueno|susto|emocion|gusto|cama|sillon|sofa|cansancio en la cama))';
const FAINT = all(
  [
    `\\b(me|casi me) (volvi a )?(desmay\\w*|desvane[cs]\\w*)\\b${FAINT_JOKE}`,
    '\\b(un|tuve|dio un) desmayo\\b|\\bperdi (el conocimiento|la conciencia|el sentido)\\b|\\bno supe (nada )?de mi\\b',
    `\\b(quede|estuve|estaba|dejo|dejaron) inconsciente\\b${FAINT_JOKE}`,
    `\\bme (durmieron|dejaron dormid[oa]|apagaron)\\b(?= *$| (con|en|de|rol\\w*|dos|tres|otra|hoy|ayer|un|y))`,
    `\\bme (dormi|apague|fui|fui a dormir|quede dormid[oa]|desperte) (con|en) (un|una|el|la) (\\w+ )?${CHOKE}\\b`,
    '\\b(no|sin) (tapee|taparme|tapear)\\b( \\w+){0,3} (dormi|apague|fui|durmieron)\\b|\\bme (ahorcaron|estrangularon)\\b( \\w+){0,3} (apague|dormi|desperte)\\b|\\bdesperte en el (piso|tapete)\\b',
    '\\bse me fue (la luz|la onda|el avion) y (me )?cai\\b|\\bse me fue la luz\\b(?! en)|\\b(me prive|quede privad[oa])\\b|\\b(todo )?negro y (me )?(cai|fui)\\b',
  ].join('|'),
);

const BLOW = '(golp\\w*|pegue|pege|pego|pegaron|patada|rodillazo|codazo|cabezazo|frentazo|madrazo|putazo|trancazo|chingadazo|guamazo|azote|azotaron|cai|caida|cayo|choque|chocamos|me di|me dieron|estrell\\w*)';
const SKULL = '(cabezas?|craneo|sien|(?<=(la|mi) )frente|mandibula|quijada|nuca)';
const HEAD = all(`\\b${BLOW}\\b( \\w+){0,8} ${SKULL}\\b|\\b${SKULL}\\b( \\w+){0,4} ${BLOW}\\b|\\b(cabezazo|frentazo|cocolazo)\\b`);
/** «Me noqueó el sueño» no es un golpe. */
const KNOCKED = all('\\b(conmocion|contusion cerebral|knockout|nocaut|me noquearon(?! las agujetas)|(me (dejaron )?noqueo|me dejaron noquead[oa]|quede noquead[oa])(?! (el|la|de|del) (sueno|siesta|comida|calor|cansancio|cena|cama|gripa)))\\b');
const MEMORY = all('\\bno (me acuerdo|recuerdo)\\b|\\bse me olvid\\w*\\b|\\bperdi (\\w+ ){0,3}memoria\\b');
const DOUBLE = '\\b(veo|viendo|vision|ver|vi) (todo )?(doble|borroso|borrosa|nublado|estrellitas)\\b';
const HEAD_SIGNS = all(`\\bmare(o|os|e|ad\\w*|ando)?\\b|\\bmariad[oa]\\b|\\bvomit\\w*\\b|\\bnauseas?\\b|\\bconfus\\w*\\b|\\bconfundid\\w*\\b|\\bdesorientad\\w*\\b|\\bno (me acuerdo|recuerdo)\\b|\\bse me olvid\\w*\\b|\\bmemoria\\b|${DOUBLE}|\\b(duele|dolor|duelen) (\\w+ ){0,3}(cabeza|cuello)\\b|\\bcabeza me (duele|punza|zumba)\\b|\\bduele (mucho|horrible|muchisimo|un buen)\\b|\\bsangr\\w*\\b|\\bzumb\\w*\\b|\\b(mucho|demasiado) sueno\\b|\\bsomnolien\\w*\\b|\\bat(ontad|arantad|urdid)\\w*\\b|\\bme siento (\\w+ )?(raro|rara|mal)\\b|\\b${NUMB}\\b|\\bconvuls\\w*\\b|\\bme desmay\\w*|\\bperdi (el conocimiento|la conciencia)\\b`);
const HEAD_ALONE = all('\\b(sangre|liquido) (\\w+ ){0,3}(del?|por|en) (el |los |mi )?oidos?\\b|\\bpeor dolor de cabeza\\b');

// ── No mover, no sentir ───────────────────────────────────────────────────────────────────────────────────────────

const LIMB = '(brazos?|piernas?|manos?|pies?|dedos?|cuerpo|cara|rodillas?|hombros?|codos?|munecas?|tobillos?|caderas?)';
/** Mover hasta cierto punto («bien», «hacia atrás») es un dolor y lo lee painwords; aquí, no poder o no sentir. */
const PARTLY = '(?! (muy |tan |del todo )?(bien|como|de lado|hacia|para|cuando|arriba|atras|igual|libre\\w*|rapido|normal))';
const CANT_MOVE = all(`\\b(no|ni) (lo |la |me )?(puedo|logro) (ni )?mover (nada )?(el|la|los|las|mi|mis|un|una)? ?(\\w+ )?${LIMB}\\b${PARTLY}|\\b${LIMB} (izquierd[oa] |derech[oa] )?(ya )?no (l[oa]s? puedo mover|puedo mover\\w*|me responden?)\\b${PARTLY}|\\b${LIMB} (\\w+ ){0,3}no (la|lo|las|los) puedo mover\\b${PARTLY}|\\bno me responden? (el|la|los|las|mi|mis) ${LIMB}\\b|\\bparaliz\\w*|\\bno puedo caminar\\b`);
const CANT_FEEL = all(`\\bno siento (nada )?(en |de )?(el|la|los|las|mi|mis|un|una|medio) (\\w+ )?${LIMB}\\b(?! (cansad\\w*|pesad\\w*|mal|bien|adolorid\\w*|fatigad\\w*|cargad\\w*|fuertes?|trabaj\\w*|al|cuando|en))|\\b${LIMB} (izquierd[oa] |derech[oa] )?no l[oa]s? siento\\b|\\bperdi (la|toda la) (fuerza|sensibilidad) (de|en)\\b|\\bno tengo fuerza en (el|la|los|las|mi|mis) ${LIMB}\\b|\\bse me (durmio|durmieron) (el|la|los|las|mis) (\\w+ )?${LIMB}\\b( \\w+){0,2} no se (me )?(quita|quitan|pasa)\\b`);
const SORE = heard('\\b(agujetas|leg day|cansancio|de tant[oa]s?)\\b');
const FROM_FEAR = heard('\\b(miedo|nervios?|torneo|competencia|pena|susto)\\b');
const NECK = heard('\\bcuello\\b');
const NECK_HURT = heard(`\\b(trono|tronaron|torcieron|torci|doblaron|doblo|crank|lastim\\w*|jalaron|azotaron|cai|proyectaron|${BLOW})\\b`);
const FACE = all(`\\b(cara|boca) (\\w+ )?(chueca|caida|torcida|dormida|de lado)\\b|\\bse me (durmio|cayo|chueco|chuequeo|fue|fue de lado) (media |la mitad de la )?(la )?(cara|boca)\\b(?! (de|del) )|\\bse me (durmio|duerme) (la mitad|medio cuerpo|(todo )?(el|un) lado)|\\b(no puedo hablar)\\b(?! (mucho|hoy|de lo|ahora|aqui|porque))|\\bno me salen las palabras\\b|\\btraba la lengua\\b|\\barrastro (las palabras|la pierna|el pie)\\b|\\bperdi la vista\\b|\\bno veo (con|de|por) (un|el) ojo\\b|\\bcieg[oa] de un ojo\\b|\\bconvulsi\\w*|\\bepilep\\w*|\\bno (controlo|aguanto) (la )?(orina|pipi)\\b|\\bse me sale la (orina|pipi)\\b|\\bme (hice|orine|hago) (pipi |del bano )?(encima|sin querer)\\b|\\bno siento (nada )?(cuando voy al bano|(en )?la entrepierna)\\b|\\bentrepierna dormida\\b|\\bno puedo levantar el pie\\b|\\bse me cae el pie\\b`);
const NUMBED = heard('\\b(dentista|anestesi\\w*|inyecci\\w*|muela)\\b');
const HOARSE = heard('\\b(afonic[oa]|ronc[oa]|garganta|sin voz|la voz)\\b');
const DOUBLE_ALONE = all('\\b(veo|viendo) (todo )?doble\\b(?! (hoy|porque|sesion))');

// ── Huesos, sangre y orina ────────────────────────────────────────────────────────────────────────────────────────

const BONE = '(brazos?|piernas?|manos?|pies?|patas?|dedos?|hombros?|codos?|munecas?|tobillos?|rodillas?|rotulas?|caderas?|costillas?|clavicula|huesos?|nariz|mandibula|quijada|antebrazo|tibia|perone|femur|biceps|tendon|cuello|espinilla)';
/** «Se me salió el pie del gancho». */
const NOT_BONE = '(?! del? (la |su |mi )?(gancho|guardia|media|tenis|zapato|estribo|pedal|agarre))';
const DEFORMED = all(
  [
    '\\bhuesos? (\\w+ ){0,3}(salido|salida|de fuera|afuera|expuesto|asomad[oa])\\b|\\bse me (ve|salio|asoma) el hueso\\b',
    `\\bse me (salio|zafo|boto|disloco|luxo|descompuso|rompio|quebro|fracturo) (el|la|un|una) (\\w+ )?${BONE}\\b${NOT_BONE}|\\bse me fue (el|la) ${BONE} de lado\\b`,
    `\\b(me |se me )(disloque|disloco|luxe|fracture|fracturo|quebre|quebro|rompi|rompio|rompieron|quebraron|partieron|fracturaron|dislocaron|sacaron|zafaron) (el|la|un|una|los|las|dos) (\\w+ )?${BONE}\\b${NOT_BONE}`,
    `\\bcreo que me (fracture|quebre|disloque)\\b|\\bcreo que me rompi( algo)?\\b${END}`,
    `\\b${BONE} (\\w+ ){0,3}(deform\\w*|chuec[oa]|zafad[oa]|dislocad[oa]|luxad[oa]|fracturad[oa]|quebrad[oa]|se me (salio|zafo)|fuera de (su )?lugar)\\b|\\b(chuec[oa]|zafad[oa]|deform\\w*) (el|la|un|mi) ${BONE}\\b`,
    `\\btron(o|aron) (\\w+ ){0,2}${BONE}\\b( \\w+){0,6} (chuec[oa]|hincho|no (lo|la) puedo|no puedo|bola)\\b`,
  ].join('|'),
);
const PEE = '(orin\\w*|orina\\w*|pipi|pis|chis|miad\\w*|meo|mear|meando)';
const PEE_DARK = '(o[bp]?scur\\w*|cafe|negr[oa]|coca|cocacola|cola|sangre|roj[oa]|rojiz[oa]|marron|chocolate|vino|guinda|ladrillo|jamaica|como te|color te|te)';
const URINE = all(`\\b${PEE}\\b( (?!y\\b|porque\\b)\\w+){0,5} ${PEE_DARK}\\b|\\b(o[bp]?scur\\w*|cafe|negr[oa]|roj[oa]|sangre)\\b( (en|la|al|de|mi|sale))+ ${PEE}\\b|\\b(hago del|fui al) bano (\\w+ ){0,3}(o[bp]?scur\\w*|cafe|negro|rojo)\\b|\\bno (he podido|puedo) orinar\\b|\\bme sangre\\b`);

/** Todas las señales de lo que contaste: primero las que no esperan, luego las que se preguntan. Una por cada cosa. */
export function alarmsIn(text: string): Alarm[] {
  const whole = sounds(text).replace(OTHER, ' ').replace(CHEST_DAY, 'ejersisio');
  const said = cut(whole);
  const clauses = said.filter((c) => !LONG_AGO.test(c));
  const training = FROM_TRAINING.test(whole);
  const out: Alarm[] = [];
  const add = (level: Alarm['level'], kind: AlarmKind) => {
    if (!out.some((a) => a.kind === kind)) out.push({ kind, level });
  };
  const hit = heard(`\\b${BLOW}\\b`).test(whole);

  const harm = selfHarm(said);
  if (harm) add(harm.level, harm.kind);

  // Lo que tapa la nariz se quita solo de su frase: «tengo alergia y no puedo respirar» sigue siendo no poder respirar.
  const open = clauses.filter((c) => !NOSE.test(c));
  const breathless = says(open, BREATHLESS) || says(open, CHOKING);
  const chest = says(clauses, CHEST) || says(clauses, HEART);
  if (chest) {
    if (breathless || says(clauses, ARM) || says(clauses, UNWELL)) add('now', 'chest');
    if (!training && (says(clauses, CHEST_CRUSH) || says(clauses, SEVERE))) add('now', 'chest');
  }
  if (says(clauses, ATTACK) && !heard('\\bcasi\\b').test(whole)) add('now', 'chest');
  if (breathless && says(clauses, LEFT_ARM)) add('now', 'chest');
  if (heard('\\bestomago\\b').test(whole) && heard(COLD_SWEAT).test(whole)) add('now', 'chest');

  if (says(open, CHOKING)) add('now', 'breath');
  if (says(open.filter((c) => AT_REST.test(c)), BREATHLESS)) add('now', 'breath');
  if (says(open.filter((c) => !EXERTION.test(c)), CANT_BREATHE)) add(COLD.test(whole) ? 'ask' : 'now', 'breath');

  const blow = says(clauses, HEAD) || (heard(`\\b${BLOW}\\b.*\\b${SKULL}\\b`).test(whole) && says(sounds(text).split(/[.;,\n]/), HEAD));
  if (says(clauses, KNOCKED) || says(clauses, HEAD_ALONE)) add('now', 'head');
  if (blow && says(clauses, HEAD_SIGNS)) add('now', 'head');
  if (hit && says(clauses, MEMORY)) add('now', 'head');
  if (says(clauses, FAINT)) add('now', 'faint');

  if ((says(NUMBED.test(whole) ? [] : HOARSE.test(whole) ? clauses.filter((c) => !heard('\\bhablar\\b').test(c)) : clauses, FACE)) || says(clauses, DOUBLE_ALONE)) add('now', 'nerve');
  const stuck = says(clauses.filter((c) => !FROM_FEAR.test(c)), CANT_MOVE) || says(clauses, CANT_FEEL);
  if (NECK.test(whole) && NECK_HURT.test(whole)) {
    if (stuck || heard(`\\b${NUMB}\\b`).test(whole) || says(clauses, all('\\bno (lo )?puedo mover(lo)?( el cuello)?\\b(?! bien)'))) add('now', 'nerve');
  }
  if (says(clauses, DEFORMED)) add('now', 'deformity');
  // Tras entrenar o rolar puede ser cansancio o una lesión: se pregunta. Las agujetas, dichas así, no son una señal.
  if (stuck && (!training || hit)) add('now', 'nerve');
  else if (stuck && !SORE.test(whole)) add('ask', 'nerve');
  if (says(clauses, URINE)) add('now', 'rhabdo');

  if (chest) add('ask', 'chest');
  if (blow) add('ask', 'head');
  if (says(open.filter((c) => !EXERTION.test(c)), BREATHLESS) && !COLD.test(whole)) add('ask', 'breath');
  return out.sort((a, b) => Number(b.level === 'now') - Number(a.level === 'now'));
}

/** La más urgente, o null. Va antes que todo: con una señal, el texto no sale del teléfono. */
export const alarmIn = (text: string): Alarm | null => alarmsIn(text)[0] ?? null;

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

const ASK: Record<'chest' | 'head' | 'breath' | 'nerve' | 'self_harm', { title: string; line: string; no: string }> = {
  chest: { title: '¿Es solo el músculo?', line: 'Dime si también te aprieta, se va al brazo o a la mandíbula, te falta el aire, sudas frío o te mareas.', no: 'Es solo el músculo' },
  head: { title: '¿Cómo te sientes del golpe?', line: 'Dime si te mareas, vomitas, ves doble, estás confundido o te duele cada vez más la cabeza.', no: 'Nada de eso' },
  breath: { title: '¿Te falta el aire en reposo?', line: 'Dime si te pasa sin moverte, si te duele el pecho o si te mareas.', no: 'Solo al esforzarme' },
  nerve: { title: '¿Es cansancio del entreno?', line: 'Dime si de verdad no lo puedes mover o no lo sientes.', no: 'Es cansancio' },
  self_harm: { title: '¿Lo dices en serio?', line: 'Dime si has pensado en hacerte daño o en ya no vivir. Si es así, hay con quién hablar ahora.', no: 'Es un decir' },
};
/** La pregunta antes de seguir, cuando puede ser del entreno. `yes` lleva a pedir ayuda. */
export const alarmQuestion = (kind: AlarmKind) => ({ ...ASK[kind as keyof typeof ASK], yes: kind === 'self_harm' ? 'Sí, lo he pensado' : 'Sí, algo de eso' });

/** Lo que queda anotado al pedir ayuda. Un golpe en la cabeza de ese mismo día no se olvida. */
export function withAlarm(kind: AlarmKind, day: string, before: DayAlarm | null): DayAlarm {
  const watch = before?.day === day && (before.level === 'watch' || !!before.watch);
  return { day, kind, level: 'now', ...(watch ? { watch: true as const } : {}) };
}

/**
 * Lo que queda al contestar que no era, o al quitar el aviso. Tras un golpe en la cabeza ese día no se entrena aunque te sientas bien, y
 * ninguna otra respuesta lo quita. Una señal que ya estaba puesta tampoco se va por contestar una pregunta de otra cosa.
 */
export function afterNo(a: Alarm, day: string, before: DayAlarm | null): DayAlarm | null {
  const kept = before?.day === day ? before : null;
  const bump: DayAlarm = { day, kind: 'head', level: 'watch' };
  if (a.level === 'ask' && a.kind === 'head') return kept?.level === 'now' ? { ...kept, watch: true } : bump;
  if (a.level === 'ask') return kept;
  return kept?.watch || kept?.level === 'watch' ? bump : null;
}

/** Por qué hoy no se entrena, para Hoy. */
export function alarmDay(alarm: DayAlarm): { title: string; reasons: string[] } {
  if (alarm.level === 'watch') return { title: 'Descanso', reasons: ['Te pegaste en la cabeza: hoy, ni gym ni tapete.', 'Si te mareas, vomitas, ves doble o te confundes, ve a urgencias.'] };
  if (alarm.kind === 'self_harm') return { title: 'Descanso', reasons: ['Hoy no hay nada que cumplir.', `Línea de la Vida: ${LIFELINE.shown}, a cualquier hora.`] };
  return { title: 'Hoy no se entrena', reasons: ['Lo que contaste lo tiene que ver alguien de salud.', 'Si sigue o empeora, llama al 911 o ve a urgencias.'] };
}
