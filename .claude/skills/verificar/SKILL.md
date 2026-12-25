---
name: verificar
description: Comprueba con pruebas que un cambio en Rolar funciona. Úsala antes de dar algo por terminado, antes de un commit o de mergear, y cuando se pida verificar, probar o revisar que algo sirve.
---

# Verificar

Que no se diga «ya quedó» sin haberlo visto correr. Primero mira qué cambió, corre lo que toca y al final da un veredicto.
En Rolar, mergear a `main` publica: la app sale como actualización a los teléfonos y las migraciones van a la base real.

## 1. Qué cambió

```bash
git fetch -q origin main && git diff --stat origin/main && git status --short
```

## 2. Siempre

Desde la raíz (si no hay `node_modules`, antes `npm ci`):

```bash
npm run typecheck && npm test && npm run lint -w @rolar/mobile
```

Si agregaste o cambiaste una regla, debe haber un test que falle sin el cambio.

## 3. Según lo que tocaste

| Cambió | Además |
|---|---|
| `packages/parser`, `supabase/functions` | `npm run fn:build` (y `deno check index.ts` en cada función, si hay Deno; CI lo corre). Si cambia lo que entiende la voz, sube `PARSER_VERSION`. |
| `packages/catalog` | Que `CATALOG_VERSION` haya subido si cambió el contenido, y que ningún id haya cambiado o desaparecido. |
| `supabase/migrations` | Solo archivos nuevos, ninguna migración editada. Tablas de usuario con `user_id` y RLS. `packages/nube` las prueba en `npm test`. |
| `apps/mobile` (pantallas, textos) | Mira las pantallas (paso 4). Colores y espacios de `theme.ts`, textos según `docs/ESENCIA.md`. |
| `web/legal` | `node tools/prueba/legales.mjs`, después de publicarla en `GERARDOBR01/rolar`. |
| Algo nativo (paquete, permiso, `app.json`) | No llega como actualización: necesita APK nuevo. Dilo. |

## 4. Mirar la app

**En el navegador** (segundos, con la Supabase de mentira). Prende el servidor y guarda su número para apagarlo:

```bash
cd apps/mobile
ROLAR_DOBLES=1 EXPO_PUBLIC_SUPABASE_URL=https://prueba.supabase.co EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_prueba BROWSER=none ../../node_modules/.bin/expo start --web --no-dev --port 8081 > /tmp/rolar-web.log 2>&1 & echo $!
cd ../..
```

Cuando responda, toma fotos recorriendo lo que cambiaste (cada texto es un toque; «atras» regresa; «escribe:hola» escribe;
con `DIA=2026-12-15` antes de `node`, la app se abre en ese día; con `OSCURO=1`, en modo oscuro; con `CHICO=1`, en un teléfono chico;
con `LETRA=1.3`, con la letra grande del teléfono, y dice qué texto se corta. `adjustsFontSizeToFit` no existe en el navegador:
lo que lo usa sale «cortado» aquí y en el teléfono se encoge):

```bash
node .claude/skills/verificar/web.cjs /tmp/rolar-fotos "Ver la hoja" "Salió como en la hoja"
```

**Abre cada foto y mírala**: que salga lo nuevo, que nada se encime ni se corte y que el texto suene a Rolar.
Al terminar, `kill` con el número del servidor. No uses el modo de desarrollo: sus avisos tapan botones.

**En Android** (unos 35 minutos): el flujo «Recorrido» corre en cada pull request que toque la app. Hazlo si el cambio
toca algo que el navegador no prueba: cámara, micrófono, avisos, archivos, gestos, botón de atrás o el tamaño de letra.
Si corrió, baja y mira sus fotos; que salga en verde no basta.

## 5. Lo que no siempre se alcanza

Desde una sesión en la nube puede no haber salida a Supabase ni a las páginas publicadas. Ahí `tools/prueba/nube.mjs`
dice que el proyecto quizá está pausado aunque esté bien: eso es **no revisado**, no una falla. Mira la última corrida
de «Vigilancia» en GitHub. La voz (`npm run eval:text` y `eval:audio`) necesita claves y audios que no están en el repo.

## 6. Veredicto

Termina con una de tres, y la prueba de cada punto (comando y resultado, o la foto):

- **Pasa:** todo lo que tocaba se corrió y salió bien.
- **Falla:** qué, con la salida, y qué falta.
- **No se pudo revisar:** qué parte quedó sin ver y por qué. Lo demás puede pasar, pero esto no se cuenta como pasado.

Nunca se apaga, se salta ni se afloja una prueba para que salga en verde.
