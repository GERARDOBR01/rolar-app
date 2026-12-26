// Dos situaciones parecidas y lo que tiene que pasar entre ellas (decisión 0075). No hace falta saber cuál es la respuesta correcta de
// un día para saber que no debe cambiar si se desordena el historial, ni pedir más porque algo te duele. Así se revisan miles de días
// que nadie escribió a mano. Sin azar: los mismos días cada vez, para que una falla se pueda repetir.
import type { Joint } from '@rolar/catalog';
import { describe, expect, it } from 'vitest';

import type { Activity, GymActivity } from './activity';
import { entrenar, SEMANAS } from './atletas';
import { catalogItem } from './body';
import { addDays } from './dates';
import type { Pain } from './health';
import { recommend, type DayContext, type DayOption } from './recommend';
import { buildRoutine, type Routine } from './routine';

/** Uno de cada cinco días de seis semanas de cada quien, cada quien empezando en otro día. */
const DIAS = SEMANAS.flatMap((a, k) => entrenar(a, 6).filter((d) => d.i % 5 === k % 5).map((d) => ({ quien: `${a.nombre}, día ${d.i}`, ctx: d.sabia() })));

const rutina = (ctx: DayContext, o: DayOption): Routine | null =>
  o.focus && (o.kind === 'train' || o.kind === 'light')
    ? buildRoutine({
        focus: o.focus,
        ...(o.whole ? { whole: true } : {}),
        intensity: o.kind,
        grow: !!o.grow,
        ...(o.trim ? { trim: o.trim } : {}),
        history: ctx.activities.filter((x): x is GymActivity => x.type === 'gym'),
        pains: ctx.pains,
        today: ctx.today,
      })
    : null;
const propone = (ctx: DayContext) => {
  const opciones = recommend(ctx);
  return { opciones, rutina: rutina(ctx, opciones[0]!) };
};
const series = (r: Routine | null) => r?.exercises.reduce((n, e) => n + e.sets.length, 0) ?? 0;
/** De menos a más: descansar, suave, fuerte. */
const FUERZA = { rest: 0, light: 1, train: 2 } as Record<string, number>;
const fuerza = (o: DayOption) => FUERZA[o.kind] ?? 0;
const mal = (f: (d: (typeof DIAS)[number]) => string | false) => DIAS.flatMap((d) => { const m = f(d); return m ? [`${d.quien}: ${m}`] : []; }).slice(0, 5);

describe(`${DIAS.length} días, cada uno contra uno parecido`, () => {
  it('desordenar el historial no cambia nada', () => {
    expect(mal(({ ctx }) => {
      const otro = { ...ctx, activities: ctx.activities.map((a, i) => [((i * 7919) % 101) + i / 1000, a] as const).sort((a, b) => a[0] - b[0]).map(([, a]) => a) };
      return JSON.stringify(propone(otro)) !== JSON.stringify(propone(ctx)) && 'cambió';
    })).toEqual([]);
  });

  it('la misma semana, ocho semanas después, propone lo mismo', () => {
    const luego = 56;
    const mover = (iso: string) => new Date(Date.parse(iso) + luego * 86_400_000).toISOString();
    expect(mal(({ ctx }) => {
      const otro: DayContext = {
        ...ctx,
        now: ctx.now + luego * 86_400_000,
        today: addDays(ctx.today, luego),
        activities: ctx.activities.map((a): Activity => ({ ...a, at: mover(a.at) })),
        nextBjj: ctx.nextBjj && { ...ctx.nextBjj, date: addDays(ctx.nextBjj.date, luego) },
      };
      const [a, b] = [propone(ctx), propone(otro)];
      const que = (p: typeof a) => JSON.stringify([p.opciones.map((o) => [o.kind, o.focus, o.whole, o.trim]), p.rutina?.exercises.map((e) => [e.exercise_id, e.sets])]);
      return que(a) !== que(b) && `${que(a).slice(0, 90)} y luego ${que(b).slice(0, 90)}`;
    })).toEqual([]);
  });

  it('llegar con poca energía nunca pide más', () => {
    expect(mal(({ ctx }) => {
      const [bien, baja] = [propone({ ...ctx, energy: null }), propone({ ...ctx, energy: 'low' })];
      if (fuerza(baja.opciones[0]!) > fuerza(bien.opciones[0]!)) return `de ${bien.opciones[0]!.kind} a ${baja.opciones[0]!.kind}`;
      return bien.opciones[0]!.focus === baja.opciones[0]!.focus && !!bien.opciones[0]!.whole === !!baja.opciones[0]!.whole && series(baja.rutina) > series(bien.rutina) && `de ${series(bien.rutina)} a ${series(baja.rutina)} series`;
    })).toEqual([]);
  });

  it.each(['knee', 'shoulder', 'lower_back', 'elbow'] as Joint[])('si duele, nada de lo que toca carga esa zona, en ninguna opción: %s', (joint) => {
    expect(mal(({ ctx }) => {
      const pains: Pain[] = [{ joint, level: 2, since: ctx.today }];
      const con = { ...ctx, pains };
      const carga = recommend(con).flatMap((o) => rutina(con, o)?.exercises ?? []).find((e) => (catalogItem(e.exercise_id)?.joints ?? []).includes(joint));
      return !!carga && carga.exercise_id;
    })).toEqual([]);
  });

  it('haber rolado duro ayer nunca pide más que no haber rolado', () => {
    expect(mal(({ ctx }) => {
      const ayer = addDays(ctx.today, -1);
      if (ctx.activities.some((a) => a.type === 'bjj' && a.at.startsWith(ayer))) return false;
      const rolo = { ...ctx, activities: [...ctx.activities, { type: 'bjj', at: `${ayer}T20:00:00-06:00`, kind: 'sparring', minutes: 90, rpe: 9 } as Activity] };
      const [sin, con] = [recommend(ctx)[0]!, recommend(rolo)[0]!];
      return fuerza(con) > fuerza(sin) && `de ${sin.kind} a ${con.kind}: ${con.reasons[0]}`;
    })).toEqual([]);
  });
});
