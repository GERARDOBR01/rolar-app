// A quién se le pide otra vez el permiso de datos de salud, y que el texto nombre todo lo que se guarda.
import { expect, it } from 'vitest';

import { CONSENT_TEXT, consentData, CONSENT_VERSION, countsNow, hasConsent, POLICY_VERSION, sendConsent, TERMS_URL, type ConsentData } from './consent';

const quien = (health_consent_version?: number) => ({ user_metadata: { health_consent_at: '2026-12-06T12:00:00Z', ...(health_consent_version ? { health_consent_version } : {}) } });

it('quien aceptó la 2, o la primera sin número, lo ve otra vez; quien aceptó la 3, no', () => {
  expect(CONSENT_VERSION).toBe(3);
  expect(hasConsent(quien())).toBe(false);
  expect(hasConsent(quien(2))).toBe(false);
  expect(hasConsent(quien(3))).toBe(true);
  expect(hasConsent({ user_metadata: consentData() })).toBe(true);
});

it('sin fecha de cuándo aceptó no hay permiso', () => {
  expect(hasConsent({ user_metadata: { health_consent_version: 3 } })).toBe(false);
  expect(hasConsent(null)).toBe(false);
});

it('el permiso nombra cada dato de salud que se guarda', () => {
  for (const dato of ['me duele', 'me enfermo', 'cómo llego', 'entrenos', 'peso', 'medidas', 'como', 'voz', 'entrenador', 'datos de salud']) expect(CONSENT_TEXT).toContain(dato);
});

it('la política sigue en la 3 y los términos viven junto a ella', () => {
  expect(POLICY_VERSION).toBe(3);
  expect(TERMS_URL).toBe('https://gerardobr01.github.io/rolar/legal/terminos.html');
});

it('sin señal, el permiso se guarda con su hora y deja entrar; con un «no» del servidor, se dice', async () => {
  const guardados: ConsentData[] = [];
  const guardar = (c: ConsentData) => void guardados.push(c);
  expect(await sendConsent(async () => new Error('Network request failed'), guardar)).toBeNull();
  expect(await sendConsent(() => Promise.reject(new TypeError('Failed to fetch')), guardar)).toBeNull();
  expect(guardados).toHaveLength(2);
  // La nube caída tampoco es un «no».
  expect(await sendConsent(async () => Object.assign(new Error('Service Unavailable'), { status: 503 }), guardar)).toBeNull();
  expect(guardados.splice(2)).toHaveLength(1);
  expect(countsNow(guardados[0])).toBe(true);
  expect(hasConsent({ user_metadata: guardados[0]! })).toBe(true);

  const no = new Error('User not found');
  expect(await sendConsent(async () => no, guardar)).toBe(no);
  expect(await sendConsent(async () => null, guardar)).toBeNull();
  expect(guardados).toHaveLength(2);
});

it('un permiso guardado de un texto anterior no cuenta', () => {
  expect(countsNow({ ...consentData(), health_consent_version: 2 })).toBe(false);
  expect(countsNow(null)).toBe(false);
});
