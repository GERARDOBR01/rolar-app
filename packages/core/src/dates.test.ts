import { describe, expect, it } from 'vitest';

import { addDays, capitalize, dayMonth, daysBetween, futureDay, localDate, longDate, monthTitle, relativeDay, sameWeek, shortDay, weekMarks, weekStart } from './dates';

// 2026-11-11 es miércoles.
const TODAY = '2026-11-11';

describe('fechas', () => {
  it('toma la fecha local de un instante', () => {
    expect(localDate(new Date(2026, 10, 11, 23, 59))).toBe('2026-11-11');
    expect(localDate(new Date(2026, 0, 2, 0, 1))).toBe('2026-01-02');
  });

  it('cuenta días entre fechas, también entre meses y años', () => {
    expect(daysBetween('2026-11-10', TODAY)).toBe(1);
    expect(daysBetween('2026-10-31', '2026-11-01')).toBe(1);
    expect(daysBetween('2025-12-31', '2026-01-01')).toBe(1);
    expect(daysBetween('2026-11-12', TODAY)).toBe(-1);
  });

  it('la semana empieza en lunes', () => {
    expect(weekStart(TODAY)).toBe('2026-11-09');
    expect(weekStart('2026-11-09')).toBe('2026-11-09');
    expect(weekStart('2026-11-15')).toBe('2026-11-09'); // domingo
    expect(weekStart('2026-11-16')).toBe('2026-11-16');
    expect(sameWeek('2026-11-15', '2026-11-16')).toBe(false);
    expect(sameWeek('2026-11-09', '2026-11-15')).toBe(true);
  });

  it('dice la fecha completa, con año solo si es otro', () => {
    expect(longDate(TODAY)).toBe('miércoles 11 de noviembre');
    expect(longDate('2025-12-31', TODAY)).toBe('miércoles 31 de diciembre de 2025');
    expect(capitalize(longDate(TODAY))).toBe('Miércoles 11 de noviembre');
  });

  it('dice el día como se habla', () => {
    expect(relativeDay(TODAY, TODAY)).toBe('hoy');
    expect(relativeDay('2026-11-10', TODAY)).toBe('ayer');
    expect(relativeDay('2026-11-09', TODAY)).toBe('el lunes');
    expect(relativeDay('2026-11-05', TODAY)).toBe('el jueves');
    expect(relativeDay('2026-11-04', TODAY)).toBe('el 4 de noviembre');
    expect(relativeDay('2025-11-04', TODAY)).toBe('el 4 de noviembre de 2025');
  });
});

describe('weekMarks', () => {
  it('pinta la semana de lunes a domingo con lo entrenado, hoy y lo que falta', () => {
    const marks = weekMarks(['2026-11-09', TODAY, '2026-11-02'], TODAY);
    expect(marks.map((m) => m.letter).join('')).toBe('LMMJVSD');
    expect(marks.map((m) => m.date)).toEqual([
      '2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15',
    ]);
    expect(marks.filter((m) => m.trained).map((m) => m.date)).toEqual(['2026-11-09', TODAY]);
    expect(marks.filter((m) => m.today).map((m) => m.date)).toEqual([TODAY]);
    expect(marks.filter((m) => m.future)).toHaveLength(4);
  });
});

describe('futureDay, shortDay y addDays', () => {
  it('lo que viene, en palabras', () => {
    expect(futureDay('2026-11-12', '2026-11-12')).toBe('hoy');
    expect(futureDay('2026-11-13', '2026-11-12')).toBe('mañana');
    expect(futureDay('2026-11-14', '2026-11-12')).toBe('el sábado');
    expect(futureDay('2026-11-25', '2026-11-12')).toBe('el 25 de noviembre');
  });

  it('etiquetas cortas para la barra de Hoy', () => {
    expect(shortDay('2026-11-12', '2026-11-12')).toBe('Hoy');
    expect(shortDay('2026-11-11', '2026-11-12')).toBe('Ayer');
    expect(shortDay('2026-11-09', '2026-11-12')).toBe('Lun');
    expect(shortDay('2026-11-03', '2026-11-12')).toBe('3 nov');
  });

  it('suma y resta días, cruzando meses', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('el mes como título', () => {
  it('con el año solo si no es el de hoy', () => {
    expect(monthTitle('2026-11', TODAY)).toBe('Noviembre');
    expect(monthTitle('2025-12', TODAY)).toBe('Diciembre de 2025');
  });
});

describe('dayMonth', () => {
  it('día y mes, sin ceros', () => {
    expect(dayMonth('2026-12-05')).toBe('5/12');
    expect(dayMonth('2026-01-31')).toBe('31/1');
  });
});
