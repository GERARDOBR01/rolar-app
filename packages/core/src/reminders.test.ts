// El aviso de gym: tres desde el ancla y silencio (decisión 0089). Con una zona que cambia de horario, para probarlo.
import { describe, expect, it } from 'vitest';

import type { Activity } from './activity';
import { addDays, daysBetween, localDate, weekday } from './dates';
import { recommend } from './recommend';
import { gymReminders, reminderText, type ReminderInput, type ReminderState } from './reminders';

(globalThis as unknown as { process: { env: Record<string, string> } }).process.env.TZ = 'America/Tijuana';

/** Hora local del teléfono. */
const t = (day: string, hour = 12, min = 0) => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d, hour, min).getTime();
};
const gym = (day: string, hour = 18): Activity => ({ type: 'gym', at: new Date(t(day, hour)).toISOString(), exercises: [] });
const bjj = (day: string): Activity => ({ type: 'bjj', at: new Date(t(day, 20)).toISOString(), kind: 'mixed' });
// 2027-01-04 es lunes. Lunes, miércoles y viernes a las 7.
const MON = '2027-01-04';
const base = (day: string, hour = 12): ReminderInput => ({ now: t(day, hour), hour: 7, gymDays: [1, 3, 5], activities: [], pains: [] });
const shown = (s: ReminderState) => s.notices.map((n) => `${localDate(new Date(n.at))} ${new Date(n.at).getHours()}${n.last ? ' último' : ''}`);
const next = (s: ReminderState, now: number) => shown({ ...s, notices: s.notices.filter((n) => n.at > now) });

/** Un teléfono: recuerda de una vez a otra y apunta lo que de verdad sonó. */
function phone() {
  let state: ReminderState | null = null;
  let clock = 0;
  const rang = new Set<number>();
  const pass = (now: number) => {
    for (const n of state?.notices ?? []) if (n.at > clock && n.at <= now) rang.add(n.at);
    clock = now;
  };
  return {
    rang,
    pass,
    open(i: ReminderInput) {
      pass(i.now);
      state = gymReminders(state, i);
      expect(state.notices.length).toBeLessThanOrEqual(3);
      return state;
    },
  };
}

describe('tres avisos y silencio', () => {
  it('tus próximos tres días de gym; el de hoy no, si ya pasó la hora', () => {
    expect(shown(gymReminders(null, base(MON, 12)))).toEqual(['2027-01-06 7', '2027-01-08 7', '2027-01-11 7 último']);
    expect(shown(gymReminders(null, base(MON, 6)))).toEqual(['2027-01-04 7', '2027-01-06 7', '2027-01-08 7 último']);
    expect(shown(gymReminders(null, base(MON, 7)))[0]).toBe('2027-01-06 7');
  });

  it('apagado o sin días, ninguno', () => {
    expect(gymReminders(null, { ...base(MON), hour: null }).notices).toEqual([]);
    expect(gymReminders(null, { ...base(MON), gymDays: [] }).notices).toEqual([]);
    expect(gymReminders(null, { ...base(MON), gymDays: null }).notices).toEqual([]);
  });

  it('abrir la app diario sin entrenar no los rearma', () => {
    for (const gymDays of [[1], [1, 3, 5], [1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 5, 6]]) {
      const p = phone();
      const before = gym(addDays(MON, -1));
      for (let k = 0; k < 70; k++) for (const h of [6, 7, 20]) p.open({ ...base(addDays(MON, k), h), gymDays, activities: [before] });
      expect(p.rang.size).toBe(3);
    }
  });

  it('diez días seguidos abriéndola: suenan tres, no más, y luego nada', () => {
    const p = phone();
    for (let k = 0; k < 10; k++) p.open(base(addDays(MON, k)));
    expect([...p.rang].map((at) => localDate(new Date(at)))).toEqual(['2027-01-06', '2027-01-08', '2027-01-11']);
    expect(next(p.open(base('2027-01-20')), t('2027-01-20'))).toEqual([]);
  });

  it('al anotar gym vuelven, desde ese gym', () => {
    const p = phone();
    p.open(base(MON));
    const s = p.open({ ...base('2027-02-02'), activities: [gym('2027-02-02', 10)] });
    expect(shown(s)).toEqual(['2027-02-03 7', '2027-02-05 7', '2027-02-08 7 último']);
  });

  it('anotar hoy un gym de ayer no borra de la cuenta el que sonó hoy', () => {
    const p = phone();
    p.open(base(MON));
    const s = p.open({ ...base('2027-01-06', 9), activities: [gym('2027-01-05')] });
    expect(shown(s)).toEqual(['2027-01-06 7', '2027-01-08 7', '2027-01-11 7 último']);
  });

  it('una vez y seis veces por semana', () => {
    expect(shown(gymReminders(null, { ...base(MON), gymDays: [3] }))).toEqual(['2027-01-06 7', '2027-01-13 7', '2027-01-20 7 último']);
    expect(shown(gymReminders(null, { ...base('2027-01-08'), gymDays: [1, 2, 3, 4, 5, 6] }))).toEqual(['2027-01-09 7', '2027-01-11 7', '2027-01-12 7 último']);
  });
});

