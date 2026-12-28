# Arquitectura de Rolar

Diario de entrenamiento por voz. Hablas al terminar, la IA lo convierte en datos y tú confirmas.

## El flujo de un registro

```
 🎙️ App (grabar)
     │  audio .m4a → Documentos del teléfono + cola en SQLite (reintenta hasta que la nube lo tiene)
     ▼
 Storage: recordings/<user_id>/...        ← INMUTABLE: el audio original nunca se toca
     │
     ▼
 Edge Function parse-recording (lógica en packages/parser/src/{pipeline,edge}.ts; proveedores en providers.ts)
     │
     ├─ Oídos en orden (SpeechToText) ──► transcripción ─┐   ← Whisper y, si se cae o no hay cuota, Gemini
     │                                                   ├─► Cerebro (GymParser) ──► JSON
     └─ o camino directo (GymAudioParser, sin usar aún) ─┘          │
                                                          ▼
                     parseWithFallback: reintento y cerebro de respaldo si falla, tarda o se traba
                                                          │
                                              validateGymLog (catálogo + esquema)
                                                          │
                                  groundLog: lo que no se dijo se quita o queda dudoso
                                                          │
     tabla parses  ◄──────────────────────────────────────┘   ← cada procesamiento: lo que oyó, lo que dijo el modelo,
     │                                                           el registro anclado, los intentos y las versiones
     │
     ▼
 📱 Pantalla de confirmación (dudosos y desconocidos se preguntan; todo se puede editar o capturar a mano)
     │  confirm_parse(): una transacción
     ├──► user_aliases / user_exercises (aprendizaje personal)
     ├──► suggest_alias() → alias_suggestion_votes (aprendizaje comunitario, un voto por usuario)
     ▼
 gym_sessions / gym_exercises / gym_sets  ← DERIVADO: se puede recalcular desde parses
     │
     ▼
 packages/core: carga sRPE, ratio agudo:crónico, fatiga por zona → qué entrenar hoy (con jiu jitsu, energía y dolores)
```

## El ciclo de mejora (voz en beta)

La app sale con la voz en beta ([decisión 0008](decisions/0008-beta-con-mejora-continua.md)). Lo que el usuario confirma alimenta al Lab:

```
 parses confirmados (audio + lo que oyó + lo que interpretó + lo que confirmó)
     │  npm run lab:pull (en la PC, con la service role key de evals/.env.local)
     ▼
 evals/audio/gym/  ← casos reales (source: "real")
     │  npm run eval:audio / eval:text
     ▼
 se encuentra el error (oído, cerebro o anclaje) → se arregla → sube PARSER_VERSION
     │
     ▼
 Edge Function con el parser nuevo; lo viejo se puede reprocesar desde recordings
```

## Dónde vive cada cosa

