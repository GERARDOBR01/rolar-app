<p align="center">
  <img src="tools/marca/play/icono-512.png" width="96" alt="El ícono de Rolar: un puño vendado que levanta una mancuerna">
</p>

# Rolar

**Tu gym no sabe que peleas. Rolar sí.** Es una app de gym para Android para quien también entrena jiu jitsu. Cada día te dice
qué toca en el gym y por qué, según cuándo ruedas, cómo llegas y lo que te duele.

[La página](https://gerardobr01.github.io/rolar/) · [Privacidad](https://gerardobr01.github.io/rolar/legal/) ·
[Términos](https://gerardobr01.github.io/rolar/legal/terminos.html) · [Contacto](mailto:palestra.dev@gmail.com)

<p align="center">
  <img src="docs/capturas/gym.jpg" width="200" alt="Día de gym: cuerpo completo y suave, porque mañana hay jiu jitsu">
  <img src="docs/capturas/me-duele.jpg" width="200" alt="Con el hombro marcado, el día queda sin ejercicios que lo carguen">
  <img src="docs/capturas/hoy.jpg" width="200" alt="Día de jiu jitsu, con tu intención para la clase">
</p>
<p align="center">
  <img src="docs/capturas/hoja.jpg" width="200" alt="La hoja del día, con el peso de cada ejercicio">
  <img src="docs/capturas/hecho.jpg" width="200" alt="El cierre del entreno">
  <img src="docs/capturas/mapa.jpg" width="200" alt="El mapa de jiu jitsu: las posiciones y cómo se conectan">
</p>

_Las capturas usan datos inventados._

## Qué hace

- **Acomoda el gym al tapete.** Antes de rolar, la pierna y la espalda van con menos series y sin llegar al fallo.
- **Cambia si algo te duele.** Lo marcas y se quitan los ejercicios que cargan esa zona.
- **La hoja del día.** El entreno completo de un vistazo, o serie por serie con el descanso. También puedes contarlo con
  la voz (en beta).
- **Tus rutinas.** Créalas, pega la de tu entrenador o toma un programa del libro, con más de 150 ejercicios y cómo se hacen.
- **Tu jiu jitsu.** Anotas la clase y en qué quieres trabajar; el día de la siguiente, Rolar te lo pone enfrente.
- **Sin internet.** Lo que anotas se sube cuando vuelve la señal.
- **Health Connect, si quieres.** Con tu sueño y tu pulso en reposo calcula cómo llegas. Esos datos no salen del teléfono.

Rolar no diagnostica. Si algo duele fuerte o dura más de una semana, que lo vea un profesional. Es para quien tiene
18 años o más.

## Estado

En pruebas. Todavía no está en Google Play y no hay descarga pública.

## Apoyar

- **Pruébala.** Si tienes 18 o más, entrenas jiu jitsu y usas Android, escribe a
  [palestra.dev@gmail.com](mailto:palestra.dev@gmail.com?subject=Quiero%20probar%20Rolar).
- **Revísala.** Falta que un fisioterapeuta lea la parte de dolores, un entrenador la de cargas y un profe el mapa de jiu jitsu.
- **Pásala** a alguien de tu academia que también levante: [gerardobr01.github.io/rolar](https://gerardobr01.github.io/rolar/).

¿Encontraste una falla de seguridad? [Cómo avisar](.github/SECURITY.md).

## In English

**Rolar is the gym app that knows when you roll.** An Android strength training app for BJJ athletes, in Spanish only for
now. Every day it tells you what to train based on your week, how you feel and your mat schedule (fewer leg and back
sets, nothing to failure, the day before you spar). If something hurts, one tap swaps the exercises that load it. It keeps
your jiu jitsu notes, works offline and can read sleep and resting heart rate from Health Connect (that data never leaves
the phone). Adults only. Not released yet.

Built with Expo (React Native), TypeScript and Supabase. Source-available under
[PolyForm Strict 1.0.0](LICENSE): you may read and study it, not use it commercially or redistribute it.

## Licencia

Código visible, no código libre: [PolyForm Strict 1.0.0](LICENSE). Puedes leerlo y estudiarlo; no puedes usarlo con
fines comerciales, publicar copias ni versiones modificadas, ni usar el nombre o el arte. Detalle en
[LICENCIA.md](LICENCIA.md). Copyright (c) 2026 Gerardo Barrera.

## Cómo está hecha

La construye Gerardo Barrera, con ayuda de Claude (IA).

- **Lógica aparte de las pantallas.** Lo que decide qué toca hoy son funciones puras en `packages/core`, con sus pruebas.
- **Primero el teléfono.** Lo que anotas se guarda ahí y sube cuando hay señal.
- **Datos de cada quien.** Cada tabla con datos de usuario tiene seguridad por fila (RLS) en Supabase.
- **La IA se puede cambiar.** La voz pasa por un adaptador en las Edge Functions.
- **El arte se genera con código.** El Atleta y los lugares en pixel art salen de guiones en `tools/`.
- **Pruebas antes de publicar.** GitHub Actions corre las pruebas, abre la app en un emulador de Android y vigila la nube.
- **Decisiones por escrito.** Cada una, con su razón, en [`docs/decisions/`](docs/decisions/).


| Carpeta | Qué hay |
|---|---|
| `apps/mobile` | La app: Expo (React Native + TypeScript, Expo Router) |
| `packages/core` | La lógica pura y probada: qué toca hoy, dolores, progresión, racha, recompensas |
| `packages/catalog` | El catálogo de ejercicios y el libro, como datos validados con Zod |
| `supabase` | Migraciones SQL (con RLS en cada tabla) y Edge Functions |
| `evals` | Casos de prueba del parser de voz |

Cómo encaja todo: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md). El carácter de la app: [`docs/ESENCIA.md`](docs/ESENCIA.md).
Las decisiones y sus razones: [`docs/decisions/`](docs/decisions/).

## Desarrollo

Solo hace falta Node 20 o más y Git.

```bash
git clone https://github.com/GERARDOBR01/rolar-app.git
cd rolar-app
npm install
npm run typecheck
npm test
```

Para la app, copia `.env.example` a `apps/mobile/.env.local` y rellénalo. Después, `npm run mobile`.

### Base de datos

Supabase en la nube (plan gratis), sin base local. Los cambios de esquema solo con migraciones, y nunca se edita una
migración ya aplicada:

```bash
npm run db:new -- nombre_del_cambio   # crea supabase/migrations/<fecha>_nombre_del_cambio.sql
npm run db:push                       # aplica las migraciones pendientes en la nube
npm run db:status                     # qué migraciones están aplicadas
```

### El APK

Lo compila GitHub Actions en cada push a main (`.github/workflows/apk.yml`) y queda como borrador de release, visible
solo para el dueño. El paquete para Google Play sale de `play.yml`.
