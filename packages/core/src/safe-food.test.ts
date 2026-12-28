// Peso y comida seguros (decisión 0084). Los números van escritos aquí, no leídos del código: si alguien los afloja allá, esto truena.
import { describe, expect, it } from 'vitest';

import { asksBornYear, bmiOf, currentTrend, cutCheck, divisionById, EMPTY_ATHLETE, loseCheck, lowestNow, oddWeight, splitWeighIns, weeklyRate, weighInsOf, weightTrend, type AthleteProfile, type Sex, type WeighIn } from './athlete';
import { addDays } from './dates';
import { dayEnergy, dayTargets, learnedEnergy, learnedLine, macrosOf, portionsFor, restingEnergy, waterGlasses, type DayTraining } from './nutrition';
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

/** Pesajes por cuántos días hace: [días, kg, confirmado]. */
const weighed = (...l: [number, number, boolean?][]) => weightTrend(l.map(([ago, kg, sure]) => ({ day: addDays(TODAY, -ago), kg, ...(sure ? { sure } : {}) })), TODAY);

describe('sin un peso reciente no se quita comida', () => {
  const bajar = who({ sex: 'female', height_cm: 165, weight_goal: 'lose' });
  const food = (p: AthleteProfile, trend: ReturnType<typeof weighed>, tournamentOn: string | null = null) => foodPlan({ profile: p, trend, today: TODAY, training: [], tournamentOn })!;

  it.each([15, 30, 60, 300, 380])('último pesaje hace %i días: come lo que gasta y se le pide pesarse', (ago) => {
    for (const kg of [56, 70, 95]) {
      const f = food(bajar, weighed([ago, kg]));
      expect(f.targets.kcal).toBeGreaterThanOrEqual(dayEnergy(kg, bajar, TODAY, []) - 5);
      expect(f.notes[0]).toMatch(/dos semanas que no te pesas/);
    }
  });

  it('con torneo tampoco, ni se le dice que ya da el peso', () => {
    for (const kg of [70, 80]) {
      const p = who({ sex: 'male', height_cm: 175, division: 'nogi_m_ligero' });
      const f = food(p, weighed([30, kg]), addDays(TODAY, 90));
      expect(f.camp).toMatchObject({ status: 'stale', deficit: 0 });
      expect(f.targets.kcal).toBeGreaterThanOrEqual(dayEnergy(kg, p, TODAY, []) - 5);
      expect(weighInLines(f.camp!, { unit: 'kg', tournamentOn: addDays(TODAY, 90), today: TODAY, ruleset: 'nogi' }).join(' ')).not.toMatch(/Ya das|tranquilo|te faltan/i);
    }
  });

  it('a los 14 días todavía cuenta', () => {
    expect(food(bajar, weighed([14, 70])).targets.kcal).toBeLessThan(dayEnergy(70, bajar, TODAY, []) * 0.85);
  });

  it('come justo la meta y se pesa solo cada dos semanas: nunca cruza a bajo peso', () => {
    for (const [sex, cm, from] of [['female', 165, 52], ['female', 165, 51], ['male', 175, 58], ['female', 150, 44], [null, 190, 72]] as const) {
      const p = who({ sex, height_cm: cm, weight_goal: 'lose' });
      let kg = from;
      let at = from;
      for (let day = 0; day < 365; day++) {
        if (day % 14 === 0) at = kg;
        kg += (food(p, weighed([day % 14, at])).targets.kcal - dayEnergy(kg, p, TODAY, [])) / 7700;
        expect(bmiOf(kg, cm), `${sex} ${cm} cm desde ${from} kg, día ${day}`).toBeGreaterThanOrEqual(18.5);
      }
    }
  });

  it('cerca del bajo peso ya no baja, y se le dice sin decirle que está bajo', () => {
    const f = food(bajar, weighed([0, 51.3]));
    expect(f.targets.kcal).toBeGreaterThanOrEqual(dayEnergy(51.3, bajar, TODAY, []) - 5);
    expect(f.notes[0]).toMatch(/cerca de lo menos que conviene/);
    expect(cutCheck(bajar, TODAY, weighed([0, 53]))).toBe('yes');
  });

  it('quien no quiere bajar también se entera de que su peso es viejo', () => {
    expect(food({ ...bajar, weight_goal: 'keep' }, weighed([46, 60])).notes[0]).toMatch(/último peso ya tiene tiempo/);
    expect(food({ ...bajar, weight_goal: 'keep' }, weighed([10, 60])).notes).toEqual([]);
  });
});

