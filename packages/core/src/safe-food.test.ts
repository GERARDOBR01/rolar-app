// Peso y comida seguros (decisión 0084). Los números van escritos aquí, no leídos del código: si alguien los afloja allá, esto truena.
import { describe, expect, it } from 'vitest';

import { asksBornYear, bmiOf, divisionById, EMPTY_ATHLETE, loseCheck, lowestNow, oddWeight, splitWeighIns, weighInsOf, weightTrend, type AthleteProfile, type Sex, type WeighIn } from './athlete';
import { addDays } from './dates';
import { dayEnergy, dayTargets, learnedLine, macrosOf, portionsFor, restingEnergy, waterGlasses, type DayTraining } from './nutrition';
import { foodPlan, weighInLines, weighInPlan } from './weigh-in';

const TODAY = '2026-12-27';
const flat = (kg: number, n = 21) => weightTrend(Array.from({ length: n }, (_, i) => ({ day: addDays(TODAY, i - n + 1), kg })), TODAY);
const who = (p: Partial<AthleteProfile>): AthleteProfile => ({ ...EMPTY_ATHLETE, born_year: 1995, ...p });
const DAYS: DayTraining[][] = [[], [{ kind: 'gym', minutes: 60 }], [{ kind: 'gym', minutes: 60 }, { kind: 'bjj', minutes: 90 }]];
const SEXES: (Sex | null)[] = ['male', 'female', null];
const range = (a: number, b: number, step: number) => Array.from({ length: Math.floor((b - a) / step) + 1 }, (_, i) => a + i * step);

describe('nadie con bajo peso baja', () => {
  const ella = who({ sex: 'female', height_cm: 180, division: 'nogi_f_gallo' });
  const tournamentOn = '2027-05-01';
  const say = (p: AthleteProfile, kg: number) => {
    const plan = weighInPlan({ profile: p, trend: flat(kg), tournamentOn, today: TODAY, energy: dayEnergy(kg, p, TODAY, []) })!;
    return { plan, text: weighInLines(plan, { unit: 'kg', tournamentOn, today: TODAY, ruleset: 'nogi' }).join(' ') };
  };

  it('180 cm y 50 kg para gallo: sin plan, con otra categoría y con quién hablarlo', () => {
    const { plan, text } = say(ella, 50);
    expect(plan).toMatchObject({ status: 'low', deficit: 0 });
    expect(text).toMatch(/bajo para tu altura/);
    expect(text).toMatch(/Ve en pluma ligero/);
    expect(text).toMatch(/médico o un nutriólogo/);
    expect(text).not.toMatch(/te faltan|tranquilo|por semana|[¡!]/i);
    const food = foodPlan({ profile: ella, trend: flat(50), today: TODAY, training: [], tournamentOn })!;
    expect(food.targets.kcal).toBeGreaterThanOrEqual(dayEnergy(50, ella, TODAY, []) - 5);
    expect(food.notes[0]).toMatch(/bajo para tu altura/);
  });

  it('su peso de hoy está bien pero la meta no: tampoco', () => {
    const { plan, text } = say(ella, 62);
    expect(plan).toMatchObject({ status: 'low', deficit: 0, low: false });
    expect(text).toMatch(/Esa categoría te dejaría con un peso bajo/);
  });

  it('ya da el peso, pero está bajo: se le dice', () => {
    expect(say(ella, 46).text).toMatch(/Ya das el peso.*bajo para tu altura/);
  });

  it('con «Bajar» y sin torneo, come para mantener y se le dice por qué', () => {
    const p = who({ sex: 'female', height_cm: 180, weight_goal: 'lose' });
    const args = { trend: flat(50), today: TODAY, training: [], tournamentOn: null };
    const food = foodPlan({ ...args, profile: p })!;
    expect(food.targets).toEqual(foodPlan({ ...args, profile: { ...p, weight_goal: 'keep' } })!.targets);
    expect(food.notes[0]).toMatch(/bajo para tu altura/);
  });

  it('sin altura no se baja: se pide', () => {
    const p = who({ sex: 'male', division: 'nogi_m_ligero', weight_goal: 'lose' });
    expect(say(p, 76).plan).toMatchObject({ status: 'height', deficit: 0 });
    expect(say(p, 76).text).toMatch(/falta tu altura/);
    const food = foodPlan({ profile: p, trend: flat(76), today: TODAY, training: [], tournamentOn: null })!;
    expect(food.targets.kcal).toBeGreaterThanOrEqual(dayEnergy(76, p, TODAY, []) - 5);
    expect(food.notes[0]).toMatch(/tu altura/);
  });

  it('un menor sigue como menor, aunque falte su altura', () => {
    expect(loseCheck({ born_year: 2010, height_cm: null }, TODAY, 40)).toBe('minor');
    expect(loseCheck({ born_year: null, height_cm: null }, TODAY, 40)).toBe('unknown');
  });

  it('quien baja rápido: cuenta su último pesaje, no la tendencia que va atrás', () => {
    const p = who({ sex: 'female', height_cm: 170, weight_goal: 'lose' });
    const trend = weightTrend(Array.from({ length: 10 }, (_, i) => ({ day: addDays(TODAY, i - 9), kg: 57 - i * 0.5 })), TODAY);
    expect(bmiOf(trend.at(-1)!.trend, 170)).toBeGreaterThan(18.5);
    expect(lowestNow(trend)).toBe(52.5);
    expect(foodPlan({ profile: p, trend, today: TODAY, training: [], tournamentOn: null })!.notes[0]).toMatch(/bajo para tu altura/);
  });

  it('un IMC alto por músculo no quita el plan: 94 kg y 178 cm baja 20 %', () => {
    const p = who({ sex: 'male', height_cm: 178, weight_goal: 'lose' });
    expect(dayTargets({ kg: 94, profile: p, today: TODAY, training: [] })).toMatchObject({ kcal: 2060, protein: 206 });
    expect(loseCheck(p, TODAY, 110)).toBe('yes');
  });
});

