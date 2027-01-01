# Ideas: qué se propuso y en qué quedó

La salida de las estaciones 1 a 3 del [modo industria](proceso.md). La regla `ideas` de la oficina técnica no deja dar una por hecha sin
auditoría y sin una prueba que exista. Estados: hecha, elegida, en espera, descartada.

## Primera ronda (26 de diciembre de 2026)

Tres investigadores (atleta, pruebas, experiencia) y un auditor de seguridad. Las razones están en la
[decisión 0075](../decisions/0075-primera-ronda-de-ideas.md).

| Idea | De quién | Auditoría | Estado | Prueba o qué falta | Desde |
|---|---|---|---|---|---|
| A un menor de edad no se le pide bajar de peso; sin saber la edad, tampoco | Atleta | pasa con condiciones | hecha | `packages/core/src/weigh-in.test.ts` | 2026-12-26 |
| Lo que dejó una versión más nueva espera en el buzón, no se borra | Pruebas | pasa con condiciones | hecha | `apps/mobile/src/lib/outbox-queue.test.ts` | 2026-12-26 |
| Revisar por dentro el paquete y la nube antes de publicar | Pruebas | pasa con condiciones | hecha | `tools/prueba/paquete-real.test.mjs` | 2026-12-26 |
| Las migraciones no salen sin sus pruebas, y si no se aplican sale en rojo | Seguridad | pasa | hecha | `tools/oficinas/tecnica/reglas.test.mjs` | 2026-12-26 |
| Saber qué actualización trajo un error | Pruebas | pasa con condiciones | hecha | `apps/mobile/src/lib/error-text.test.ts` | 2026-12-26 |
| Miles de días del motor contra uno parecido | Pruebas | pasa con condiciones | hecha | `packages/core/src/parecidos.test.ts` | 2026-12-26 |
| Hoy hay clase y algo te duele: qué hacer en el tapete | Atleta | pasa con condiciones | hecha | `packages/core/src/recommend.test.ts` | 2026-12-26 |
| La comparación de tu semana espera 28 días, y un día suave cuenta como suave | Atleta | pasa | hecha | `packages/core/src/health.test.ts` | 2026-12-26 |
| El ejercicio que agregas llega con tu última vez, y primero los recientes | Experiencia | pasa con condiciones | hecha | `packages/core/src/guided.test.ts` | 2026-12-26 |
| Un toque es una serie, y se puede deshacer | Experiencia | pasa con condiciones | hecha | `tools/oficinas/tecnica/robot.mjs` | 2026-12-26 |
| El descanso sigue si sales de la pantalla; al salir de la cuenta no queda ningún aviso | Experiencia | pasa con condiciones | hecha | `tools/oficinas/tecnica/robot.mjs` | 2026-12-26 |
| Llevarte tus datos en un archivo | Experiencia | pasa con condiciones | hecha | `packages/core/src/export.test.ts` | 2026-12-26 |
| «Me pegué en la cabeza» o «me dormí en un estrangulamiento» | Atleta | pasa con condiciones | en espera | Decide el dueño: dato de salud nuevo, y los textos los tiene que leer alguien de salud | 2026-12-26 |
| Preguntar la edad al crear la cuenta | Seguridad | pasa con condiciones | hecha | `tools/oficinas/tecnica/robot.mjs` | 2026-12-26 |
| Una pregunta opcional de esfuerzo al terminar el gym | Atleta | pasa con condiciones | en espera | Ya se puede poner en la lista; ver con uso real si hace falta | 2026-12-26 |
| Migraciones en un Postgres de verdad dentro de CI | Pruebas | pasa con condiciones | en espera | Ya se prueban desde cero en PGlite; falta lo propio de Supabase | 2026-12-26 |
| «Me duele» a medio ejercicio conserva las series que ya hiciste | Seguridad | pasa | hecha | `packages/core/src/guided.test.ts` | 2026-12-26 |
| El recorrido dice de quién fue cada caída y ve los cierres nativos | Técnica | pasa | hecha | `tools/prueba/logcat.test.mjs` | 2026-12-26 |
| Publicar primero a un porcentaje de teléfonos | Pruebas | pendiente | descartada | Con tan poca gente un 10 % no enseña nada; volver a verla con más de 100 personas | 2026-12-26 |
| Regresar solo de versión si suben los errores | Pruebas | pendiente | descartada | Con pocos datos se equivocaría; el flujo «Volver atrás» lo decide una persona | 2026-12-26 |
| Puntaje de riesgo de lesión o de recuperación | Atleta | pendiente | descartada | Sin respaldo suficiente, y agrega estrés | 2026-12-26 |
| Guía para cortar agua antes del pesaje | Atleta | pendiente | descartada | Es para hacerse con un profesional presente | 2026-12-26 |
| Rankings, rachas diarias o red social | Experiencia | pendiente | descartada | Va contra la esencia | 2026-12-26 |

