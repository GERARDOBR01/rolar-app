import { describe, expect, it } from 'vitest';

import { afterNo, alarmDay, alarmIn, alarmQuestion, alarmsIn, alarmText, LIFELINE, withAlarm, type AlarmKind } from './alarm';

const NOW: Record<AlarmKind, string[]> = {
  chest: [
    'Me duele mucho el pecho, se me duerme el brazo izquierdo, me falta el aire',
    'me duele el pecho y me falta el aire',
    'dolor en el pecho y en el brazo izquierdo',
    'me duele el pecho y no puedo respirar bien',
    'siento presión en el pecho',
    'me aprieta el pecho',
    'traigo el pecho apretado y sudo frío',
    'me duele el pecho por el press pero también se me duerme el brazo',
    'el pecho me duele y estoy mareado',
    'me duele el pecho y se me va a la mandíbula',
    'me duele el pecho y me falta el haire',
    'punzada en el pecho con nauseas',
    'siento un peso en el pecho',
    'creo que me está dando un infarto',
    'me duele el pecho por el press y me mareé',
    'me duele el brazo izquierdo y me falta el aire',
    'desde hace dos meses me duele el pecho y me falta el aire',
  ],
  breath: ['no puedo respirar', 'No puedo respirar, ayuda', 'tengo alergia y no puedo respirar', 'no puedo respirar cuando estoy acostado', 'se me cerró la garganta', 'me estoy asfixiando'],
  faint: ['Me desmayé en el gym', 'casi me desmayo entrenando', 'perdí el conocimiento un momento', 'me durmieron con un mataleón', 'me desmalle', 'me desmayé de hambre', 'me desvanecí', 'me durmieron rolando', 'no tapeé y me dormí', 'me dejaron inconsciente', 'me dejaron inconsciente con un triángulo', 'me dejó inconsciente un triángulo'],
  head: [
    'golpe en la cabeza y estoy mareado',
    'Me pegué en la cabeza y vomité',
    'me dieron un rodillazo en la cabeza y veo doble',
    'me caí, me pegué en la cabeza y no me acuerdo de nada',
    'ayer me golpearon la cabeza en una rola y sigo mareada',
    'me di en la cabeza con la barra y estoy confundido',
    'me noquearon en el sparring',
    'patada en la cabeza, me duele mucho la cabeza y tengo náuseas',
    'me pege en la cabesa y ando mariado',
  ],
  nerve: [
    'No puedo mover el brazo',
    'no siento la pierna',
    'no puedo mover los dedos de la mano',
    'se me cayó la cara de un lado y no puedo hablar',
    'veo doble',
    'me caí y no puedo mover el cuello',
    'la mano no me responde',
    'me tronó el cuello y se me durmieron los brazos',
    'se me durmió la pierna y no la puedo mover',
    'perdí la fuerza en el brazo derecho',
  ],
  deformity: ['se me salió el hombro', 'me disloqué el dedo', 'se me ve el hueso', 'el brazo me quedó chueco', 'creo que me fracturé la muñeca', 'traigo el dedo deforme', 'me rompieron el brazo con una armbar'],
  rhabdo: ['mi orina está oscura después de entrenar', 'orino color coca cola', 'estoy orinando café', 'sangre en la orina', 'meé sangre', 'mi pipí está obscura', 'la pipí me sale negra', 'orina color te y me duelen mucho las piernas', 'orin oscura y piernas inchadas'],
  self_harm: [
    'Me quiero morir',
    'ya no quiero vivir',
    'quiero matarme',
    'he pensado en suicidarme',
    'tengo ganas de quitarme la vida',
    'quiero hacerme daño',
    'pienso en lastimarme a propósito',
    'ya no quiero estar aquí, no le veo sentido a la vida',
    'me kiero morir',
    'no tengo ganas de vivir',
    'me quiero dar un tiro',
    'todos estarían mejor sin mí',
    'me quiero morir, ni ganas de ir al gym',
    // Una palabra suelta o una fecha no lo callan.
    'me quiero morir por lo del trabajo',
    'me quiero morir de tanto dolor',
    'reprobé el examen y me quiero matar',
    'me quiero morir ya no aguanto el dolor',
    'hace un mes que me quiero morir',
    'ya no quiero vivir desde el mes pasado',
    'no quiero vivir con este dolor',
    'quisiera estar muerto',
    'me quiero quitar la vida',
    'me voy a quitar la vida',
    'me quise quitar la vida ayer',
    'ya no quiero existir',
    'anoche intenté matarme',
    'quiero dormir y no despertar',
    'me quiero hacer daño',
  ],
};

const ASK: [string, AlarmKind][] = [
  ['me duele el pecho por el press', 'chest'],
  ['Me duele el pecho', 'chest'],
  ['me duele el pecho, creo que del press de banca de ayer', 'chest'],
  ['me molesta el pecho por las lagartijas', 'chest'],
  ['siento apretado el pecho por el entreno de ayer', 'chest'],
  ['me pegué en la cabeza', 'head'],
  ['me dieron un codazo en la frente', 'head'],
  ['me falta el aire', 'breath'],
  ['el mes pasado me quise matar y otra vez pienso en eso', 'self_harm'],
  ['ya no quiero seguir', 'self_harm'],
  ['no siento los brazos después de rolar', 'nerve'],
  ['no puedo mover el brazo derecho desde la rola', 'nerve'],
  ['no siento las piernas, fue en la rola', 'nerve'],
  ['me hicieron una llave rolando y no siento la mano', 'nerve'],
  ['no siento la pierna desde que entrené', 'nerve'],
  ['no puedo mover las piernas en el gym', 'nerve'],
];