describe('cuánto se quita', () => {
  const p = who({ sex: 'male', height_cm: 178, weight_goal: 'lose' });
  it('«Bajar» quita 20 %, no más', () => {
    // Reposo 1,763 × 1.35 = 2,379; menos 20 %, 1,904.
    expect(dayTargets({ kg: 80, profile: p, today: TODAY, training: [] }).kcal).toBe(1900);
  });

  it('en todo cuerpo adulto: nunca más de 20 % con «Bajar» ni de 25 % con torneo, y nada con bajo peso', () => {
    const bad: string[] = [];
    let cut = 0;
    for (const kg of range(40, 160, 5)) for (const h of range(150, 200, 10)) for (const sex of SEXES) for (const training of DAYS) {
      const profile = { ...p, sex, height_cm: h };
      const spend = dayEnergy(kg, profile, TODAY, training);
      const lose = dayTargets({ kg, profile, today: TODAY, training }).kcal;
      if (lose < spend * 0.8 - 5) bad.push(`${kg} kg ${h} cm: ${lose} de ${spend}`);
      if (lose < spend - 10) cut++;
      for (const limit of [kg - 1, kg - 3, kg - 6]) {
        const q = { ...profile, division: 'custom', custom_limit_kg: limit, custom_ruleset: 'nogi' as const };
        const food = foodPlan({ profile: q, trend: flat(kg, 2), today: TODAY, training, tournamentOn: addDays(TODAY, 90) })!;
        const under = Math.min(4500, spend) - food.targets.kcal;
        if (under > spend * 0.25 + 10) bad.push(`torneo ${kg}→${limit} kg ${h} cm: ${food.targets.kcal} de ${spend}`);
        if (under > 10 && bmiOf(limit, h) < 18.5) bad.push(`bajo peso ${kg}→${limit} kg ${h} cm: ${food.targets.kcal} de ${spend}`);
      }
    }
    expect(bad.slice(0, 5)).toEqual([]);
    expect(cut).toBeGreaterThan(500);
  });

  it('si con el piso no alcanza para llegar, no se promete', () => {
    const p2 = who({ born_year: 1956, sex: 'female', height_cm: 150, division: 'custom', custom_limit_kg: 45, custom_ruleset: 'nogi' });
    const plan = weighInPlan({ profile: p2, trend: flat(50), tournamentOn: addDays(TODAY, 120), today: TODAY, energy: 1250 })!;
    expect(plan).toMatchObject({ status: 'unsafe', deficit: 0 });
  });
});

