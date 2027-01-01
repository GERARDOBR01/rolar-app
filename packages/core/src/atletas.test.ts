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

describe(`${SEMANAS.length} semanas distintas de gym y tapete, ${N} semanas cada una`, () => {
  it('ninguna parte del cuerpo se queda olvidada', () => {
    expect(mal(({ a, dias }) => {
      const peor = Math.max(...(['push', 'pull', 'legs'] as const).map((f) => hueco(dias, f)));
      // Quien rueda seguido es quien más lo resentía: hasta 14 días (decisión 0072).
      return peor > (a.gym && a.gym.length >= 3 && a.tapete.length >= 2 ? 7 : 11) && `${peor} días sin una parte`;
    })).toEqual([]);
  });

  it('con tres días de gym o más, cada parte lleva al menos cuatro series por semana', () => {
    expect(mal(({ a, dias }) => {
      if ((a.gym?.length ?? 0) < 3) return false;
      const s = { pecho: series(dias, ['chest', 'shoulders']), espalda: series(dias, ['back']), pierna: series(dias, PIERNA) };
      const poco = Object.entries(s).find(([, n]) => n < 4);
      return poco ? `${poco[0]} ${poco[1].toFixed(1)}` : false;
    })).toEqual([]);
  });

  it('ni demasiado: ninguna parte pasa de veinticinco', () => {
    expect(mal(({ dias }) => [['chest'], ['back'], ['quads'], ['hamstrings'], ['shoulders']].some((m) => series(dias, m) > 25) && 'demasiadas series')).toEqual([]);
  });

  // Antes contaba subidas de peso, y las que pedían cada vez menos reps contaban como avance (decisión 0077).
  it('el peso avanza: casi cada semana hay una marca nueva, con más peso o más reps, también para quien rueda diario', () => {
    expect(mal(({ dias }) => {
      const mejor = new Map<string, number>();
      const [entrenadas, conMarca] = [new Set<number>(), new Set<number>()];
      for (const d of dias) for (const e of d.rutina?.exercises ?? []) {
        entrenadas.add(d.semana);
        const s = e.progression?.to ? undefined : (e.progression?.sets[0] ?? { ...e.sets[0]!, reps: (e.sets[0]!.reps ?? 0) + 1 });
        if (!s?.weight) continue;
        const marca = s.weight * (1 + s.reps! / 30);
        const antes = mejor.get(e.exercise_id);
        if (antes !== undefined && marca > antes + 1e-9) conMarca.add(d.semana);
        mejor.set(e.exercise_id, Math.max(marca, antes ?? 0));
      }
      // Y que lo proponga Rolar: el atleta inventado suma una rep por su cuenta, así que las marcas solas no lo prueban.
      const subidas = dias.flatMap((d) => d.rutina?.exercises ?? []).filter((e) => e.progression?.kind === 'up').length;
      if (subidas < 5) return `${subidas} subidas`;
      // La primera semana escoges pesos; la otra es margen para la ligera.
      return conMarca.size < entrenadas.size - 2 && `${conMarca.size} de ${entrenadas.size} semanas`;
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

  // Medio año de cada uno. En cuatro partes: junto, en la máquina de GitHub pasaba del tiempo de una prueba.
  it.each([0, 1, 2, 3])('quien entrena seguido tiene una semana ligera cada dos meses, a lo más, y ninguna pegada a otra (parte %i de 0 a 3)', (parte) => {
    expect(mal(({ a }) => {
      if (SEMANAS.indexOf(a) % 4 !== parte) return false;
      if ((a.gym?.length ?? 0) < 3 || a.tapete.length + a.gym!.length < 6) return false;
      const largo = entrenar(a, 24);
      const ligeras = [...new Set(largo.filter((d) => /de descarga|esta, ligera|Semana ligera/.test(d.opciones.flatMap((o) => o.reasons).join(' '))).map((d) => d.semana))];
      const saltos = ligeras.map((s, i) => s - (ligeras[i - 1] ?? 0));
      if (ligeras.length < 2) return `${ligeras.length} en 24 semanas`;
      return (Math.max(...saltos, 24 - ligeras.at(-1)!) > 12 || Math.min(...saltos.slice(1)) < 3) && `en las semanas ${ligeras}`;
    })).toEqual([]);
  }, 30_000);

  it('«Otra opción» siempre enseña otra cosa: nunca dos seguidas con el mismo monito', () => {
    expect(mal(({ dias }) => {
      const d = dias.find((x) => x.opciones.some((o, i) => i > 0 && o.focus === x.opciones[i - 1]!.focus));
      return !!d && `día ${d.i}: ${d.opciones.map((o) => o.title)}`;
    })).toEqual([]);
  });

  it('quien rueda tres veces también tiene su día fuerte, y nunca llega al fallo antes de una clase', () => {
    expect(mal(({ a, dias }) => {
      if (!a.gym || a.gym.length < 2 || a.tapete.length < 2) return false;
      const fuertes = dias.filter((d) => d.rutina?.intensity === 'train');
      if (fuertes.some((d) => d.tapete && d.rutina!.exercises.some((e) => [...e.sets, ...(e.progression?.sets ?? [])].some((s) => s.to_failure)))) return 'al fallo antes de la clase';
      // Con cinco clases no siempre hay un día con la noche y la mañana libres; con rolas duras diarias, tampoco conviene.
      return a.tapete.length <= 3 && fuertes.length < 5 && `${fuertes.length} días fuertes`;
    })).toEqual([]);
  });

  it('en cuerpo completo alterna jalar y remar', () => {
    expect(mal(({ dias }) => {
      const lados = dias.filter((d) => d.opcion.whole && d.rutina).map((d) => d.rutina!.exercises.map((e) => catalogItem(e.exercise_id)!).find((e) => e.muscle === 'back')?.pattern);
      const iguales = lados.filter((l, i) => i && l === lados[i - 1]).length;
      return lados.length > 5 && iguales / lados.length > 0.1 && `${iguales} de ${lados.length} seguidas`;
    })).toEqual([]);
  });

  it('un día de cuerpo completo se recuerda como tal, también con lo del tapete al final', () => {
    const enteros = corridas.flatMap((c) => c.dias).filter((d) => d.opcion.whole && d.rutina);
    expect(enteros.length).toBeGreaterThan(500);
    expect(enteros.filter((d) => !isWhole(d.rutina!.exercises)).length / enteros.length).toBeLessThan(0.01);
  });
});

describe('cuando la vida se atraviesa', () => {
  const base: Atleta = { nombre: 'base', gym: [1, 2, 4, 5], tapete: [2, 4], clase: 'mixed' };

  // Uno por zona: juntas rozaban el límite de tiempo en un servidor ocupado.
  it.each(['shoulder', 'knee', 'lower_back', 'elbow', 'hip'] as const)('con un dolor largo no propone un día que ya casi no existe (%s)', (joint) => {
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
