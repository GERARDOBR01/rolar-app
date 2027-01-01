// El aviso de gym se pone en un solo lugar (decisión 0089): una llamada suelta en una pantalla lo repetía sin ver lo demás.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { expect, it } from 'vitest';

it('solo hay un lugar que los pone, y solo Tú y la bienvenida piden el permiso', () => {
  const src = fileURLToPath(new URL('..', import.meta.url));
  const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f)).map((f) => ({ f: f.replaceAll('\\', '/'), s: readFileSync(`${src}/${f}`, 'utf8') }));
  const using = (re) => files.filter(({ s }) => re.test(s)).map(({ f }) => f).sort();
  expect(using(/syncGymReminders\(/)).toEqual(['lib/gym-reminder.ts', 'lib/notify.ts']);
  expect(using(/useGymReminders\(\)/)).toEqual(['app/_layout.tsx', 'lib/gym-reminder.ts']);
  expect(using(/askGymPermission\(\)/)).toEqual(['app/(tabs)/tu.tsx', 'app/bienvenida.tsx', 'lib/notify.ts']);
  expect(files.some(({ s }) => s.includes('scheduleGymReminders'))).toBe(false);
});