describe('el piso', () => {
  it.each([
    ['41 kg sin altura', 41, who({ weight_goal: 'lose' }), 1500],
    ['70 años, 50 kg, 150 cm', 50, who({ born_year: 1956, height_cm: 150, weight_goal: 'lose' }), 1500],
    ['la misma, mujer', 50, who({ born_year: 1956, height_cm: 150, sex: 'female', weight_goal: 'lose' }), 1200],
  ] as const)('%s', (_, kg, profile, floor) => {
    expect(dayTargets({ kg, profile, today: TODAY, training: [] }).kcal).toBeGreaterThanOrEqual(floor);
  });

  it('si el piso deja casi sin déficit, lo dice; si no, no', () => {
    const args = { today: TODAY, training: [], tournamentOn: null };
    const small = who({ born_year: 1956, height_cm: 150, sex: 'female', weight_goal: 'lose' });
    expect(foodPlan({ ...args, profile: small, trend: flat(50) })!.notes.join(' ')).toMatch(/lo menos que te conviene comer/);
    expect(foodPlan({ ...args, profile: who({ sex: 'male', height_cm: 178, weight_goal: 'lose' }), trend: flat(80) })!.notes).toEqual([]);
  });

  it('lo que entrenas siempre se come: el piso sube con el entreno', () => {
    const p = who({ height_cm: 150, sex: 'female', born_year: 1956, weight_goal: 'lose' });
    const at = (training: DayTraining[]) => dayTargets({ kg: 50, profile: p, today: TODAY, training }).kcal;
    expect(at([{ kind: 'bjj', minutes: 90 }]) - at([])).toBeGreaterThanOrEqual(440);
  });
});

describe('todos los cuerpos', () => {
  it('de 35 a 250 kg, de 130 a 210 cm (o sin decir) y de 18 a 90 años: sin déficit con bajo peso, sobre el piso y con metas que se completan', () => {
    const bad: string[] = [];
    for (const kg of range(35, 250, 2.5)) for (const h of [null, ...range(130, 210, 5)]) for (const age of range(18, 90, 6)) for (const sex of SEXES)
      for (const training of DAYS) for (const weight_goal of ['keep', 'lose', 'gain'] as const) {
        const profile = who({ born_year: 2026 - age, height_cm: h, sex, weight_goal });
        const t = dayTargets({ kg, profile, today: TODAY, training });
        const id = `${kg} kg, ${h} cm, ${age} años, ${sex}, ${weight_goal}, ${training.length}: ${JSON.stringify(t)}`;
        const spend = Math.min(4500, dayEnergy(kg, profile, TODAY, training));
        const low = h !== null && kg / (h / 100) ** 2 < 18.5;
        if ((low || h === null || age === 18) && t.kcal < spend - 5) bad.push(`déficit: ${id}`);
        if (t.kcal < (sex === 'female' ? 1200 : 1500) || t.kcal < restingEnergy(kg, profile, TODAY)) bad.push(`piso: ${id}`);
        if (t.kcal > 4500 || t.protein > 250) bad.push(`tope: ${id}`);
        const water = waterGlasses(kg, training, h);
        if (water > 16 || water < 4) bad.push(`agua ${water}: ${id}`);
        // En pantalla, cada grupo llega a 30.
        const portions = portionsFor(t);
        const got = macrosOf(portions);
        if (Math.max(...Object.values(portions)) > 30) bad.push(`porciones ${JSON.stringify(portions)}: ${id}`);
        if (Math.abs(got.kcal - t.kcal) > t.kcal * 0.08 || got.protein < t.protein * 0.9) bad.push(`no se completa ${JSON.stringify(got)}: ${id}`);
      }
    expect(bad.slice(0, 5)).toEqual([]);
  });

  it('245 kg: metas de una persona, y dice que ahí llega la cuenta', () => {
    const profile = who({ sex: 'male', height_cm: 180 });
    const food = foodPlan({ profile, trend: flat(245), today: TODAY, training: DAYS[2]!, tournamentOn: null })!;
    expect(food.targets.kcal).toBe(4500);
    expect(food.targets.protein).toBeLessThanOrEqual(250);
    expect(food.notes.join(' ')).toMatch(/nutriólogo/);
  });
});