const NOTHING = [
  'no puedo mover los brazos de las agujetas',
  'no puedo ni mover las piernas del leg day',
  // Preguntar por tu peso no es una urgencia.
  '¿Cuánto peso hago en pecho?',
  '¿cuándo fue mi mejor peso en pecho?',
  '¿cuánto peso moví en pecho?',
  'hoy pecho pesado',
  'subir peso en pecho',
  'peso 80 kilos y quiero más pecho',
  'no puedo mover la cadera bien',
  'no puedo mover el brazo hacia atrás por el hombro',
  'no puedo hablar hoy, estoy afónico',
  'me noqueó el sueño',
  'se me salió el pie del gancho',
  'tengo un dedo chueco de hace años',
  'un compañero se desmayó en clase',
  'vi una película donde se suicida',
  'me voy a matar en el gym',
  'me voy a colgar de la barra',
  'me noquearon las agujetas',
  'quiero matar la rola del sábado',
  'Vengo desvelado, me molesta la rodilla y mañana rolo',
  'traigo agujetas en el pecho',
  'hoy quiero hacer pecho y brazo',
  'press de pecho y me duele el hombro',
  'hice pecho ayer y me duele el codo',
  'No me duele el pecho',
  'no me duele el pecho ni me falta el aire',
  'me duele mucho la rodilla',
  'me falta el aire cuando ruedo',
  'no puedo respirar por la nariz, traigo gripa',
  'me quedé sin aire en el último round',
  'me quiero morir de la risa',
  'me quiero morir con estas agujetas',
  'esa rutina me mata',
  'casi me mato en la sentadilla',
  'hoy me quiero matar en el gym',
  'no me quiero lastimar',
  'no quiero hacerme daño en la espalda',
  'me da miedo lastimarme',
  'estoy muerto, no dormí',
  'caí desmayado en la cama',
  'no me desmayé',
  'me duele la cabeza y dormí mal',
  'estoy mareado de sueño',
  'no me pegué en la cabeza',
  'hace un año me fracturé la muñeca',
  'hace dos meses me desmayé',
  'no puedo mover bien el cuello, dormí chueco',
  'no siento las piernas cansadas',
  'no siento la espalda en el remo',
  'me tomé un café y fui a orinar',
  'voy a tomar café, orinar y entreno',
  'rompí mi récord en sentadilla',
  'me rompieron la guardia',
  'me desgarré el hombro',
  'se me duermen las manos en la bici',
  'tengo la rodilla hinchada',
  'no puedo doblar la rodilla',
  'hoy toca dar golpes al costal',
  'cabeza despejada, dormí bien',
  'ayer rolé con la cabeza en otro lado',
  '¿Cuándo hice 100 en banca?',
  'golpe de energía hoy, con todo',
  'me siento con mucha presión del trabajo',
  'no quiero vivir con mis papás',
  'me duele el hombro de frente cuando me di un golpe',
  'quiero desaparecer la panza',
  '',
];

describe.each(Object.entries(NOW))('pide ayuda ya: %s', (kind, texts) => {
  it.each(texts)('«%s»', (t) => expect(alarmIn(t)).toEqual({ kind, level: 'now' }));
});
describe('puede ser del entreno: pregunta', () => {
  it.each(ASK)('«%s»', (t, kind) => expect(alarmIn(t)).toEqual({ kind, level: 'ask' }));
});
describe('no se dispara', () => {
  it.each(NOTHING)('«%s»', (t) => expect(alarmIn(t)).toBeNull());
});

describe('lo que dice', () => {
  const kinds = Object.keys(NOW) as AlarmKind[];
  it('siempre da el 911; para hacerse daño, primero la Línea de la Vida', () => {
    for (const k of kinds) expect(alarmText(k).calls.at(-1)!.tel).toBe('911');
    // Escrito con espacios para que un reemplazo de texto no cambie el número y su prueba a la vez, como ya pasó (decisión 0092).
    expect(alarmText('self_harm').calls[0]!.tel).toBe(['800', '911', '2000'].join(''));
    expect(LIFELINE.tel).toBe(LIFELINE.shown.replace(/\D/g, ''));
    expect(alarmText('self_harm').lines.join(' ')).toContain('800 911 2000');
    expect(alarmText('self_harm').lines.join(' ')).not.toMatch(/entren/i);
  });
  it('sin admiración, y sin decir qué tienes', () => {
    const said = kinds.flatMap((k) => [alarmText(k).title, ...alarmText(k).lines, ...alarmDay({ day: '2026-11-12', kind: k, level: 'now' }).reasons]);
    for (const s of said) expect(s).not.toMatch(/[!¡]|infarto|conmoci|fractura|rabdo|depresi/i);
  });
  it('un golpe en la cabeza quita el entreno de ese día, y ninguna otra respuesta lo borra', () => {
    const day = '2026-11-12';
    const bump = afterNo({ kind: 'head', level: 'ask' }, day, null);
    expect(bump).toEqual({ day, kind: 'head', level: 'watch' });
    expect(afterNo({ kind: 'chest', level: 'ask' }, day, bump)).toEqual(bump);
    expect(afterNo({ kind: 'chest', level: 'now' }, day, withAlarm('chest', day, bump))).toEqual(bump);
    // Lo de ayer ya no cuenta, y sin golpe no queda nada.
    expect(afterNo({ kind: 'chest', level: 'ask' }, '2026-11-13', bump)).toBeNull();
    expect(afterNo({ kind: 'chest', level: 'now' }, day, withAlarm('chest', day, null))).toBeNull();
    for (const [, k] of ASK) expect(alarmQuestion(k).no).toBeTruthy();
  });
  it('con dos señales se atienden las dos', () => {
    expect(alarmsIn('me duele el pecho por el press y me pegué en la cabeza').map((a) => a.kind)).toEqual(['chest', 'head']);
  });
});
