import { describe, expect, it } from 'vitest';

import { draftApplyHint, draftFromRoutine, hintOf, markAllDone } from './guided';
import { buildRoutine } from './routine';
import { sheetLines } from './sheet';
import { catalogItem } from './body';
import { gym, NOW, TODAY } from './test-helpers';
import { gainedOn, HARDER, progressionFor, progressionVerb } from './training';

const reps = (n: number, k = 3) => Array.from({ length: k }, () => ({ reps: n }));
const hold = (n: number) => Array.from({ length: 3 }, () => ({ duration_s: n }));

describe('progresar sin peso (decisión 0064)', () => {
  it('si salieron todas, una rep más; fácil, dos; si una se quedó corta, nada', () => {
    expect(progressionFor(reps(10), 'push_up')).toMatchObject({ text: 'Hiciste 10 en todas: busca 11.', sets: reps(11) });
    expect(progressionFor([{ reps: 10 }, { reps: 10 }, { reps: 10, rir: 3 }], 'push_up')!.sets[0]!.reps).toBe(12);
    expect(progressionFor([{ reps: 10 }, { reps: 10 }, { reps: 8 }], 'push_up')).toBeNull();
    // Un cero anotado es lo mismo que sin peso.
    expect(progressionFor([{ reps: 8, weight: 0, unit: 'kg' }], 'pull_up')!.sets).toEqual([{ reps: 9 }]);
  });
  it('al límite espera una vez', () => {
    const limit = [{ reps: 10 }, { reps: 10, rir: 0 }];
    expect(progressionFor(limit, 'push_up')).toBeNull();
    expect(progressionFor(limit, 'push_up', reps(10, 2))).not.toBeNull();
  });
  it('con 15 toca la variante que sigue; sin variante, hasta 20', () => {
    const p = progressionFor(reps(15), 'push_up')!;
    expect(p).toMatchObject({ to: 'decline_push_up', sets: reps(8) });
    expect(progressionVerb(p)).toBe('Cambiar');
    expect(progressionFor(reps(15), 'pike_push_up')!.sets).toEqual(reps(16));
    expect(progressionFor(reps(20), 'pike_push_up')).toBeNull();
  });
  it('con liga, a las 20 toca una más dura', () => {
    expect(progressionFor(reps(21), 'band_curl')).toMatchObject({ text: 'Ya haces 21 en todas: usa una liga más dura y vuelve a 12.', sets: reps(12) });
  });
  it('aguantando, cinco segundos más hasta un minuto; el cuello, nunca', () => {
    expect(progressionFor(hold(30), 'plank')).toMatchObject({ text: 'Aguantaste 30 s en todas: busca 35.', sets: hold(35) });
    expect(progressionFor(hold(60), 'plank')).toBeNull();
    expect(progressionFor(hold(30), 'neck_isometric')).toBeNull();
  });
  it('una barra o mancuerna sin peso anotado no dice nada', () => {
    expect(progressionFor(reps(10), 'bench_press')).toBeNull();
    expect(progressionFor(reps(10), 'dumbbell_curl')).toBeNull();
  });
  it('cada variante existe y trabaja lo mismo', () => {
    for (const [easy, [hard]] of Object.entries(HARDER)) expect(catalogItem(hard)?.muscle, `${easy} ${hard}`).toBe(catalogItem(easy)?.muscle);
  });
  it('lo ganado en un día suave se queda', () => {
    expect(gainedOn(reps(10), reps(12, 2))).toEqual(reps(12));
    expect(gainedOn(reps(10), reps(10, 2))).toBeNull();
    expect(gainedOn(hold(30), [{ duration_s: 40 }])).toEqual(hold(40));
  });

  const build = (history = [gym(3, [['push_up', reps(15)]])], over = {}) =>
    buildRoutine({ focus: 'push', intensity: 'train', history, pains: [], today: TODAY, fit: { equipment: ['bodyweight'] }, ...over });
  const at = (r: ReturnType<typeof build>, id: string) => r.exercises.findIndex((e) => e.exercise_id === id);

  it('«Cambiar» pone la variante; ya empezado el ejercicio, no se ofrece', () => {
    const r = build(undefined, { size: 3 });
    const d = draftFromRoutine(r, 'x', new Date(NOW).toISOString());
    const i = at(r, 'push_up');
    const next = draftApplyHint(d, i);
    expect(next.log.exercises[i]!.exercise_id).toBe('decline_push_up');
    expect(next.log.exercises[i]!.sets.map((s) => s.reps)).toEqual([8, 8, 8]);
    expect(next.last[i]).toBeNull();
    expect(hintOf(markAllDone(d), i)).toBeNull();
  });
  it('lo que no te gusta no se ofrece', () => {
    const r = build(undefined, { exclude: new Set(['decline_push_up']) });
    expect(r.exercises[at(r, 'push_up')]!.progression).toBeNull();
  });
  it('la próxima vez ya sale la difícil, aunque la fácil la hayas hecho mil veces', () => {
    const r = build([gym(3, [['decline_push_up', reps(8)]]), ...[6, 9, 12, 15].map((n) => gym(n, [['push_up', reps(15)]]))], { size: 3 });
    expect(at(r, 'decline_push_up')).toBeGreaterThanOrEqual(0);
    expect(at(r, 'push_up')).toBe(-1);
  });
  it('lo más fácil que lo que ya haces no entra si hay otra cosa', () => {
    const r = build([gym(3, [['push_up', reps(12)]])], { size: 4 });
    expect(at(r, 'push_up')).toBeGreaterThanOrEqual(0);
    expect(at(r, 'incline_push_up')).toBe(-1);
  });
  it('la hoja no dice «0 kg», ni «pesadas» sin peso o en un día suave', () => {
    expect(sheetLines({ exercise_id: 'pull_up', sets: [{ reps: 8, weight: 0, unit: 'kg' }, { reps: 8, weight: 0, unit: 'kg' }] })).toEqual(['2 de 8']);
    const bench = { exercise_id: 'bench_press', sets: [{ reps: 8, weight: 70, unit: 'kg' as const }] };
    expect(sheetLines(bench)).toEqual(['8 con 70 kg, pesada']);
    expect(sheetLines(bench, true)).toEqual(['8 con 70 kg']);
  });
});
