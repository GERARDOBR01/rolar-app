import { describe, expect, it } from 'vitest';

import type { Activity } from './activity';
import { daysAhead, tomorrowShort, type AheadInput } from './ahead';
import { addDays, weekday } from './dates';
import { live, person } from './people';
import { scheduledBjj } from './profile';
import { recommend, type DayContext } from './recommend';

const MON = '2026-11-23';
const input = (over: Partial<DayContext> = {}, more: Partial<AheadInput> = {}): AheadInput => {
  const schedule = more.schedule === undefined ? { days: [2, 4], kind: 'mixed' as const } : more.schedule;
  const activities = over.activities ?? [];
  const ctx: DayContext = {
    now: Date.parse(`${MON}T10:00:00`), today: MON, activities, energy: null, pains: [], gymDays: [1, 3, 5],
    nextBjj: scheduledBjj(more.marked ?? null, schedule, activities, MON), ...over,
  };
  return { ctx, marked: null, schedule, todayOption: recommend(ctx)[0]!, templates: [], ...more };
};

describe('lo que viene', () => {
  it('sigue tus días: gym, jiu jitsu y descanso donde tocan, sin repetir el de ayer', () => {
    const days = daysAhead(input());
    expect(days.map((d) => d.kind)).toEqual(['bjj', 'gym', 'bjj', 'gym', 'rest', 'rest']);
    expect(days[0]).toMatchObject({ when: 'Mañana', title: 'Jiu jitsu' });
    const focus = [recommend(input().ctx)[0]!.focus, ...daysAhead(input({}, { days: 9 })).filter((d) => d.focus).map((d) => d.focus)];
    expect(new Set(focus).size).toBe(3);
    expect(focus.every((f, k) => k === 0 || f !== focus[k - 1])).toBe(true);
  });

  it('el torneo sale por su nombre y lo de antes va cuidado', () => {
    const days = daysAhead(input({ tournamentOn: addDays(MON, 6) }));
    expect(days[5]).toMatchObject({ kind: 'tournament', title: 'Tu torneo' });
    expect(days[3]!.kind).toBe('rest');
    expect(days[1]!.why).toBe('Suave: se acerca tu torneo.');
  });

  it('con rutinas en tu plan, van en su orden', () => {
    const t = (id: string, exercise_id: string) => ({ id, name: id, focus: null, exercises: [{ exercise_id, sets: [{ reps: 8 }] }], saved_at: '', in_plan: true });
    const templates = [t('A', 'bench_press'), t('B', 'back_squat'), t('C', 'pull_up')];
    const base = input({}, { templates });
    const days = daysAhead({ ...base, todayOption: { ...base.todayOption!, template: 'A' } });
    expect(days.filter((d) => d.kind === 'gym').map((d) => d.title)).toEqual(['B', 'C']);
  });

  it('no cambia lo que le das', () => {
    const activities: Activity[] = [];
    daysAhead(input({ activities }));
    expect(activities).toEqual([]);
  });

  it('un día de gym y de jiu jitsu trae los dos', () => {
    const days = daysAhead(input({ gymDays: [1, 2, 5] }));
    expect(days[0]).toMatchObject({ kind: 'gym', mat: true, why: 'Suave, y después jiu jitsu.' });
    expect(tomorrowShort(days)).toMatch(/, y jiu jitsu$/);
    expect(days[2]).toMatchObject({ kind: 'bjj' });
  });

  it('en pocas palabras', () => {
    expect(tomorrowShort(daysAhead(input()))).toBe('Jiu jitsu');
    expect(tomorrowShort([])).toBe('');
  });

  // Con gente inventada que hace justo lo que toca, lo que se dijo de mañana es lo que Hoy propone mañana.
  it('atina a mañana casi siempre cuando haces lo que toca', () => {
    let same = 0;
    let all = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const p = { ...person(seed, 60), skips: 0, away: [], pains: [], tournamentOn: null };
      const schedule = { days: p.bjjDays, kind: p.kind };
      const life = live(p, 60);
      for (let n = 20; n < 59; n++) {
        const d = life[n]!;
        const next = life[n + 1]!;
        if (p.bjjDays.includes(weekday(d.date)) || p.bjjDays.includes(weekday(next.date))) continue;
        const nextBjj = scheduledBjj(null, schedule, d.history, d.date);
        // Solo gente sin tapete ese día: `history` no trae el jiu jitsu.
        if (p.bjjDays.length) continue;
        const ctx: DayContext = { now: Date.parse(`${d.date}T10:00:00`), today: d.date, activities: d.history, nextBjj, energy: null, pains: [], gymDays: p.gymDays };
        const [a] = daysAhead({ ctx, marked: null, schedule, todayOption: d.option, templates: [], days: 1 });
        all++;
        if (a!.focus === next.option.focus) same++;
      }
    }
    expect(all).toBeGreaterThan(30);
    expect(same / all).toBeGreaterThan(0.85);
  });

  // Con el tapete tres veces por semana, pecho llegó a ser más de la mitad del gym y se repetía dos veces seguidas.
  it('reparte el gym aunque ruedes seguido', () => {
    const p = { ...person(7, 90), gymDays: [0, 1, 3, 5], bjjDays: [2, 4, 6], kind: 'sparring' as const, skips: 0, away: [], pains: [], tournamentOn: null };
    const foci = live(p, 90).flatMap((d) => (d.n >= 14 && d.option.focus ? [d.option.focus] : []));
    const share = (f: string) => foci.filter((x) => x === f).length / foci.length;
    expect(share('push')).toBeLessThan(0.55);
    expect(Math.min(share('pull'), share('legs'))).toBeGreaterThan(0.18);
    expect(foci.filter((f, k) => k > 0 && foci[k - 1] === f).length / foci.length).toBeLessThan(0.12);
  });
  // Lo que cuida «todo el cuerpo» con tres días de gym lo mide atletas.test.ts, en series y no en por dónde empieza.
});
