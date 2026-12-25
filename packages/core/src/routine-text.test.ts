import { describe, expect, it } from 'vitest';

import { matchExercise, readRoutineText } from './routine-text';

const COACH = `Día 1 - Pecho y tríceps
1. Press banca 4x8-10 80kg
2. Press inclinado mancuernas 3x10
- Aperturas: 3 series de 12
• Fondos 3 x al fallo
Plancha 3 x 30 s

Día 2: Espalda
Dominadas 4x6
Remo con barra 4 x 8 @ 60
Curl martillo 3x12 c/u (14 kg)`;

describe('readRoutineText: la rutina de tu entrenador', () => {
  const [a, b, ...rest] = readRoutineText(COACH);

  it('un encabezado abre cada día y cada ejercicio entra en el suyo', () => {
    expect(rest).toHaveLength(0);
    expect(a!.name).toBe('Día 1 - Pecho y tríceps');
    expect(b!.name).toBe('Día 2: Espalda');
    expect(a!.lines.map((l) => l.exercise_id)).toEqual(['bench_press', 'incline_dumbbell_press', 'chest_fly', 'dips', 'plank']);
    expect(b!.lines.map((l) => l.exercise_id)).toEqual(['pull_up', 'barbell_row', 'hammer_curl']);
  });

  it('las series: cuántas, a cuántas (lo bajo de un rango), el peso y los segundos', () => {
    expect(a!.lines[0]!.sets).toEqual(Array(4).fill({ reps: 8, weight: 80, unit: 'kg' }));
    expect(a!.lines[1]!.sets).toEqual(Array(3).fill({ reps: 10 }));
    expect(a!.lines[2]!.sets).toEqual(Array(3).fill({ reps: 12 }));
    expect(a!.lines[3]!.sets).toEqual(Array(3).fill({ to_failure: true }));
    expect(a!.lines[4]!.sets).toEqual(Array(3).fill({ duration_s: 30 }));
    expect(b!.lines[1]!.sets).toEqual(Array(4).fill({ reps: 8, weight: 60, unit: 'kg' }));
    expect(b!.lines[2]!.sets).toEqual(Array(3).fill({ reps: 12, weight: 14, unit: 'kg' }));
  });

  it('dice qué fue un parecido y qué fue exacto', () => {
    expect(a!.lines[0]!.guess).toBe(false);
    expect(a!.lines[1]!.guess).toBe(false);
    expect(b!.lines[2]!.name).toBe('Curl martillo c/u');
  });

  it('sin encabezados es una sola rutina; un título suelto también abre una', () => {
    const one = readRoutineText('Sentadilla 5x5 100 kg\nPeso muerto rumano 3x10');
    expect(one).toHaveLength(1);
    expect(one[0]!.name).toBe('Rutina 1');
    const titled = readRoutineText('Pierna A\nSentadilla 5x5\nPrensa 3x12');
    expect(titled.map((r) => r.name)).toEqual(['Pierna A']);
    expect(titled[0]!.lines.map((l) => l.exercise_id)).toEqual(['back_squat', 'leg_press']);
  });

  it('lo que tiene series pero no se reconoce entra sin ejercicio, para elegirlo; el resto se ignora', () => {
    const [r] = readRoutineText('Lunes\nMáquina rara del gym 3x15\nCalentamiento 10 min caminadora\nDescanso 90 segundos entre series\nSentadilla');
    expect(r!.lines).toHaveLength(2);
    expect(r!.lines[0]).toMatchObject({ exercise_id: null, name: 'Máquina rara del gym', sets: Array(3).fill({ reps: 15 }) });
    // Solo el nombre: tres de diez.
    expect(r!.lines[1]).toMatchObject({ exercise_id: 'back_squat', sets: Array(3).fill({ reps: 10 }) });
  });

  it('libras, «4 series de 8», rangos con «a» y minutos', () => {
    const [r] = readRoutineText('Press militar 4 series de 8 a 10 95 lb\nCaminata del granjero 3x1 min');
    expect(r!.lines[0]!.sets).toEqual(Array(4).fill({ reps: 8, weight: 95, unit: 'lb' }));
    expect(r!.lines[1]).toMatchObject({ exercise_id: 'farmer_walk', sets: Array(3).fill({ duration_s: 60 }) });
  });

  it('texto vacío o sin ejercicios: nada', () => {
    expect(readRoutineText('')).toEqual([]);
    expect(readRoutineText('Hola coach\n\nNos vemos el lunes')).toEqual([]);
  });

  it('nunca más de diez series por ejercicio', () => {
    expect(readRoutineText('Sentadilla 50x5')[0]!.lines[0]!.sets).toHaveLength(10);
  });
});

