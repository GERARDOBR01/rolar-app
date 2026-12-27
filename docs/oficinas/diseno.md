# Oficina de diseño

Cuida que Rolar **se vea y hable como Rolar** en todo lo que ve la gente: la app, su ícono, los correos, la página y las piezas de la
campaña. La referencia es [la esencia](../ESENCIA.md); los colores salen de `apps/mobile/src/theme.ts`.

## Las reglas

| Regla | Qué revisa |
|---|---|
| `colores` · `estilos` | Los colores salen de `theme.ts` y cambian entre claro y oscuro |
| `voz` | De tú, sin signos de admiración ni emojis |
| `tacto` · `con-nombre` | Lo que se toca mide 44 puntos, y un botón con solo un dibujo dice qué hace al lector de pantalla |
| `contraste` | Cada letra llega a 4.5 sobre su fondo, en los seis lugares, en claro y en oscuro |
| `sin-morado` | La paleta de antes no regresa: ni en la app, ni en los correos, ni en las páginas, ni en la campaña |
| `logo` | Los íconos salen de `tools/marca/logo.mjs` y Android no les corta nada ([decisión 0081](../decisions/0081-el-logo.md)) |
| `arranque` | El fondo del ícono es el del logo y la app arranca en el color con el que abre |
| `correos` | Colores de `theme.ts`, que se lean y sin lo que Gmail quita |

`sin-morado`, `arranque` y `correos` nacieron de un descuido real: el 27 de diciembre de 2026 la app ya era Barrio, y su ícono, sus correos y su
página seguían en morado.

```bash
npm run oficina -- diseno
```

## Lo que no ve una máquina

- **Fotos y dibujos.** `sin-morado` lee colores escritos: una captura vieja no la ve. Si cambia una pantalla de la página, corre
  `tools/marca/capturas.mjs`.
- **Lo que ya está publicado.** La página vive en otro repo, y los correos, en el panel de Supabase: se cambian a mano
  ([los correos](../correos.md)).
- **Un botón hecho con un componente propio** que reciba el dibujo por fuera. El robot de la oficina técnica lo ve en la app abierta.
- **Si gusta.** Eso lo dice el dueño, y luego la [prueba con gente](prueba-con-gente.md).

## Revisión a mano

Al cambiar una pantalla, el logo o un color: verlo en claro y oscuro, en un teléfono chico y con la letra grande. El ícono, también redondo, en
un solo color y a 24, 48 y 96 px (`node tools/marca/logo.mjs --ver=foto.png`).

## Lo que decide siempre el dueño

El logo, la paleta, el nombre y publicar: la página, los correos y la ficha de Google Play.