describe('el ancla', () => {
  it('cambiar los días o la hora, o apagarlo y encenderlo, empieza otra vez; el orden de los días no', () => {
    const quiet = gymReminders(null, base(MON));
    const later = base('2027-02-02');
    expect(next(gymReminders(quiet, later), later.now)).toEqual([]);
    expect(next(gymReminders(quiet, { ...later, gymDays: [5, 3, 1] }), later.now)).toEqual([]);
    expect(next(gymReminders(quiet, { ...later, hour: 18 }), later.now)).toHaveLength(3);
    expect(next(gymReminders(quiet, { ...later, gymDays: [2, 4] }), later.now)).toHaveLength(3);
    expect(next(gymReminders(gymReminders(quiet, { ...later, hour: null }), later), later.now)).toHaveLength(3);
  });

  it('con el reloj adelantado y luego corregido, sigue sin pasar de tres', () => {
    const p = phone();
    const ahead = gymReminders(null, base('2028-01-04'));
    const back = gymReminders(ahead, base(MON));
    expect(back.since).toBe(t(MON));
    for (let k = 0; k < 20; k++) p.open(base(addDays(MON, k)));
    expect(p.rang.size).toBe(3);
  });
});

describe('cuándo calla', () => {
  it('si ya hay gym hoy, el de hoy no suena', () => {
    const i = { ...base(MON, 6), hour: 19 };
    const s = gymReminders(null, i);
    expect(shown(s)[0]).toBe('2027-01-04 19');
    // Así llega lo que se guardó sin señal: withPending lo pone junto a lo demás.
    expect(shown(gymReminders(s, { ...i, now: t(MON, 10), activities: [gym(MON, 9)] }))[0]).toBe('2027-01-06 19');
  });

  it('con la hoja abierta tampoco; si la descartas, vuelve', () => {
    const i = { ...base(MON, 6), hour: 19 };
    const open = gymReminders(null, { ...i, startedToday: true });
    expect(shown(open)[0]).toBe('2027-01-06 19');
    expect(shown(gymReminders(open, i))[0]).toBe('2027-01-04 19');
  });

  it('enfermo o con un dolor fuerte, ninguno; al sanar, tres otra vez', () => {
    const first = gymReminders(null, base(MON));
    const later = base('2027-02-02');
    const ways: Partial<ReminderInput>[] = [{ sick: { since: MON, until: null } }, { pains: [{ joint: 'knee', level: 1, since: MON }, { joint: 'knee', level: 3, since: MON }] }];
    for (const bad of ways) {
      const ill = gymReminders(first, { ...base('2027-01-05'), ...bad });
      expect(ill.notices).toEqual([]);
      expect(gymReminders(ill, { ...later, ...bad }).notices).toEqual([]);
      expect(shown(gymReminders(ill, later))).toEqual(['2027-02-03 7', '2027-02-05 7', '2027-02-08 7 último']);
    }
    expect(gymReminders(null, { ...base(MON), pains: [{ joint: 'knee', level: 2, since: MON }] }).notices).toHaveLength(3);
  });

  it('con cinco zonas que duelen Hoy para el día, y el aviso calla; con cuatro, no', () => {
    const pains = (['shoulder', 'elbow', 'knee', 'neck', 'ankle'] as const).map((joint) => ({ joint, level: 2 as const, since: MON }));
    expect(gymReminders(null, { ...base(MON), pains }).notices).toEqual([]);
    expect(gymReminders(null, { ...base(MON), pains: pains.slice(0, 4) }).notices).toHaveLength(3);
  });

  it('si ya sonaron los tres, enfermas y sanas, vienen tres nuevos', () => {
    const p = phone();
    p.open(base(MON));
    expect(next(p.open(base('2027-01-20')), t('2027-01-20'))).toEqual([]);
    p.open({ ...base('2027-01-21'), sick: { since: '2027-01-21', until: null } });
    expect(next(p.open({ ...base('2027-01-23'), sick: { since: '2027-01-21', until: '2027-01-23' } }), t('2027-01-23'))).toHaveLength(3);
  });

  it('el día del torneo y los de antes no suena: Hoy manda a descansar', () => {
    const s = gymReminders(null, { ...base(MON), gymDays: [1, 3, 5, 6], tournamentOn: '2027-01-09' });
    expect(shown(s).some((d) => /01-0[89]/.test(d))).toBe(false);
    for (const n of s.notices) expect(recommend({ now: n.at, today: localDate(new Date(n.at)), activities: [], nextBjj: null, energy: null, pains: [], tournamentOn: '2027-01-09' })[0]!.reasons.join()).not.toContain('torneo: descansa');
  });

  it('con una señal de alarma, ninguno ese día; después sigue la cuenta que llevaba', () => {
    const p = phone();
    p.open(base(MON));
    for (const level of ['now', 'watch'] as const) {
      const s = p.open({ ...base('2027-01-06'), alarm: { day: '2027-01-06', kind: 'chest', level } });
      expect(next(s, t('2027-01-06'))).toEqual([]);
    }
    expect(next(p.open({ ...base('2027-01-07'), alarm: { day: '2027-01-06', kind: 'chest', level: 'now' } }), t('2027-01-07'))).toEqual(['2027-01-08 7', '2027-01-11 7 último']);
  });

  it('con la semana cumplida se salta esos días, igual que Hoy', () => {
    const activities = [gym('2027-01-04'), gym('2027-01-05'), gym('2027-01-06')];
    const s = gymReminders(null, { ...base('2027-01-06', 20), activities });
    expect(shown(s)).toEqual(['2027-01-11 7', '2027-01-13 7', '2027-01-15 7 último']);
    const friday = recommend({ now: t('2027-01-08', 7), today: '2027-01-08', activities, nextBjj: null, energy: null, pains: [], gymDays: [1, 3, 5] });
    expect(friday[0]).toMatchObject({ kind: 'rest', reasons: ['Ya hiciste tus 3 de gym de la semana.'] });
  });

  it('en la semana ligera tampoco contradice a Hoy', () => {
    // El siguiente lunes de semana ligera (una de cada seis, decisión 0072); antes, semanas de dos de gym y cuatro de tapete.
    const activities: Activity[] = [];
    let easy = MON;
    while (daysBetween('2024-01-01', easy) % 42 !== 0) easy = addDays(easy, 7);
    for (let w = 1; w <= 5; w++) {
      const on = (d: number) => addDays(easy, -7 * w + d);
      for (const d of [1, 4]) activities.push({ ...gym(on(d)), intensity: 'light' } as Activity);
      for (const d of [0, 2, 3, 5]) activities.push(bjj(on(d)));
    }
    activities.push(gym(easy), gym(addDays(easy, 1)));
    const day = addDays(easy, 4);
    const today = recommend({ now: t(day, 7), today: day, activities, nextBjj: null, energy: null, pains: [], gymDays: [1, 3, 5] });
    expect(today[0]!.reasons).toContain('Semana ligera: con 2 de gym basta.');
    expect(shown(gymReminders(null, { ...base(addDays(easy, 1), 20), activities }))[0]).toBe(`${addDays(easy, 7)} 7`);
  });

  it('si rodaste ayer, el último espera al siguiente día de gym; los otros no', () => {
    const p = phone();
    p.open(base(MON));
    const s = p.open({ ...base('2027-01-10', 22), activities: [bjj('2027-01-05'), bjj('2027-01-10')] });
    expect(next(s, t('2027-01-10', 22))).toEqual(['2027-01-13 7 último']);
  });

  it('anotar la clase de ayer después de que sonó el último no trae un cuarto', () => {
    const p = phone();
    p.open(base(MON));
    const s = p.open({ ...base('2027-01-11', 9), activities: [bjj('2027-01-10')] });
    expect(next(s, t('2027-01-11', 9))).toEqual([]);
  });
});

