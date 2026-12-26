import { describe, expect, it } from 'vitest';

import type { Activity } from './activity';
import { recommend } from './recommend';
import { bjj, gym, NOW, sets, TODAY } from './test-helpers';
import { deloadDue, easyWeekDue, hardWeeksInARow, weekLetter, weeklyLoads } from './week';

// TODAY es jueves 12 de noviembre de 2026; su semana empieza el lunes 9 (hace 3 días).
const push = (ago: number, w = 80) => gym(ago, [['bench_press', sets(4, 8, w)], ['overhead_press', sets(3, 10, 40)]], 8);
const pull = (ago: number) => gym(ago, [['barbell_row', sets(4, 8, 70)], ['lat_pulldown', sets(3, 10, 60)]], 8);
const legs = (ago: number) => gym(ago, [['back_squat', sets(4, 6, 100)], ['leg_curl', sets(3, 12, 40)]], 8);
/** Una semana normal que terminó hace `w` semanas: tres de gym y una de rolas. */
const fullWeek = (w: number): Activity[] => [push(3 + 7 * w - 0), pull(3 + 7 * w - 2), legs(3 + 7 * w - 4), bjj(3 + 7 * w - 5, 'sparring')];

describe('weeklyLoads', () => {
  it('cuenta semanas completas, sin la de hoy', () => {
    const w = weeklyLoads([push(0), ...fullWeek(1)], TODAY, 3);
    expect(w.map((x) => x.sessions)).toEqual([0, 0, 4]);
    expect(w.at(-1)!.week).toBe('2026-11-02');
    expect(w.at(-1)!.load).toBeGreaterThan(20);
  });
});

describe('la semana ligera de quien rueda mucho (decisión 0072)', () => {
  // El lunes 16 de noviembre de 2026 toca, por calendario; el de antes y el de después, no.
  const LUNES = '2026-11-16';
  const semana = (k: number, intensity: 'light' | 'train', clases = 3): Activity[] => {
    const lunes = Date.parse(`${LUNES}T12:00:00Z`) - 7 * k * 86_400_000;
    const at = (d: number) => new Date(lunes + d * 86_400_000).toISOString();
    return [...[0, 2, 4].map((d) => ({ type: 'gym', at: at(d), intensity, exercises: [{ exercise_id: 'bench_press', sets: sets(2, 8, 60) }] })), ...[1, 3, 5].slice(0, clases).map((d) => ({ type: 'bjj', at: at(d), kind: 'mixed' }))] as Activity[];
  };
  const cuatro = (i: 'light' | 'train', clases = 3) => [1, 2, 3, 4].flatMap((k) => semana(k, i, clases));
  it('toca tras cuatro semanas cargadas sin días fuertes, y toda esa semana', () => {
    expect(easyWeekDue(cuatro('light'), LUNES)).toBe(true);
    expect(easyWeekDue(cuatro('light'), '2026-11-22')).toBe(true);
    expect(easyWeekDue([...cuatro('light'), ...semana(0, 'light')], '2026-11-23')).toBe(false);
  });
  it('la carta del domingo lo avisa antes', () => {
    expect(weekLetter(cuatro('light'), '2026-11-15')?.lines.join(' ')).toContain('la que viene, más ligera');
  });
  it('no si ya descansaste una, si entrenas poco o si la descarga de siempre ya te cuenta', () => {
    expect(easyWeekDue([1, 3, 4].flatMap((k) => semana(k, 'light')), LUNES)).toBe(false);
    expect(easyWeekDue(cuatro('light', 1), LUNES)).toBe(false);
    expect(easyWeekDue(cuatro('train'), LUNES)).toBe(false);
    expect(easyWeekDue([], LUNES)).toBe(false);
  });
});

