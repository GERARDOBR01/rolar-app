import { describe, expect, it } from 'vitest';

import { Memo } from './memo';

describe('la memoria abierta', () => {
  it('si la nube contesta lo mismo, se queda el mismo objeto y dice que no cambió', () => {
    const m = new Memo();
    const uno = { gym: [{ id: 'a' }] };
    expect(m.put('x', uno, 1)).toMatchObject({ changed: true });
    const otra = m.put('x', { gym: [{ id: 'a' }] }, 2);
    expect(otra.changed).toBe(false);
    expect(otra.value).toBe(uno);
    expect(m.get('x')?.savedAt).toBe(2);
  });

  it('si cambió, da lo nuevo', () => {
    const m = new Memo();
    m.opened('x', '{"gym":[]}', 1);
    expect(m.put('x', { gym: [1] }, 2).changed).toBe(true);
    expect(m.get('x')?.value).toEqual({ gym: [1] });
  });

  it('lo borrado no revive, y una cuenta no ve lo de otra', () => {
    const m = new Memo();
    m.put('dia:ana', 1, 1);
    m.put('dia:luis', 2, 1);
    m.forget('dia:ana');
    expect(m.get('dia:ana')).toBeUndefined();
    expect(m.get('dia:luis')?.value).toBe(2);
    m.forget();
    expect(m.get('dia:luis')).toBeUndefined();
  });
});

describe('lo que no está', () => {
  it('no se vuelve a buscar en el disco hasta que se guarde o se olvide', () => {
    const m = new Memo();
    expect(m.absent('x')).toBe(false);
    m.notFound('x');
    expect(m.absent('x')).toBe(true);
    m.put('x', 1, 1);
    expect(m.absent('x')).toBe(false);
    m.notFound('y');
    m.forget();
    expect(m.absent('y')).toBe(false);
  });
});