describe('el calendario', () => {
  it('cambio de mes y de año', () => {
    expect(shown(gymReminders(null, base('2027-01-28')))).toEqual(['2027-01-29 7', '2027-02-01 7', '2027-02-03 7 último']);
    expect(shown(gymReminders(null, base('2026-12-30')))).toEqual(['2027-01-01 7', '2027-01-04 7', '2027-01-06 7 último']);
  });

  it('con el cambio de horario sigue a la hora que pediste', () => {
    // En Tijuana el horario de verano de 2027 empieza el domingo 14 de marzo y termina el 7 de noviembre.
    const spring = gymReminders(null, base('2027-03-11'));
    expect(shown(spring)).toEqual(['2027-03-12 7', '2027-03-15 7', '2027-03-17 7 último']);
    expect(spring.notices[1]!.at - spring.notices[0]!.at).toBe(71 * 3_600_000);
    expect(shown(gymReminders(null, base('2027-11-04')))).toEqual(['2027-11-05 7', '2027-11-08 7', '2027-11-10 7 último']);
    expect(weekday('2027-11-07')).toBe(0);
  });
});

it('lo que dice no cuenta días ni habla de salud', () => {
  expect(reminderText({ last: false })).toEqual({ title: 'Hoy toca gym', body: 'Tu hoja se acomoda a cómo llegues.' });
  expect(reminderText({ last: true })).toEqual({ title: 'Hoy toca gym', body: 'Vuelve cuando puedas. Es el último aviso hasta tu próximo gym.' });
});
