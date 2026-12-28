import { describe, expect, it } from 'vitest';

import { afterNo, alarmDay, alarmIn, alarmQuestion, alarmText, type AlarmKind } from './alarm';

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
    'me duele el pecho por el press y me mareé',
    'me duele el brazo izquierdo y me falta el aire',
    'desde hace dos meses me duele el pecho y me falta el aire',
  ],
  breath: ['no puedo respirar', 'No puedo respirar, ayuda'],
  faint: ['Me desmayé en el gym', 'casi me desmayo entrenando', 'perdí el conocimiento un momento', 'me durmieron con un mataleón', 'me desmalle'],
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
    'se me durmió la pierna y no la puedo mover',
    'perdí la fuerza en el brazo derecho',
  ],
  deformity: ['se me salió el hombro', 'me disloqué el dedo', 'se me ve el hueso', 'el brazo me quedó chueco', 'creo que me fracturé la muñeca', 'traigo el dedo deforme', 'me rompieron el brazo con una armbar'],
  rhabdo: ['mi orina está oscura después de entrenar', 'orino color coca cola', 'estoy orinando café', 'sangre en la orina', 'la pipí me sale negra', 'orina color te y me duelen mucho las piernas', 'orin oscura y piernas inchadas'],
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
  ['no puedo mover los brazos de las agujetas', 'nerve'],
  ['no puedo ni mover las piernas del leg day', 'nerve'],
];

const NOTHING = [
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
    expect(alarmText('self_harm').calls[0]!.tel).toBe('8009112000');
    expect(alarmText('self_harm').lines.join(' ')).toContain('800 911 2000');
    expect(alarmText('self_harm').lines.join(' ')).not.toMatch(/entren/i);
  });
  it('sin admiración, y sin decir qué tienes', () => {
    const said = kinds.flatMap((k) => [alarmText(k).title, ...alarmText(k).lines, ...alarmDay({ day: '2026-11-12', kind: k, level: 'now' }).reasons]);
    for (const s of said) expect(s).not.toMatch(/[!¡]|infarto|conmoci|fractura|rabdo|depresi/i);
  });
  it('un golpe en la cabeza sin más señales también quita el entreno de ese día; unas agujetas, no', () => {
    expect(afterNo('head', '2026-11-12')).toEqual({ day: '2026-11-12', kind: 'head', level: 'watch' });
    expect(afterNo('chest', '2026-11-12')).toBeNull();
    for (const [, k] of ASK) expect(alarmQuestion(k).no).toBeTruthy();
  });
});
