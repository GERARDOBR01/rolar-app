# Oficina técnica

Cuida que Rolar haga bien su trabajo: ser el preparador de quien no tiene uno. Eso son tres cosas: que **lo que propone tenga
sentido semana tras semana**, que **la app responda** en un teléfono modesto y con mala señal, y que **no pierda nada ni estrese**.

## Cómo revisa

| Quién | Qué hace | Dónde |
|---|---|---|
| **Los atletas** | 91 semanas distintas de gym y tapete obedecen a Rolar doce semanas. Se busca lo que un preparador no firmaría: una parte olvidada, pocas o demasiadas series, un peso que no avanza, días de más, sesiones que no caben en tu tiempo, un dolor, una enfermedad, un torneo | `packages/core/src/atletas.test.ts` |
| **Los parecidos** | 765 días contra uno casi igual: con el historial en desorden, ocho semanas después, con menos energía, con un dolor o habiendo rolado ayer | `packages/core/src/parecidos.test.ts` |
| **El robot** | Usa la app como alguien con prisa: sin señal, con la red lenta, de un día para otro, con tres años de datos y un procesador seis veces más lento, a toques al azar, con prisa (tres toques a la vez) en un teléfono de 320 puntos, encima de la versión que ya está en los teléfonos, y al avisar de la voz antes del micrófono | `tools/oficinas/tecnica/robot.mjs`, flujo «Robot» |
| **Las reglas** | Que lo ya arreglado no regrese y que lo que viene se sepa antes | `tools/oficinas/tecnica/reglas.mjs` |
| **El recorrido** | La app compilada, en un Android | `tools/prueba/recorrido.sh` |

El flujo «Robot» corre en cada cambio de la app, antes de mandar una actualización a los teléfonos y cada lunes.

## Las reglas

| Regla | Qué revisa |
|---|---|
| `dia-vivo` | Las pestañas saben que cambió el día aunque la app se quede abierta |
| `errores-claros` · `nada-se-borra-solo` | Nada en inglés ni crudo; nada tuyo se borra sin preguntar |
| `lo-guardado-al-dia` | Lo que llega de la nube mientras la pantalla se pinta no se pierde ([decisión 0074](../decisions/0074-un-toque-y-lo-guardado.md)) |
| `salir-sin-ciclo` | «¿Salir sin guardar?» deja salir: antes tumbaba la app, y lo encontraron los toques al azar |
| `lecturas` · `memoria` | Cada lectura tiene límite de tiempo; lo guardado entra y sale por un solo lado |
| `publicar` · `ideas` | La app no sale antes que su base y se publica lo que se revisó; ninguna idea se da por hecha sin auditoría ni prueba |
| `ventana` · `pruebas` | Los atletas ven lo mismo que la app, y nadie apaga una prueba |
| `guiones` · `peso` · `fechas` | Lo que corre en GitHub se puede correr, la app no engorda y nada vence sin aviso |
| `piezas` · `ramas` | Cada pieza de la [fábrica](proceso.md) tiene solo sus poderes; una rama terminada no se queda |
| `actualizaciones` · `principal` | Lo que se arregla sí llega a los teléfonos, y main está en verde |

## Correrlo a mano

```bash
npm run oficina -- tecnica
npx vitest run packages/core/src/atletas.test.ts
cd apps/mobile && ROLAR_DOBLES=1 EXPO_PUBLIC_SUPABASE_URL=https://prueba.supabase.co EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_prueba npx expo export --platform web --output-dir /tmp/rolar-web && cd ../..
node tools/oficinas/tecnica/robot.mjs --app=/tmp/rolar-web --fotos=/tmp/fotos
```

Un límite que no se cumple se arregla en la app. Subirlo es una decisión, y va escrita.

## Lo que queda fuera, y por qué

- **Un atleta inventado no se cansa ni se aburre.** Hay 48 que faltan, dejan sesiones a medias y escogen otra cosa
  (`people.test.ts`), pero lo que se siente solo lo dice gente. Está lista la [prueba con gente](prueba-con-gente.md); falta hacerla.
- **Con cinco clases de rolas fuertes** salen unas tres sesiones de gym por semana aunque marques cuatro o más: casi siempre vienes
  cargado, y empujar sería peor.
- **Sin día fuerte se queda** quien hace rolas duras a diario, y quien solo va al gym en vísperas de clase. El peso sí sube. El día
  fuerte antes de clase ([decisión 0073](../decisions/0073-dia-fuerte-y-uso-real.md)) es práctica de preparadores: falta que lo lea un entrenador.
- **Principiante sin equipo:** en cuerpo completo no hay femoral, porque el catálogo no tiene uno a su nivel.
- **El navegador no es un teléfono.** El robot mide con el procesador frenado; el gesto, el teclado y la batería los ve el recorrido en
  Android y una persona. En iPhone no se ha probado.
- **La voz** se mide aparte (`evals/`): `gym-5` espera su medición antes de salir.

## Revisión a mano

Cada tres meses (la regla «fechas» avisa): una semana de uso propio anotando cada vez que Hoy se equivocó o hizo esperar.
