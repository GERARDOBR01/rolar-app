import { describe, expect, it } from 'vitest';

import { MAP_MOVES, mapFor } from './bjjmap';
import { BELTS } from './profile';
import { techniqueById, techniqueOfWeek, techniquePath, TECHNIQUES, techniquesFor, techniquesFrom } from './bjjtech';

describe('técnicas del mapa', () => {
  it('los ids no se repiten y cada una tiene tres pasos cortos', () => {
    expect(new Set(TECHNIQUES.map((t) => t.id)).size).toBe(TECHNIQUES.length);
    for (const t of TECHNIQUES) {
      expect(t.steps).toHaveLength(3);
      for (const s of t.steps) expect(s.length).toBeLessThanOrEqual(60);
    }
  });

  it('el texto va sin signos de exclamación', () => {
    for (const t of TECHNIQUES) expect([t.name, ...t.steps].join(' ')).not.toMatch(/[!¡]/);
  });

  it('cada técnica sigue un camino del mapa, directo o por un paso en medio', () => {
    const next = new Map<string, string[]>();
    for (const [a, b] of MAP_MOVES) next.set(a, [...(next.get(a) ?? []), b]);
    for (const t of TECHNIQUES) {
      const direct = next.get(t.from)?.includes(t.to) ?? false;
      const via = (next.get(t.from) ?? []).some((m) => next.get(m)?.includes(t.to));
      expect(direct || via, t.id).toBe(true);
    }
  });

  it('la blanca solo ve los raspados; cada cinta ve al menos lo de la anterior', () => {
    expect(techniquesFor('white').map((t) => t.id)).toEqual(['scissor_sweep', 'hip_bump_sweep']);
    for (let k = 1; k < BELTS.length; k++) expect(techniquesFor(BELTS[k]!).length).toBeGreaterThanOrEqual(techniquesFor(BELTS[k - 1]!).length);
    expect(techniquesFor('purple')).toHaveLength(TECHNIQUES.length);
  });

  it('la de la semana es la misma toda la semana y cambia el lunes', () => {
    const jue = techniqueOfWeek('white', '2026-12-24');
    expect(techniqueOfWeek('white', '2026-12-21').technique.id).toBe(jue.technique.id);
    expect(techniqueOfWeek('white', '2026-12-27').technique.id).toBe(jue.technique.id);
    expect(techniqueOfWeek('white', '2026-12-28').technique.id).not.toBe(jue.technique.id);
    expect(jue.of).toBe(2);
    expect(jue.at).toBeGreaterThanOrEqual(0);
    expect(jue.at).toBeLessThan(2);
  });

  it('busca por id y arma el camino', () => {
    const t = techniqueById('scissor_sweep')!;
    expect(techniquePath(t)).toBe('Guardia cerrada → Montada');
    expect(techniqueById('nada')).toBeNull();
  });
});

describe('techniquesFrom', () => {
  it('las que salen de ahí, sin las que llevan a algo que tu cinta no abre', () => {
    expect(techniquesFrom(mapFor('white'), 'closed_guard').map((t) => t.id)).toEqual(['scissor_sweep', 'hip_bump_sweep']);
    expect(techniquesFrom(mapFor('blue'), 'mount')).toEqual([]);
    expect(techniquesFrom(mapFor('purple'), 'mount').map((t) => t.id)).toEqual(['mount_to_back']);
  });
});
