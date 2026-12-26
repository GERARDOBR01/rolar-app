// Hermes no trae `crypto`. Sin él, supabase-js arma el secreto de PKCE con Math.random y lo manda sin cifrar («plain»):
// justo lo que protege el enlace de «Olvidé mi contraseña». Aquí se pone lo que usa, con el azar y el SHA-256 del teléfono
// (expo-crypto, que ya venía en la app). Se importa antes de crear el cliente (supabase.ts).
import { digest, getRandomValues, randomUUID, type CryptoDigestAlgorithm } from 'expo-crypto';

const g = globalThis as { crypto?: Partial<Crypto> };

if (!g.crypto?.subtle || !g.crypto.getRandomValues) {
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: {
      getRandomValues,
      randomUUID,
      subtle: { digest: (algorithm: string, data: BufferSource) => digest(algorithm as CryptoDigestAlgorithm, data) },
    },
  });
}