| Pieza | Lugar | Estado |
|---|---|---|
| Catálogo, el libro (ejercicios con cómo se hace, programas, principios) | `packages/catalog/data/*.json`, `packages/core/src/book.ts` | ✅ 174 ejercicios (`CATALOG_VERSION = 8`; la voz conoce 99, [decisión 0016](decisions/0016-el-libro.md)) |
| Esquema del registro (`GymLog` v2) | `packages/catalog/src/gym-log.ts` | ✅ |
| Prompt, pista del oído, validación | `packages/parser/src/{prompt,validate}.ts` | ✅ `PARSER_VERSION = gym-4` (alias personales en el cerebro) |
| Respaldo y anclaje al texto | `packages/parser/src/{fallback,ground,json}.ts` | ✅ |
| Cerebros: Gemini, Cloudflare | `packages/parser/src/providers/` | ✅ |
| Oídos: Whisper (Cloudflare), Gemini | `packages/parser/src/stt/` | ✅ |
| Casos de prueba | `evals/gym/cases.json`, `evals/audio/gym/` | ✅ 38 de texto sintéticos y 13 audios con tu voz (fuera del repo público) |
| Banco de pruebas | `npm run eval:text` / `npm run eval:audio` | ✅ |
| Lab (grabar, revisar, guardar) | `evals/lab-web/` (Worker en Cloudflare), `evals/src/lab-app/` | ✅ Baja con `npm run lab:pull`. Falta bajar de Supabase |
| Cálculos de carga | `packages/core/src/load.ts` | ✅ sRPE, ACWR |
| Qué entrenar hoy: fatiga por zona, recomendación, rutina, avisos de salud | `packages/core/src/{fatigue,recommend,routine,health,body}.ts` | ✅ Con tests ([decisión 0010](decisions/0010-criterio-y-ambiente.md)) |
| Jiu jitsu, cómo llegas, dolores, próximo jiu jitsu, sesiones sin grabación | `supabase/migrations/*_contexto_y_jiu_jitsu.sql` | ✅ Aplicada en la nube |
| Buzón de salida (lo que se anota sin audio) | `apps/mobile/src/lib/{outbox.tsx,outbox-steps.ts,rows.ts}` | ✅ Pasos y mezcla con tests |
| Memoria sin señal (lo último que se leyó) | `apps/mobile/src/lib/cache.ts` | ✅ |
| Tablas del núcleo + bucket `recordings` | `supabase/migrations/*_core_logging.sql` | ✅ Aplicadas en la nube |
| Camino de una grabación (`processRecording`) y su HTTP | `packages/parser/src/{pipeline,edge}.ts` | ✅ Con tests |
| Edge Function `parse-recording` | `supabase/functions/parse-recording/` + bundle (`npm run fn:build`) | ✅ Desplegada (2026-11-12) |
| Guardar el registro anclado y el confirmado en `parses` | `supabase/migrations/*_parses_grounded_and_confirmed.sql` | ✅ Aplicada en la nube |
| Confirmar en una transacción (`confirm_parse`) | `supabase/migrations/*_confirm_parse.sql` | ✅ Aplicada en la nube |
| Reglas de confirmar: preguntas, edición, validación, resumen | `packages/core/src/confirm.ts` | ✅ Con tests |
| Pantallas: entrar, bienvenida, Hoy (qué toca hoy, en su lugar), Diario (sesiones, tu cuerpo, ejercicios), Tú, el entrenador, grabar, Revisar, Entreno (hoja, foco o lista), un ejercicio, jiu jitsu, dolores, contraseña | `apps/mobile/src/app/` (pestañas en `(tabs)/`, barra en `components/TabBar.tsx`) | ✅ Vistas en web con una nube simulada |
| Entreno guiado: borrador, marcar series, qué se guarda | `packages/core/src/guided.ts` | ✅ Con tests |
| Descanso entre series y cuándo subir el peso | `packages/core/src/training.ts` (reloj y aviso en `apps/mobile/src/lib/rest-timer.ts`) | ✅ Con tests |
| Récords, 1RM estimado, tendencia y sesiones por semana | `packages/core/src/records.ts` | ✅ Con tests |
| Ejercicios propios (`u_*`): nombre y zonas, suman a la fatiga | `packages/core/src/own.ts`, `apps/mobile/src/lib/own-exercises.ts` | ✅ Con tests |
| Preferencias (hoja o guiado, kilos o libras, descanso, estilo, tiempo, días de jiu jitsu) | `apps/mobile/src/lib/prefs.ts` (en el teléfono) | ✅ |
| La bienvenida: lo que se pregunta al empezar | `apps/mobile/src/app/bienvenida.tsx`, `packages/core/src/profile.ts` | ✅ Con tests ([decisión 0013](decisions/0013-la-hoja-y-como-entrenas.md)) |
| La hoja: el día de un vistazo y «Salió como en la hoja» | `apps/mobile/src/components/Sheet.tsx`, `packages/core/src/sheet.ts` | ✅ Con tests |
| El peso en la cuenta de cada ejercicio (total, por mano, por lado) | `packages/catalog/data/exercises.json` (`load`), `packages/core/src/weight.ts` | ✅ Con tests |
| El entrenador: de lo que cuentas al plan del día, lectura sin IA, respuestas del historial | `packages/catalog/src/coach-read.ts`, `packages/core/src/coach.ts` | ✅ Con tests ([decisión 0012](decisions/0012-el-entrenador.md)) |
| Señales de alarma y lectura de dolores; lo que toca hoy en un solo lugar (Hoy y el entrenador) | `packages/core/src/alarm.ts`, `painwords.ts`, `today.ts` | ✅ Con tests ([decisión 0085](decisions/0085-senales-de-alarma-y-edad.md)) |
| Edge Function `coach` y su HTTP | `packages/parser/src/coach.ts`, `supabase/functions/coach/`, `supabase/migrations/*_entrenador.sql` | ⏳ Escrita y probada; falta desplegar (flujo «Nube») |
| Semana de descarga y la carta de la semana | `packages/core/src/week.ts` | ✅ Con tests |
| Dictar series (gramática) y el oído del teléfono | `packages/core/src/spoken.ts`, `apps/mobile/src/lib/dictation.ts` | ✅ Gramática con tests; falta probar en un teléfono |
| La nube sin PC (migraciones y funciones) | `.github/workflows/nube.yml` | ⏳ Falta poner los tres secretos |
| APK sin PC | `.github/workflows/apk.yml` → release `apk` ([decisión 0011](decisions/0011-apk-y-uso-diario.md)) | ✅ |
| Tema: los colores del lugar de hoy, claro y oscuro según el teléfono, escala de iOS, títulos en Archivo | `apps/mobile/src/theme.ts`, `lib/place.ts` (ver [`ESENCIA.md`](ESENCIA.md) y la [decisión 0079](decisions/0079-barrio.md)) | ✅ |
| Cercanía al tapete, la semana y el mes en sellos | `packages/core/src/mat.ts` | ✅ Con tests |
| Los lugares, a cuatro horas del día, y la escena de cada día | `apps/mobile/assets/escenas/`, `figures/scenes.ts`, `components/Scene.tsx`; la regla: `packages/core/src/scene.ts`; cómo se hacen: `tools/escenas/` (`build.mjs` los pinta en 3D y `barrio.mjs` los pasa a pixeles) | ✅ Con tests (decisiones [0029](decisions/0029-lugares-y-monitos.md) y [0068](decisions/0068-monitos-y-lugares-con-volumen.md)) |
| El cartel: el bloque de color de Hoy, la hoja y el cierre | `components/Cartel.tsx`, `cartelColors` en `theme.ts` ([decisión 0067](decisions/0067-el-cartel.md)) | ✅ |
| Los monitos en pixel art (con tu cinta) y sus tres estilos | `figures/sprites.ts`, `lib/sprite-grid.ts`, `components/{Sprite,Persona}.tsx`; cómo se hacen: `tools/monito/` | ✅ Con tests |
| Armar tu Atleta (solo en el teléfono) y los recuerdos de tus lugares ([decisión 0080](decisions/0080-atleta-discos-recuerdos.md)) | `lib/buddy.ts`, `lib/keepsakes.ts`, `figures/{hair,keepsakes}.ts`, `components/BuddySheet.tsx`; la regla: `packages/core/src/keepsakes.ts` | ✅ Con tests |
| Los sellos (el busto del monito), los pictogramas de calentar y el cuerpo por zonas (vectores) | `figures/{pictos.ts,body.json}`, `components/{Picto,DayStamp,BodyMap}.tsx`; el cuerpo: `tools/personas/` | ✅ |
| Supabase de mentira (pruebas y vista web) | `apps/mobile/dobles/`, `apps/mobile/metro.config.js` (solo con `ROLAR_DOBLES=1`) | ✅ |
| Recorrido en el emulador de Android | `tools/prueba/recorrido.sh`, `.github/workflows/recorrido.yml` (en cada PR de la app) | ✅ |
| La versión de verdad: contrato con la nube, humo y candado del APK | `tools/prueba/{nube.mjs,humo.sh,apk-real.sh}`, workflows «Humo» y «APK» | ✅ |
| Publicar sin sustos: solo lo que pasó por el emulador; volver atrás; respaldo semanal cifrado; aviso de errores nuevos | `tools/prueba/{probado.sh,errores.mjs}`, `tools/nube/`, `tools/respaldo/`, workflows «OTA», «Volver atrás», «Respaldo» y «Vigilancia» | ✅ |
| Cómo estás: barras por parte del cuerpo y tu fuerza | `packages/core/src/panel.ts`, `components/{BodyPanel,LoadBar}.tsx` | ✅ |
| «No me tocaba» (en «Cambiar el día»): acomoda el día y queda anotado en el teléfono | `packages/core/src/misses.ts`, `lib/misses.ts` | ✅ |
| Calentar y estirar con dibujos y reloj | `packages/core/src/guide.ts`, `figures/moves.ts`, `components/MoveFigure.tsx`, `app/guia/paso.tsx` | ✅ |
| Tope diario de la IA por persona, en un contador que la app no puede tocar | `supabase/migrations/*_topes_que_no_se_borran.sql`, `take_ai_turn` | ⏳ Con tests; se aplica al mergear ([decisión 0069](decisions/0069-lista-para-ensenarla.md)) |
| Fechas en español, semana y línea de cierre | `packages/core/src/{dates,progress}.ts` | ✅ Con tests |
| Cola sin conexión (audio en Documentos, estado en SQLite) | `apps/mobile/src/lib/{uploads.tsx,upload-steps.ts}` | ✅ Pasos con tests |
| BJJ: sesiones (tipo, minutos, esfuerzo) | `bjj_sessions` | ✅ Cuentan para la fatiga |
| BJJ: posiciones, técnicas, mapa | `packages/core/src/bjjmap.ts` y `bjjtech.ts`; `app/(tabs)/mapa.tsx`, `app/tecnica/[id].tsx` | ✅ Siete posiciones y seis técnicas, por cinta; el gym de cada una se lee al tocarla |

## Las capas que entienden cómo habla la gente

1. **Lo que la IA ya sabe.** Los modelos conocen el gym. El catálogo les da los ids, no les limita el vocabulario.
2. **Catálogo global.** Contiene los alias curados. Un alias que apunte a dos ejercicios hace fallar los tests.
3. **Alias personales** (`user_aliases`). Se aprenden de cada corrección y llegan a tres lugares: la pista del oído, el prompt del cerebro y el anclaje. Lo que ya corregiste una vez no se vuelve a preguntar.
4. **Sugerencias comunitarias** (`alias_suggestion_votes`). Cada usuario cuenta un voto como máximo. Cuando muchos corrigen igual, se propone un alias global, que revisa una persona antes de entrar al catálogo.
5. **Ejercicios propios** (`user_exercises`, id `u_*`). Lo que no existe en el catálogo no se pierde y sigue contando para la carga.

## Reglas que no se rompen

La [oficina de seguridad](oficinas/seguridad.md) las revisa sola (`npm run oficina -- seguridad`), y la
[oficina técnica](oficinas/tecnica.md), que lo que propone tenga sentido y que la app responda.

Las reglas están en `CLAUDE.md`. Las decisiones y sus razones, en [`docs/decisions/`](decisions/).