describe('un peso raro', () => {
  const month: WeighIn[] = Array.from({ length: 20 }, (_, i) => ({ day: addDays(TODAY, i - 20), kg: 78.7 }));
  it('de 78.7 a 52 se pregunta; lo de un día normal, no', () => {
    expect(oddWeight(52, TODAY, month)).toMatchObject({ kg: 78.7 });
    expect(oddWeight(178.7, TODAY, month)).not.toBeNull();
    for (const kg of [76, 78.7, 81]) expect(oddWeight(kg, TODAY, month)).toBeNull();
    expect(oddWeight(52, TODAY, [])).toBeNull();
    expect(oddWeight(70, addDays(TODAY, 180), month)).toBeNull();
  });
  it('corregir ese mismo día no se compara consigo mismo; el primero se compara con el que sigue', () => {
    expect(oddWeight(78.5, TODAY, [...month, { day: TODAY, kg: 52, sure: true }])).toBeNull();
    expect(oddWeight(52, month[0]!.day, month)).not.toBeNull();
  });
  it('sin confirmar no mueve la tendencia; confirmado, sí', () => {
    expect(weightTrend([...month, { day: TODAY, kg: 52 }], TODAY).at(-1)).toMatchObject({ trend: 78.7, kg: null });
    expect(weightTrend([...month, { day: TODAY, kg: 52, sure: true }], TODAY).at(-1)!.trend).toBeLessThan(77);
    expect(splitWeighIns([...month, { day: TODAY, kg: 52 }]).odd).toEqual([{ day: TODAY, kg: 52 }]);
  });
  it('si el siguiente pesaje dice lo mismo, era de verdad: nadie se queda atorado', () => {
    expect(splitWeighIns([{ day: '2026-12-01', kg: 178 }, { day: '2026-12-02', kg: 78 }, { day: '2026-12-03', kg: 78.2 }]).odd).toEqual([]);
  });
  it('la confirmación se guarda con el día', () => {
    expect(weighInsOf([{ day: TODAY, body: { weight_kg: 52, weight_sure: 1 } }])).toEqual([{ day: TODAY, kg: 52, sure: true }]);
  });
});

describe('cambiar tu año', () => {
  it('solo pregunta de menor a mayor de edad', () => {
    expect(asksBornYear(2011, 1999, TODAY)).toBe(true);
    expect(asksBornYear(2011, 2010, TODAY)).toBe(false);
    expect(asksBornYear(1995, 1999, TODAY)).toBe(false);
    expect(asksBornYear(1995, 2011, TODAY)).toBe(false);
    expect(asksBornYear(null, 1995, TODAY)).toBe(false);
  });
});

describe('lo aprendido y la meta no se contradicen', () => {
  const profile = who({ sex: 'male', height_cm: 178 });
  const counted = dayEnergy(80, profile, TODAY, []);
  const line = (learned: number) => learnedLine({ learned, kg: 80, profile, today: TODAY, trainingOn: () => [] });
  it('dice la diferencia, no otro total', () => {
    expect(line(counted + 40)).toMatch(/cuadran/);
    expect(line(counted - 400)).toMatch(/unas 400 kcal menos al día.*faltó anotar/);
    expect(line(counted + 400)).toMatch(/unas 400 kcal más al día/);
    for (const d of [-400, 0, 400]) expect(line(counted + d)).not.toContain('2,');
  });
  it('compara contra los días que entrenaste, no contra el de hoy', () => {
    const bjj: DayTraining[] = [{ kind: 'bjj', minutes: 90 }];
    const avg = dayEnergy(80, profile, TODAY, bjj);
    expect(learnedLine({ learned: avg, kg: 80, profile, today: TODAY, trainingOn: () => bjj })).toMatch(/cuadran/);
  });
});

it('la categoría existe', () => expect(divisionById('nogi_f_gallo')?.limit_kg).toBe(46.5));