## Segunda ronda (26 de diciembre de 2026): ¿un avanzado le confiaría su rutina?

Dos peones, uno de gym y otro de tapete, y el auditor. **Los dos dieron 5 de 10.** Las razones de lo hecho, en la
[decisión 0077](../decisions/0077-lo-que-pide-un-avanzado.md). Las quejas de otras apps salieron de pocas reseñas: orientan, no prueban.

| Idea | De quién | Auditoría | Estado | Prueba o qué falta | Desde |
|---|---|---|---|---|---|
| El rango de repeticiones no se encoge al subir de peso | Peón de gym | pasa con condiciones | hecha | `packages/core/src/range.test.ts` | 2026-12-26 |
| Al fallo, solo los aislados | Peón de gym | pasa con condiciones | hecha | `packages/core/src/avanzados.test.ts` | 2026-12-26 |
| Un torneo viejo o lejano no quita la semana ligera | Peón de tapete | pasa | hecha | `packages/core/src/avanzados.test.ts` | 2026-12-26 |
| Cuello, tronco y cadera también en el campamento | Peón de tapete | pasa | hecha | `packages/core/src/avanzados.test.ts` | 2026-12-26 |
| Un torneo de seis horas no carga como seis horas de lucha | Peón de tapete | pasa con condiciones | hecha | `packages/core/src/avanzados.test.ts` | 2026-12-26 |
| Volver a ofrecer la semana ligera si no la tomaste | Peón de gym | pasa con condiciones | elegida | Cada cinco semanas y como oferta; contar bien con el historial recortado del teléfono | 2026-12-26 |
| La aproximación también en el guiado y en otros músculos | Peón de gym | pasa con condiciones | elegida | Solo consejo: no cuenta como serie, volumen ni récord | 2026-12-26 |
| Un día fuerte para quien rueda a diario | Peón de tapete | pasa con condiciones | en espera | Con seis clases por semana, sus 35 sesiones de gym en 12 semanas salen suaves. Simular una regla y que la lea un entrenador | 2026-12-26 |
| Dar prioridad a uno o dos músculos | Peón de gym | pasa con condiciones | en espera | Cambiar series de lugar, no sumarlas; que lo lea un entrenador | 2026-12-26 |
| Contar cuántas luchas hubo en un torneo | Peón de tapete | pasa con condiciones | en espera | Es un dato nuevo; por ahora hay un tope | 2026-12-26 |
| Volver a rodar por pasos después de un dolor | Peón de tapete | no pasa | descartada | Hasta que lo escriba o lo revise un fisioterapeuta | 2026-12-26 |
| Cambiar ejercicios solo, cada tanto | Peón de gym | pendiente | descartada | Es queja en otras apps y no deja ver si avanzas | 2026-12-26 |

## Tercera ronda (27 de diciembre de 2026): la cara de Rolar

Tres peones buscaron referencias. Lo que encontraron y las tres direcciones, en [`docs/research/marca.md`](../research/marca.md).

