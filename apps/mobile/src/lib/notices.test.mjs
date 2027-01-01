import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { isAccepted, NOTICES, noticesKey, withAccepted } from './notices';

const src = fileURLToPath(new URL('..', import.meta.url));
const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f)).map((f) => ({ f: f.replaceAll('\\', '/'), s: readFileSync(`${src}/${f}`, 'utf8') }));
const using = (re) => files.filter(({ s }) => re.test(s)).map(({ f }) => f).sort();

describe('lo que se dice antes de tu voz y de tu sueño', () => {
  it('sin aceptar, se pregunta; aceptado, no; y cada uno por su cuenta', () => {
    expect(isAccepted(null, 'grabar')).toBe(false);
    const seen = withAccepted(null, 'grabar', '2026-12-27T10:00:00Z');
    expect(isAccepted(seen, 'grabar')).toBe(true);
    expect(isAccepted(seen, 'dictado')).toBe(false);
    expect(withAccepted(seen, 'salud', '2026-12-28T10:00:00Z').grabar?.at).toBe('2026-12-27T10:00:00Z');
  });

  it('si cambió el texto, se pregunta otra vez', () => expect(isAccepted({ grabar: { version: NOTICES.grabar.version - 1, at: '' } }, 'grabar')).toBe(false));

  it('es de cada cuenta, y se olvida con ella', () => expect(noticesKey('u-1')).toMatch(/:u-1$/));

  it('dice a dónde va', () => {
    expect(NOTICES.grabar.lines.join(' ')).toMatch(/Cloudflare.*texto/);
    expect(NOTICES.dictado.lines.join(' ')).toMatch(/dictado de tu teléfono/);
    expect(NOTICES.salud.lines.join(' ')).toMatch(/Health Connect.*no suben a la nube/);
  });

  // Un lugar nuevo que use el micrófono o Health Connect tiene que pasar por el aviso.
  it('nadie pide un permiso sin pasar por el aviso', () => {
    expect(using(/requestRecordingPermissionsAsync\(/)).toEqual(['app/grabar.tsx']);
    expect(using(/requestPermissionsAsync\(/).filter((f) => f !== 'lib/notify.ts')).toEqual(['lib/dictation.ts']);
    expect(using(/connectHealth\(/)).toEqual(['app/(tabs)/tu.tsx', 'lib/health.ts']);
    for (const f of ['app/grabar.tsx', 'lib/dictation.ts', 'app/(tabs)/tu.tsx']) expect(using(/useNotice\('/)).toContain(f);
  });

  it('quien dicta pinta la hoja', () => {
    const who = using(/= useDictation\(/);
    expect(who.length).toBeGreaterThan(1);
    expect(using(/\{dictation\.notice\}/)).toEqual(who);
  });
});