describe('deloadDue', () => {
  const five = [1, 2, 3, 4, 5].flatMap(fullWeek);
  it('después de cinco semanas fuertes seguidas, toca descarga', () => {
    expect(hardWeeksInARow(five, TODAY)).toBe(5);
    expect(deloadDue(five, TODAY)).toBe(5);
  });
  it('una semana suave en medio reinicia la cuenta', () => {
    const withEasy = [...[1, 2, 4, 5, 6].flatMap(fullWeek), push(3 + 21)];
    expect(hardWeeksInARow(withEasy, TODAY)).toBe(2);
    expect(deloadDue(withEasy, TODAY)).toBeNull();
  });
  it('la semana de descarga reinicia la cuenta aunque sigas rodando igual', () => {
    const rolls = [bjj(9, 'sparring'), bjj(8, 'sparring'), bjj(6, 'sparring'), bjj(5, 'sparring')];
    const easy = [push(10), pull(8)].map((a) => ({ ...a, intensity: 'light' as const }));
    expect(hardWeeksInARow([...[2, 3, 4, 5, 6].flatMap(fullWeek), ...rolls, ...easy], TODAY)).toBe(0);
  });
  it('si no la hiciste, no insiste semana tras semana', () => {
    const six = [1, 2, 3, 4, 5, 6].flatMap(fullWeek);
    expect(hardWeeksInARow(six, TODAY)).toBe(6);
    expect(deloadDue(six, TODAY)).toBeNull();
  });
  it('sin historia no hay nada que descargar', () => {
    expect(deloadDue([], TODAY)).toBeNull();
    expect(deloadDue(fullWeek(1), TODAY)).toBeNull();
  });
  it('la recomendación baja a suave y dice por qué', () => {
    const [first] = recommend({ now: NOW, today: TODAY, activities: five, nextBjj: null, energy: null, pains: [] });
    expect(first!.kind).toBe('light');
    expect(first!.reasons[0]).toBe('Llevas 5 semanas fuertes seguidas: esta, de descarga.');
  });
});

describe('weekLetter', () => {
  it('de lunes a sábado habla de la semana anterior', () => {
    const letter = weekLetter([...fullWeek(1), ...fullWeek(2), ...fullWeek(3)], TODAY)!;
    expect(letter.week).toBe('2026-11-02');
    expect(letter.title).toBe('Semana del 2 de noviembre');
    expect(letter.lines[0]).toBe('Tres sesiones de gym y una de jiu jitsu.');
    expect(letter.lines.some((l) => l.startsWith('Lo que más cargó: '))).toBe(true);
  });
  it('si compites pronto, la carta lo dice en vez de la descarga', () => {
    const weeks = [...fullWeek(1), ...fullWeek(2)];
    expect(weekLetter(weeks, TODAY, { date: '2026-11-16', kind: 'competition' })!.lines.at(-1)).toBe(
      'Compites en cuatro días: puesta a punto, menos volumen y sin llegar al fallo.',
    );
    expect(weekLetter(weeks, TODAY, { date: '2026-11-30', kind: 'competition' })!.lines.at(-1)).toBe(
      'Compites en 18 días: una semana fuerte más y luego, puesta a punto.',
    );
    expect(weekLetter(weeks, TODAY, { date: '2027-01-30', kind: 'competition' })!.lines.join(' ')).not.toMatch(/Compites/);
    expect(weekLetter(weeks, TODAY, { date: '2026-11-21', kind: 'sparring' })!.lines.join(' ')).not.toMatch(/Compites/);
  });
  it('el domingo habla de la semana que termina', () => {
    expect(weekLetter([push(1), ...fullWeek(1)], '2026-11-15')!.week).toBe('2026-11-09');
  });
  it('nombra el récord de la semana y lo que no tocó', () => {
    const letter = weekLetter([push(3 + 7, 90), pull(3 + 5), push(3 + 14, 80), pull(3 + 12), legs(3 + 10)], TODAY)!;
    expect(letter.lines).toContain('Récord: press banca, 90 kg × 8.');
    expect(letter.lines.some((l) => l.endsWith('Pierna no tocó.'))).toBe(true);
  });
  it('una semana sin entrenar se dice sin culpa', () => {
    expect(weekLetter(fullWeek(2), TODAY)!.lines).toEqual(['Semana sin entrenar. El descanso también es parte del oficio.']);
  });
  it('anuncia la descarga cuando la semana cierra la quinta fuerte', () => {
    const letter = weekLetter([1, 2, 3, 4, 5].flatMap(fullWeek), TODAY)!;
    expect(letter.lines.at(-1)).toBe('Llevas cinco semanas fuertes seguidas: la que viene, de descarga.');
  });
  it('sin historia no hay carta', () => {
    expect(weekLetter([], TODAY)).toBeNull();
  });
});
