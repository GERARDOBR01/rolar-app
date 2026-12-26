# Rolar (antes Palestra): reglas del proyecto

Proyecto personal de GERARDOBR01. Se trabaja desde la PC (Windows) y desde el celular (sesiones en la nube).
Habla en español con el usuario.

Antes de empezar, lee [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) (cómo encaja todo) y [`NEXT.md`](NEXT.md) (qué sigue).
Las decisiones y sus razones están en `docs/decisions/`; la investigación de proveedores, en `docs/research/voz.md`.
Se trabaja en **modo industria**: oficinas, auditoría y guardián, según [`docs/oficinas/proceso.md`](docs/oficinas/proceso.md) (skill `industria`).
Antes de tocar una pantalla o un texto de la app, lee [`docs/ESENCIA.md`](docs/ESENCIA.md): el carácter, cómo habla y cómo se ve.

## Diseño de la app

- **Colores, fuentes y espacios solo salen de `apps/mobile/src/theme.ts`.** Nada de colores sueltos en las pantallas.
- Los estilos se arman con `makeStyles`. Hay claro y oscuro, según el teléfono, con las formas de iOS (decisión 0015).
- El color es la cercanía al tapete (`toneOf` en `theme.ts`, `near` de `packages/core/src/mat.ts`): va en el cartel, el disco, su botón y los
  sellos (decisión 0067). La segunda tinta de cada lugar vive solo en su escena (decisión 0029).
- Los monitos y los lugares son datos generados: `tools/monito/sprites.mjs` y `tools/escenas/build.mjs`. No se editan a mano.
- Textos de tú, cortos, sin signos de admiración ni emojis.

## Arquitectura (no romper)

- **Monorepo con npm workspaces:** `apps/mobile`, `packages/core`, `packages/catalog`, `supabase/`, `evals/`.
- **La lógica de dominio va en `packages/core`**, como funciones puras con tests de Vitest. Nada de cálculos de carga o fatiga dentro de pantallas.
- **El catálogo es datos, no código.**
  - Los ids del catálogo (`snake_case`) son permanentes: los registros guardan ids, nunca nombres.
  - Si cambia el contenido del catálogo, sube `CATALOG_VERSION`.
- **Lo que cuenta el usuario es inmutable:** el audio y la transcripción originales se guardan tal cual, junto con la versión del parser y del catálogo.
  - Todo lo derivado (eventos, carga, fatiga, mapa) debe poder recalcularse a partir de eso.
- **Multiusuario desde el día 1:** cada tabla con datos de usuario lleva `user_id` y RLS activo.
- **El proveedor de IA y de voz va detrás de un adaptador** (en las Edge Functions). Cambiar de proveedor debe ser cambiar un archivo.

## Base de datos

- Supabase en la nube, sin Docker local. Los cambios de esquema solo se hacen con migraciones: `npm run db:new -- nombre` y luego `npm run db:push`.
- **Nunca edites una migración ya aplicada**: crea una nueva.

## El repo es público

- Desde el 28-nov-2026 este repo es público, con licencia PolyForm Strict ([`LICENCIA.md`](LICENCIA.md)). El privado
  `GERARDOBR01/Palestra` queda como respaldo, con la historia de antes.
- **Nada personal entra aquí:** ni audios con voz, ni correos o teléfonos personales, ni datos de usuarios, ni capturas
  con datos reales. Las pruebas usan datos inventados.
- El APK no se publica: queda como borrador de release y nunca como artefacto de Actions (esos los baja cualquiera).

## Secretos

- **Nunca hagas commit de claves.** Solo `.env.example` va al repositorio.
- Las claves privadas (IA, voz, service role) se guardan con `npx supabase secrets set` y solo las usan las Edge Functions, nunca la app.

## Presupuesto

$0 por ahora: solo planes gratuitos (Supabase Free, EAS Free, GitHub Actions). No agregues servicios de pago sin preguntar.

## Antes de dar algo por terminado

```bash
npm run typecheck
npm test
npm run lint -w @rolar/mobile
```

Si cambias `web/legal`, publícala también en `GERARDOBR01/rolar` (carpeta `legal/`): `node tools/prueba/legales.mjs` lo revisa.

En `apps/mobile`, sigue `apps/mobile/AGENTS.md`. En particular, usa `npx expo install` para agregar paquetes a la app.