describe('matchExercise', () => {
  it('el nombre o un alias tal cual, en cualquier orden y en plural', () => {
    expect(matchExercise('press banca')).toEqual({ id: 'bench_press', guess: false });
    expect(matchExercise('Dominadas')).toEqual({ id: 'pull_up', guess: false });
  });

  it('nada parecido: null', () => {
    expect(matchExercise('zzz qqq')).toBeNull();
    expect(matchExercise('')).toBeNull();
  });
});

describe('lo que acompaña al nombre no lo confunde', () => {
  const ids = (text: string) => readRoutineText(text)[0]!.lines.map((l) => l.exercise_id);

  it('«por pierna», «c/brazo», notas entre paréntesis, descanso, RIR y tempo', () => {
    expect(ids('Zancadas 3x10 por pierna')).toEqual(['lunge']);
    expect(ids('Remo con mancuerna 3x12 c/brazo')).toEqual(['dumbbell_row']);
    expect(ids('Press banca 4x8 (lento al bajar) descanso 90s RIR 2')).toEqual(['bench_press']);
    expect(ids('Sentadilla goblet 3x12 tempo 3-1-1')).toEqual(['goblet_squat']);
  });

  it('«sentadilla libre» es con barra, no sin peso', () => {
    expect(ids('Sentadilla libre 5x5 100kg')).toEqual(['back_squat']);
    expect(ids('Sentadillas libres 4x8')).toEqual(['back_squat']);
  });

  it('«alterno» es con mancuernas, y un alias que lo trae se respeta', () => {
    expect(matchExercise('Curl alterno')).toEqual({ id: 'dumbbell_curl', guess: false });
    expect(matchExercise('Curl alternado')).toEqual({ id: 'dumbbell_curl', guess: false });
    expect(matchExercise('Remo alterno')).toEqual({ id: 'dumbbell_row', guess: false });
    expect(matchExercise('Curl martillo alterno')).toEqual({ id: 'hammer_curl', guess: false });
  });

  it('una rutina típica de entrenador, entera', () => {
    const r = readRoutineText(`DIA 2 ESPALDA/BICEPS
- Dominadas 4 series de 8
- Remo con barra 4 x 10
- Curl con barra Z 3x10
- Curl martillo 3x12
- Face pull 3x15`);
    expect(r).toHaveLength(1);
    expect(r[0]!.name).toBe('DIA 2 ESPALDA/BICEPS');
    expect(r[0]!.lines.map((l) => l.exercise_id)).toEqual(['pull_up', 'barbell_row', 'ez_bar_curl', 'hammer_curl', 'face_pull']);
    expect(r[0]!.lines.every((l) => !l.guess)).toBe(true);
  });
});