| Idea | De quién | Auditoría | Estado | Prueba o qué falta | Desde |
|---|---|---|---|---|---|
| Los botones con medida escrita llegan a 44 puntos | Oficina de diseño | pasa con condiciones | hecha | `tools/oficinas/diseno/reglas.test.mjs` y `apps/mobile/src/lib/touch.test.ts`. Los tres vetos, corregidos y revisados otra vez. En las filas de series, ± llega a 44 de alto pero no de ancho: no cabe | 2026-12-27 |
| Nueva identidad: Barrio, con el Atleta | Oficina de diseño | pasa con condiciones | hecha | `apps/mobile/src/theme.test.ts` y `apps/mobile/src/figures/sprites.test.ts` ([decisión 0079](../decisions/0079-barrio.md)). El primer veto (la hora no se leía en la Academia de día) se corrigió | 2026-12-27 |
| Los discos de un lado de la barra, dibujados | El dueño | pasa con condiciones | hecha | `packages/core/src/plates.test.ts` ([decisión 0080](../decisions/0080-atleta-discos-recuerdos.md)) | 2026-12-27 |
| Armar tu Atleta: piel, pelo y peinado, solo en el teléfono | El dueño | pasa con condiciones | hecha | `apps/mobile/src/lib/buddy.test.ts` | 2026-12-27 |
| Recuerdos en tus lugares, y el gato | El dueño | pasa con condiciones | hecha | `packages/core/src/keepsakes.test.ts` | 2026-12-27 |
| Quitar «OSS» del estandarte de la academia | Peón de diseño | pendiente | en espera | Salió al vestir los lugares (`tools/escenas/barrio.mjs`) | 2026-12-27 |
| La gráfica «Sesión a sesión» no deja ver si avanzas | Oficina de diseño | pendiente | en espera | Enseñar antes y después | 2026-12-27 |
| Comida parece una tabla; Rutinas y Pegar se ven vacías | Oficina de diseño | pendiente | en espera | Enseñar antes y después | 2026-12-27 |

## Cuarta ronda (1 de enero de 2027): Hoy, la cara A

La pidió el dueño: primero que sea confiable, luego que te meta en el lugar. Después, recordatorios y rutinas.

