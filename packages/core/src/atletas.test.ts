// Lo que un preparador no firmaría, buscado en meses de atletas inventados (atletas.ts). Es la mitad de la oficina Técnica
// (docs/oficinas/tecnica.md); la otra mitad es el robot, que usa la app. people.test.ts cuida lo que no debe pasar en un día;
// aquí, lo que solo se ve cuando pasan las semanas (decisión 0071).
import { describe, expect, it } from 'vitest';

import { entrenar, SEMANAS, type Atleta, type Jornada } from './atletas';
import { catalogItem, FOCUS, isWhole, type Focus } from './body';
import { restSeconds } from './training';

const N = 12;
const corridas = SEMANAS.map((a) => ({ a, dias: entrenar(a, N) }));
const partes = (d: Jornada): Focus[] => (d.rutina ? (['push', 'pull', 'legs'] as const).filter((f) => d.rutina!.exercises.some((e) => FOCUS[f].muscles.includes(catalogItem(e.exercise_id)!.muscle!))) : []);
/** Lo más que pasó entre dos veces de esa parte, en días. */
function hueco(dias: Jornada[], f: Focus): number {
  let ultimo = -1;
  let max = 0;
  for (const d of dias) if (partes(d).includes(f)) [max, ultimo] = [Math.max(max, d.i - ultimo), d.i];
  return Math.max(max, dias.length - ultimo);
}
const series = (dias: Jornada[], musculos: string[]) =>
  dias.flatMap((d) => d.rutina?.exercises ?? []).filter((e) => musculos.includes(catalogItem(e.exercise_id)!.muscle!)).reduce((n, e) => n + e.sets.filter((s) => s.set_type !== 'warmup').length, 0) / N;
const PIERNA = ['quads', 'hamstrings', 'glutes'];
const mal = (f: (c: (typeof corridas)[number]) => string | false) => corridas.flatMap((c) => { const m = f(c); return m ? [`${c.a.nombre}: ${m}`] : []; });
/** Cinco días de rolas duras y cuatro o más de gym: la mitad de los días todo viene cargado y toca descansar. */
const alTope = (a: Atleta) => a.tapete.length === 5 && a.clase === 'sparring' && (a.gym?.length ?? 0) >= 4;

describe(`${SEMANAS.length} semanas distintas de gym y tapete, ${N} semanas cada una`, () => {
  it('ninguna parte del cuerpo se queda olvidada', () => {
    expect(mal(({ a, dias }) => {
      const peor = Math.max(...(['push', 'pull', 'legs'] as const).map((f) => hueco(dias, f)));
      return peor > (alTope(a) ? 14 : 11) && `${peor} días sin una parte`;
    })).toEqual([]);
  });

  it('con tres días de gym o más, cada parte lleva al menos cuatro series por semana', () => {
    expect(mal(({ a, dias }) => {
      if ((a.gym?.length ?? 0) < 3) return false;
      const s = { pecho: series(dias, ['chest', 'shoulders']), espalda: series(dias, ['back']), pierna: series(dias, PIERNA) };
      const poco = Object.entries(s).find(([, n]) => n < (alTope(a) ? 3 : 4));
      return poco ? `${poco[0]} ${poco[1].toFixed(1)}` : false;
    })).toEqual([]);
  });

  it('ni demasiado: ninguna parte pasa de veinticinco', () => {
    expect(mal(({ dias }) => [['chest'], ['back'], ['quads'], ['hamstrings'], ['shoulders']].some((m) => series(dias, m) > 25) && 'demasiadas series')).toEqual([]);
  });

  it('el peso avanza: sube algo casi cada semana, también para quien rueda diario', () => {
    expect(mal(({ dias }) => {
      const subidas = dias.flatMap((d) => d.rutina?.exercises ?? []).filter((e) => e.progression?.kind === 'up').length;
      return subidas < N && `${subidas} subidas`;
    })).toEqual([]);
  });

  it('nunca más de seis días seguidos sin descansar', () => {
    expect(mal(({ dias }) => {
      let seguidos = 0;
      let max = 0;
      for (const d of dias) max = Math.max(max, (seguidos = d.rutina || d.tapete ? seguidos + 1 : 0));
      return max > 6 && `${max} seguidos`;
    })).toEqual([]);
  });

  it('si no hay clase al otro día, quien rueda dos o tres veces tiene un día fuerte por semana', () => {
    for (const [gym, tapete] of [[[1, 3, 5], [2, 4]], [null, [1, 3, 5]]] as const) {
      const dias = entrenar({ nombre: '', gym: gym && [...gym], tapete: [...tapete], clase: 'mixed' }, N);
      expect(dias.filter((d) => d.rutina && d.opcion.kind === 'train').length, `${gym} y ${tapete}`).toBeGreaterThanOrEqual(N - 3);
    }
  });

  it('un día de cuerpo completo se recuerda como tal, también con lo del tapete al final', () => {
    const enteros = corridas.flatMap((c) => c.dias).filter((d) => d.opcion.whole && d.rutina);
    expect(enteros.length).toBeGreaterThan(500);
    expect(enteros.filter((d) => !isWhole(d.rutina!.exercises)).length / enteros.length).toBeLessThan(0.01);
  });
});

describe('cuando la vida se atraviesa', () => {
  const base: Atleta = { nombre: 'base', gym: [1, 2, 4, 5], tapete: [2, 4], clase: 'mixed' };

  it('con un dolor largo no propone un día que ya casi no existe', () => {
    for (const joint of ['shoulder', 'knee', 'lower_back', 'elbow', 'hip'] as const)
      for (const lugar of ['gym', 'dumbbells', 'bodyweight'] as const) {
        const dias = entrenar({ ...base, lugar, dolor: { joint, level: 2, de: 2, a: 9 } }, N);
        expect(dias.filter((d) => d.rutina && d.rutina.exercises.length < 3).map((d) => `${joint}, ${lugar}, ${d.hoy}: ${d.opcion.title}`)).toEqual([]);
      }
  });

  it('la sesión cabe en el tiempo que dijiste', () => {
    for (const minutos of [30, 45, 60, 90])
      for (const gym of [[3], [1, 3, 5], [1, 2, 4, 5]])
        for (const d of entrenar({ ...base, gym, minutos }, N)) {
          if (!d.rutina) continue;
          const suave = d.rutina.intensity === 'light';
          const largo = d.rutina.exercises.reduce((n, e) => n + 90 + e.sets.length * (40 + restSeconds(e.exercise_id, suave)), 0) / 60;
          expect(largo, `${minutos} min, ${d.hoy}`).toBeLessThanOrEqual(minutos * 1.25);
        }
  });

  it('enfermo, descansa; y los dos días antes del torneo no se entrena fuerte', () => {
    expect(entrenar({ ...base, enfermo: [30, 38] }, N).slice(30, 38).every((d) => d.opcion.kind === 'rest')).toBe(true);
    expect(entrenar({ ...base, torneo: 75 }, N).slice(73, 76).every((d) => d.opcion.kind !== 'train')).toBe(true);
  });
});
