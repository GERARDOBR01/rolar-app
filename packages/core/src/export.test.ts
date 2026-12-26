import { describe, expect, it } from 'vitest';

import { csvCell, EXPORT_COLUMNS, exportCsv, type ExportData } from './export';

const EMPTY: ExportData = { profile: [], gym: [], bjj: [], checkins: [], pains: [], days: [], routines: [], said: [] };
/** Un lector de CSV aparte, para no revisar el archivo con el mismo código que lo escribe. */
function leer(csv: string): string[][] {
  const rows: string[][] = [[]];
  let cell = '';
  let quoted = false;
  const s = csv.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { rows.at(-1)!.push(cell); cell = ''; } else if (c === '\r' && s[i + 1] === '\n') { rows.at(-1)!.push(cell); cell = ''; rows.push([]); i++; } else cell += c;
  }
  return rows.slice(0, -1);
}
const at = (day: string, hour = 18) => new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8)), hour).toISOString();

const TODO: ExportData = {
  profile: [['Cinta', 'Azul']],
  gym: [{ performed_at: at('2026-12-10'), duration_min: 60, session_rpe: 8, gym_exercises: [
    { position: 1, exercise_id: 'back_squat', gym_sets: [{ position: 0, reps: 5, weight: 100, unit: 'kg' }] },
    { position: 0, exercise_id: 'bench_press', gym_sets: [{ position: 1, reps: 7, weight: 80, unit: 'kg', to_failure: true, rpe: 10 }, { position: 0, reps: 8, weight: 80, unit: 'kg', rir: 2 }] },
  ] }],
  bjj: [{ performed_at: at('2026-12-09', 20), duration_min: 90, rpe: 9, kind: 'sparring', note: 'Rolas: 5.\nMe costó salir de "la montada", otra vez.' }],
  checkins: [{ day: '2026-12-10', energy: 'low' }, { day: '2026-12-11', energy: null }],
  pains: [{ joint: 'knee', level: 3, started_on: '2026-12-01', ended_on: '2026-12-08' }, { joint: 'neck', level: 1, started_on: '2026-12-12', ended_on: null }],
  days: [{ day: '2026-12-10', body: { weight_kg: 79.1, waist_cm: 84 }, food: { portions: { proteina: 3 }, water_glasses: 6 } }],
  routines: [{ name: 'Mi día A', exercises: [{ exercise_id: 'bench_press', sets: [{ reps: 8 }] }] }],
  said: [{ at: at('2026-12-10', 19), how: 'Voz', text: 'hice banca' }, { at: at('2026-12-11', 7), how: 'Entrenador', text: '=HYPERLINK("http://mal","x")' }],
};

describe('tus datos en un archivo', () => {
  const rows = leer(exportCsv(TODO));

  it('cada renglón tiene todas las columnas, también con comas, comillas y saltos de línea', () => {
    expect(rows[0]).toEqual([...EXPORT_COLUMNS]);
    expect(rows.every((r) => r.length === EXPORT_COLUMNS.length)).toBe(true);
    expect(rows.find((r) => r[2] === 'Jiu jitsu')!.at(-1)).toBe('Rolas: 5.\nMe costó salir de "la montada", otra vez.');
  });

  it('una fila por serie, en su orden, con el nombre y no el id', () => {
    const gym = rows.filter((r) => r[2] === 'Gym').map((r) => [r[3], r[4], r[5], r[6], r[7], r[9], r[10], r[12]]);
    expect(gym).toEqual([
      ['Press banca', '1', '8', '80', 'kg', '8', '2', ''],
      ['Press banca', '2', '7', '80', 'kg', '10', '', 'Al fallo'],
      ['Sentadilla con barra', '1', '5', '100', 'kg', '8', '', ''],
    ]);
  });

  it('lleva todo lo que anotaste: nada se queda sin su fila', () => {
    expect([...new Set(rows.slice(1).map((r) => r[2]))].sort()).toEqual(['Al entrenador', 'Comida', 'Cuerpo', 'Cómo llegas', 'Dolor', 'Gym', 'Jiu jitsu', 'Lo que contaste', 'Tu perfil', 'Tu rutina']);
    expect(rows.filter((r) => r[2] === 'Dolor').map((r) => r.at(-1))).toEqual(['Fuerte. Hasta el 2026-12-08', 'Molestia. Sigue']);
  });

  it('un ejercicio sin series no desaparece, y el calentamiento se distingue', () => {
    const gym = [{ performed_at: at('2026-12-10'), duration_min: null, session_rpe: 8, gym_exercises: [
      { position: 0, exercise_id: 'bench_press', gym_sets: [] },
      { position: 1, exercise_id: 'back_squat', gym_sets: [{ position: 0, reps: 10, weight: 40, unit: 'kg' as const, set_type: 'warmup' }, { position: 1, reps: 5, weight: 100, unit: 'kg' as const }] },
    ] }];
    expect(leer(exportCsv({ ...EMPTY, gym })).slice(1).map((r) => [r[3], r[4], r[9], r[12]])).toEqual([
      ['Press banca', '', '8', 'Sin series anotadas'],
      ['Sentadilla con barra', '1', '', 'Calentamiento'],
      ['Sentadilla con barra', '2', '8', ''],
    ]);
  });
  it('del más viejo al más nuevo', () => {
    const days = rows.slice(1).map((r) => r[0]!).filter(Boolean);
    expect(days).toEqual([...days].sort());
  });

  it.each(['=1+1', '+52 55', '-5', '@algo', '\t=1', ' =1'])('un texto que parece fórmula no se ejecuta: %j', (t) => expect(csvCell(t).replace(/^"/, '')[0]).toBe("'"));
  it('los números quedan como números, y uno roto no ensucia', () => expect([csvCell(-3.5), csvCell(0), csvCell(NaN), csvCell(null)]).toEqual(['-3.5', '0', '', '']));
  it('sin nada anotado, solo los títulos', () => expect(leer(exportCsv(EMPTY))).toHaveLength(1));
  it('lo que se guarde con más campos no se cuela', () => {
    const con = { ...TODO, gym: TODO.gym.map((g) => ({ ...g, id: 'ID-SECRETO', user_id: 'USUARIO' })), said: TODO.said.map((s) => ({ ...s, raw_json: 'CRUDO', storage_path: 'RUTA' })) };
    expect(exportCsv(con)).not.toMatch(/SECRETO|USUARIO|CRUDO|RUTA/);
  });
});