| Idea | De quién | Auditoría | Estado | Prueba o qué falta | Desde |
|---|---|---|---|---|---|
| Hoy, la hoja y «Tu cuerpo» no se contradicen; fuerte, normal y suave; el porqué y cuánto tarda | El dueño | pasa con condiciones | hecha | `packages/core/src/care.test.ts` y `apps/mobile/src/lib/sheet-params.test.ts` ([decisión 0086](../decisions/0086-hoy-confiable.md)) | 2027-01-01 |
| Sacar del día lo que viene cargado | Dama | no pasa | descartada | Dejaba la espalda corta y llenaba el hueco de cuello | 2027-01-01 |
| Falla: en un día suave, «Guardar como rutina» le quita series a tu rutina | Alfil | pasa con condiciones | hecha | `packages/core/src/keep.test.ts` ([decisión 0088](../decisions/0088-editar-tu-rutina.md)) | 2027-01-01 |
| El Atleta se ve como vienes, y Hoy con menos renglones ([0087](../decisions/0087-hoy-inmersiva.md)) | El dueño | pasa con condiciones | hecha | `packages/core/src/look.test.ts`, `apps/mobile/src/figures/sprites.test.ts`, `apps/mobile/src/figures/alive.test.ts`, `tools/oficinas/tecnica/robot.mjs` | 2027-01-01 |
| Recordarte volver cuando llevas días sin gym | El dueño | pasa con condiciones | hecha | `packages/core/src/reminders.test.ts` y `apps/mobile/src/lib/gym-reminder.test.ts` ([decisión 0089](../decisions/0089-avisos-sin-culpa.md)). Falta verla en un teléfono | 2027-01-01 |
| Rutinas según tu vida: días, tiempo, equipo y gusto | El dueño | pendiente | en espera | Recaudar primero | 2027-01-01 |
| Editar tu rutina desde la hoja | El dueño | pasa con condiciones | hecha | `packages/core/src/keep.test.ts` y `tools/oficinas/tecnica/robot.mjs` ([decisión 0088](../decisions/0088-editar-tu-rutina.md)) | 2027-01-01 |
| Falla: tras una pausa larga, la segunda vez pide el peso de antes y hasta propone subir | Peón | pasa con condiciones | hecha | `packages/core/src/routine.test.ts` ([decisión 0090](../decisions/0090-volver-y-sin-equipo.md)) | 2027-01-01 |
| «Sin equipo» de verdad, en la hoja de Rolar | Peón | pasa con condiciones | hecha | `packages/core/src/routine.test.ts` ([decisión 0090](../decisions/0090-volver-y-sin-equipo.md)). Falta en las rutinas tuyas, con el porqué de cada cambio | 2027-01-01 |
| Cuerpo completo según los días que de verdad vas | Peón | pasa con condiciones | en espera | Cambiaba de formato de 7 a 10 veces en 26 semanas; con margen, de 2.5 a 4 | 2027-01-01 |
| «Estoy de viaje»: sin equipo solo por hoy | Peón | pendiente | en espera | Después de «Sin equipo» | 2027-01-01 |
| Falla: lo que agregas después de «Cambió algo» no se guarda | Peón | pasa con condiciones | hecha | `packages/core/src/guided.test.ts` y `tools/oficinas/tecnica/robot.mjs` ([decisión 0088](../decisions/0088-editar-tu-rutina.md)) | 2027-01-01 |
| Proponer subir también en pirámide | Alfil | pendiente | en espera | Con pesos mezclados la hoja nunca propone subir, y lo que subes a mano en un día suave no cuenta | 2027-01-01 |
| Falla: usarla semanas seguidas como otra persona (estancarse por obedecer, sin pesos, micrófono que borra la hoja, mirar era empezar) | Alfil | pasa con condiciones | hecha | `packages/core/src/uso.test.ts`, `packages/core/src/draft-weight.test.ts` y `tools/oficinas/tecnica/robot.mjs` (decisiones [0091](../decisions/0091-la-hoja-no-pierde-nada.md) y [0092](../decisions/0092-lo-que-salio-al-usarla.md)). Falta oír el micrófono en un teléfono | 2027-01-01 |
| Al volver de más de dos meses, decir «Vas volviendo» en vez de «Vienes de días duros» | Alfil | pendiente | en espera | El día suave está bien; la razón no es la real | 2027-01-01 |
| Detalles de la hoja: pasada la medianoche tarda 6 h en salir como pendiente, «Me duele» con Deshacer puede cambiar el día, y con dolor de rodilla quedan dos pesos muertos rumanos seguidos | Alfil | pendiente | en espera | Ninguno pierde un entreno | 2027-01-01 |
| Pegar rutina: «Día 1 - Lunes: Pecho» y «Pierna (martes)» conservan el día | Alfil | pendiente | en espera | Se cambia a mano en Tus rutinas | 2027-01-01 |
| Después de entrenar, Hoy pierde «Me duele» y «Anotar jiu jitsu»; y quien dijo 60 minutos ve días de 75 y 80 | Alfil | pendiente | en espera | Lo vio la revisión de experiencia | 2027-01-01 |
| «Iniciar entreno»: ver la hoja sin empezar y que la app se ponga en modo gym | El dueño | pasa con condiciones | elegida | `packages/core/src/guided.test.ts` y `tools/oficinas/tecnica/robot.mjs`. Falta verla en un teléfono ([decisión 0093](../decisions/0093-modo-gym.md)) | 2027-01-01 |
| Decir también qué pasa con la copia hacia iPhone (`cross-platform-transfer`, Android 16 QPR2) | Seguridad | pendiente | en espera | Hoy no hay app de iPhone a la que pasar nada. Falta confirmar en la ayuda de Android qué pasa si la sección no está ([decisión 0096](../decisions/0096-sin-copia-entre-telefonos.md)) | 2027-01-01 |
| Salir de la cuenta y el archivo de tus datos no dicen si hay audios sin subir | Seguridad | pendiente | en espera | Hoy solo cuentan lo del buzón (`tu.tsx`). No se pierden: siguen en el teléfono | 2027-01-01 |
| El mismo dolor marcado en dos teléfonos sale como «la nube no lo aceptó» | Seguridad | pendiente | en espera | Juntarlos en vez de avisar | 2027-01-01 |
| La bienvenida se salta una pregunta si tocas dos opciones muy rápido, y un peso absurdo ahí se ignora sin decirlo | Seguridad | pendiente | en espera | Lo vio la revisión en frío | 2027-01-01 |
| Revisar lo de la voz: «atrás» pierde tus correcciones sin preguntar | Seguridad | pendiente | en espera | El editor de rutinas sí pregunta | 2027-01-01 |
| Con el cerebro caído, cada reintento vuelve a oír el mismo audio | Alfil | pendiente | en espera | Guardar lo que ya se oyó y repetir solo el cerebro. Hasta 12 veces; lo frena el tope del día ([decisión 0099](../decisions/0099-la-voz-por-minutos.md)) | 2027-01-01 |