describe('un cambio confirmado es tu peso', () => {
  it('un menor que creció come para lo que pesa hoy', () => {
    const p = who({ sex: 'male', height_cm: 168, born_year: 2011 });
    const training: DayTraining[] = [{ kind: 'bjj', minutes: 90 }];
    for (const trend of [weighed([365, 45], [0, 60, true]), weighed([365, 30], [0, 60, true]), weighed([365, 45], [1, 60], [0, 60.2])]) {
      expect(currentTrend(trend)!).toBeCloseTo(60, 0);
      expect(foodPlan({ profile: p, trend, today: TODAY, training, tournamentOn: null })!.targets.kcal).toBeGreaterThanOrEqual(dayEnergy(60, p, TODAY, training) - 5);
    }
  });

  it('subió o bajó mucho: el plan del torneo habla del peso de hoy', () => {
    const p = who({ sex: 'male', height_cm: 180, division: 'nogi_m_ligero' });
    const plan = (trend: ReturnType<typeof weighed>) => weighInPlan({ profile: p, trend, tournamentOn: addDays(TODAY, 60), today: TODAY, energy: 2600 })!;
    expect(plan(weighed([365, 60], [0, 85, true]))).toMatchObject({ toLose: 11.5, status: 'unsafe' });
    expect(plan(weighed([365, 95], [0, 70, true]))).toMatchObject({ toLose: 0, status: 'made' });
  });

  it('un salto no es un ritmo, ni enseña cuánto gastas', () => {
    const trend = weighed([10, 60], [9, 60], [8, 60], [7, 60], [2, 85, true], [1, 85], [0, 85]);
    expect(weeklyRate(trend)).toBeNull();
    const days = Array.from({ length: 21 }, (_, i) => ({ day: addDays(TODAY, -i), food: { portions: { proteina: 8, cereales: 8, frutas: 3 } } }));
    expect(learnedEnergy(days, trend, TODAY)).toBeNull();
  });

  it('quien se pesa cada semana no va kilos atrás', () => {
    const trend = weighed(...Array.from({ length: 17 }, (_, i): [number, number] => [(16 - i) * 7, 76.5 - i * 0.3]));
    expect(Math.abs(currentTrend(trend)! - 71.7)).toBeLessThan(0.4);
  });

  it('diario, un día alto sigue sin mover la tendencia', () => {
    expect(currentTrend(weighed([3, 80], [2, 80], [1, 80], [0, 82.5]))).toBe(80.25);
  });
});

describe('el plan del torneo promete lo que da', () => {
  it('poco que bajar en mucho tiempo: algo se quita, y no dice «0 kg por semana»', () => {
    const p = who({ sex: 'male', height_cm: 178, division: 'nogi_m_ligero' });
    const f = foodPlan({ profile: p, trend: flat(74.5), today: TODAY, training: [], tournamentOn: addDays(TODAY, 170) })!;
    expect(f.camp!.deficit).toBeGreaterThan(0);
    for (const unit of ['kg', 'lb'] as const) expect(weighInLines(f.camp!, { unit, tournamentOn: addDays(TODAY, 170), today: TODAY, ruleset: 'nogi' })[0]).not.toMatch(/: 0 /);
  });

  it('si dice que se puede, comiendo lo que pide se llega (a lo más, medio kilo)', () => {
    let seen = 0;
    for (const sex of SEXES)
      for (const height_cm of range(150, 190, 10))
        for (const kg of range(45, 125, 5))
          for (const lose of [1, 2, 3, 5, 8])
            for (const days of [21, 35, 60, 90, 150]) {
              const p = who({ sex, height_cm, division: 'custom', custom_limit_kg: kg - lose, custom_ruleset: 'nogi' });
              const f = foodPlan({ profile: p, trend: flat(kg, 1), today: TODAY, training: [], tournamentOn: addDays(TODAY, days) })!;
              if (!['easy', 'tight'].includes(f.camp!.status)) continue;
              seen++;
              const lost = ((dayEnergy(kg, p, TODAY, []) - f.targets.kcal) * (days - 7)) / 7700;
              // 5 kcal de redondeo al día.
              expect(lose - lost, `${sex} ${height_cm} cm, ${kg} kg, ${lose} kg en ${days} días`).toBeLessThanOrEqual(0.5 + ((days - 7) * 10) / 7700);
            }
    expect(seen).toBeGreaterThan(500);
  });
});
