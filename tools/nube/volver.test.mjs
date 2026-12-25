import assert from 'node:assert/strict';
import test from 'node:test';

import { plan } from './volver.mjs';

const g = (n) => `${String(n).repeat(8)}-0000-0000-0000-000000000000`;
const u = (n, runtimeVersion = 'abc', isRollBackToEmbedded = false) => ({ group: g(n), runtimeVersion, isRollBackToEmbedded });

test('la anterior de la misma versión nativa, sin contar las que ya eran una vuelta al APK', () => {
  assert.deepEqual(plan({ currentPage: [u(1), u(2, 'otra'), u(3, 'abc', true), u(4)] }, 'anterior'), ['update:republish', '--group', g(4)]);
});
test('lo del APK', () => assert.deepEqual(plan({ currentPage: [u(1)] }, 'apk'), ['update:roll-back-to-embedded', '--runtime-version', 'abc']));
test('sin anterior, lo dice y no hace nada', () => {
  assert.throws(() => plan({ currentPage: [u(1), u(2, 'otra')] }, 'anterior'), /usa «apk»/);
  assert.throws(() => plan({ currentPage: [] }, 'apk'));
});
