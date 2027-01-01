// El micrófono de la hoja: tu hoja solo se cierra cuando la grabación ya quedó en el teléfono.
import { beforeEach, describe, expect, it, vi } from 'vitest';

let draft: { id: string; template?: string; started_at: string } | null = null;
const used: string[] = [];
vi.mock('./draft', () => ({ readDraft: () => draft, clearDraft: () => void (draft = null) }));
vi.mock('./templates', () => ({ markTemplateUsed: (_: string, id: string) => void used.push(id) }));
vi.mock('./errors', () => ({ reportError: () => undefined }));
const { keepTold } = await import('./told');

beforeEach(() => {
  draft = { id: 'd1', template: 'dia-a', started_at: '2026-12-14T10:00:00Z' };
  used.length = 0;
});

describe('contar la hoja con la voz', () => {
  it('con el audio en el teléfono, la hoja se cierra y tu plan sigue', () => {
    let alGuardar: unknown;
    keepTold(() => void (alGuardar = [draft?.id, used.length]), 'u', 'd1');
    expect(alGuardar).toEqual(['d1', 0]);
    expect([draft, used]).toEqual([null, ['dia-a']]);
  });
  it('si el audio no se pudo guardar, la hoja y tu plan quedan igual', () => {
    expect(() => keepTold(() => { throw new Error('sin espacio'); }, 'u', 'd1')).toThrow('sin espacio');
    expect([draft?.id, used]).toEqual(['d1', []]);
  });
  it('una grabación que no salió de la hoja no toca lo que tengas abierto', () => {
    keepTold(() => undefined, 'u', undefined);
    keepTold(() => undefined, 'u', 'otra');
    expect([draft?.id, used]).toEqual(['d1', []]);
  });
});