describe('copiada de Notion o de una tabla', () => {
  const short = (text: string, unit: 'kg' | 'lb' = 'kg') => readRoutineText(text, { unit }).map((r) => [r.name, ...r.lines.map((l) => `${l.exercise_id} ${l.sets.length}x${l.sets[0]!.reps ?? `${l.sets[0]!.duration_s}s`}${l.sets[0]!.weight ? ` ${l.sets[0]!.weight}${l.sets[0]!.unit}` : ''}`)]);

  it('títulos, casillas, negritas y citas', () => {
    expect(short('# Gym\n## Push 1\n- [ ] **Press banca** 4x8 80kg\n- [x] Aperturas: 3 series de 12\n---\n> Descansar 2 min\n### Pierna\n1. Sentadilla 5x5 100 kg')).toEqual([
      ['Push 1', 'bench_press 4x8 80kg', 'chest_fly 3x12'],
      ['Pierna', 'back_squat 5x5 100kg'],
    ]);
  });
  it('una tabla con sus columnas en cualquier orden, también por tabuladores o con comas', () => {
    const want = [['Empuje', 'bench_press 4x8 80kg', 'plank 3x30s']];
    expect(short('## Empuje\n| Ejercicio | Series | Reps | Peso |\n| --- | :-: | --- | --- |\n| Press banca | 4 | 8-10 | 80 |\n| Plancha | 3 | 30 s | |')).toEqual(want);
    expect(short('Empuje:\nPeso\tEjercicio\tReps\tSeries\n80\tPress banca\t8\t4 series\n\tPlancha\t30 s\t3')).toEqual(want);
    expect(short('Empuje:\nNombre,Series,Repeticiones,Peso\nPress banca,4,8,"80"\nPlancha,3,30 s,')).toEqual(want);
  });
  it('la columna de peso dice su unidad; si no, va la tuya', () => {
    expect(short('Ejercicio\tSeries\tReps\tPeso (lb)\nPress banca\t4\t8\t135')[0]![1]).toBe('bench_press 4x8 135lb');
    expect(short('Ejercicio\tSeries\tReps\tPeso\nPress banca\t4\t8\t135', 'lb')[0]![1]).toBe('bench_press 4x8 135lb');
  });
  it('una columna de día abre una rutina por día', () => {
    expect(short('| Día | Ejercicio | Series | Reps |\n|---|---|---|---|\n| Lunes | Press banca | 4 | 8 |\n| Lunes | Fondos | 3 | 10 |\n| Miércoles | Sentadilla | 5 | 5 |')).toEqual([
      ['Lunes', 'bench_press 4x8', 'dips 3x10'],
      ['Miércoles', 'back_squat 5x5'],
    ]);
  });
  it('el ejercicio en un renglón y sus series en el de abajo', () => {
    expect(short('Push:\n### Press banca\n4x8 80kg\nFondos\n3x10')).toEqual([['Push', 'bench_press 4x8 80kg', 'dips 3x10']]);
  });
  it('una frase con comas no es una tabla', () => {
    expect(short('Press banca, 4x8, 80 kg')).toEqual([['Rutina 1', 'bench_press 4x8 80kg']]);
  });
});

describe('compartir solo el equipo no es parecerse', () => {
  it('queda sin reconocer, para que lo elijas', () => {
    for (const name of ['Máquina rara', 'Polea inventada', 'Barra misteriosa']) expect(matchExercise(name), name).toBeNull();
    expect(matchExercise('Remo en máquina')?.id).toBeTruthy();
  });
});

describe('como se escriben de verdad las rutinas largas', () => {
  const one = (text: string) => readRoutineText(text)[0]!.lines[0]!;
  it('el ejercicio es la primera palabra, no el equipo ni la zona', () => {
    expect(matchExercise('Plancha con peso')?.id).toBe('plank');
    expect(matchExercise('Remo en máquina con apoyo de pecho')?.id).toBe('chest_supported_row');
    expect(matchExercise('Press militar sentado con mancuernas')?.id).toBe('dumbbell_shoulder_press');
    expect(matchExercise('Press militar sentado con barra')?.id).toBe('overhead_press');
    expect(matchExercise('Tibialis Raises')?.id).toBe('tibialis_raise');
  });
  it('lo que va después de la raya es una nota, salvo que sea el peso', () => {
    expect(one('2. Prensa de piernas · 4 x 8 — no despegues la cadera')).toMatchObject({ exercise_id: 'leg_press', name: 'Prensa de piernas' });
    expect(one('Press banca 4x8 - 80 kg').sets[0]).toEqual({ reps: 8, weight: 80, unit: 'kg' });
  });
  it('los metros no son repeticiones, y «máximas» es al fallo', () => {
    expect(one('Empuje de trineo · 3 x 20 m').sets).toEqual([{ reps: 1 }, { reps: 1 }, { reps: 1 }]);
    expect(one('Dominadas · 4 x máximas').sets[0]).toEqual({ to_failure: true });
  });
  it('el nombre entre paréntesis también cuenta', () => {
    expect(one('Giro de tronco (pallof press) · 3 x 12')).toMatchObject({ exercise_id: 'pallof_press', guess: true });
  });
  it('«A3 · Pierna» es el nombre, y «Prescripción» no lo cambia', () => {
    expect(readRoutineText('A3 · Pierna\n\n## Prescripción\nHip Thrust · 4 x 10').map((r) => r.name)).toEqual(['A3 Pierna']);
  });
  it('las tablas vacías para llenar cargas no son otra rutina', () => {
    const r = readRoutineText('# Pierna\n## 2\\. Prensa de piernas · 4 x 8\nSerie\tPeso\tReps\n1\t\t\n2\t\t\n## 3B. Hip Thrust · 4 x 10\nBaja lento.');
    expect(r.map((x) => [x.name, ...x.lines.map((l) => l.exercise_id)])).toEqual([['Pierna', 'leg_press', 'hip_thrust']]);
  });
});
