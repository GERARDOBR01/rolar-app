import { defineConfig } from 'vitest/config';

// Las pruebas que simulan meses de atletas tardan de 2 a 4 segundos: con el límite de siempre (5), un servidor ocupado las daba por falla.
export default defineConfig({ test: { testTimeout: 20_000 } });
