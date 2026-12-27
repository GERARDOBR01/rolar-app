# Las oficinas

Rolar se cuida como una empresa con oficinas: cada una tiene su área, sus reglas y su propia revisión automática. Ninguna da algo
por bueno de palabra: o lo comprueba una prueba, o queda escrito como lo que falta.

| Oficina | De qué responde | Estado |
|---|---|---|
| [Seguridad](seguridad.md) | Que nadie vea, cambie o borre lo ajeno, y que una sola cuenta no tumbe lo de todos | Abierta |
| [Técnica](tecnica.md) | Que lo que propone tenga sentido, que responda y que no pierda nada | Abierta |
| Diseño | Que se vea y hable como Rolar | Sigue. Ya corren sus tres reglas de estilo: colores, voz y estilos |
| [Leyes](leyes.md) | Que Rolar cumpla lo que promete, lo que pide la ley y lo que piden las tiendas | Abierta |

**Cómo trabajan**

- **En cada cambio** (CI): las reglas que dependen del código. Si una falla, no pasa.
- **Dos veces al día** (Vigilancia): además, la nube de verdad. Si algo falla, sale en rojo y GitHub manda un correo.
- **Cada lunes** (Oficinas): también los **avisos** salen en rojo. Un aviso es algo que hoy no falla y va a fallar.
- **A mano:** `npm run oficina -- seguridad` (o `tecnica`, `diseno`, `leyes`).

**La línea completa**, de la idea a los teléfonos, y qué puede cada pieza (rey, dama, torre, alfil, caballo y peón): [modo industria](proceso.md).

**El guardián**

`npm run guardian` decide si una rama se puede mergear a main, que es lo que manda la app a los teléfonos. Mira el commit exacto y
contesta una de tres:

- **Mergea:** las cuatro oficinas sin fallas, y CI, el robot y el recorrido en Android en verde sobre ese mismo commit.
- **Dudoso:** nada falla, pero toca algo que decide el dueño: una migración que borra o abre datos, la privacidad, la app nativa, un
  paquete nuevo, un permiso o un secreto en un flujo, un riesgo aceptado, pruebas de menos o un id del catálogo que desaparece.
- **No:** algo falla o no se ha probado. Lo que no pudo revisar cuenta aquí: un guardián que no ve no abre la puerta.

**Las reglas de las reglas**

1. Una regla existe por un ataque o un descuido concreto, y tiene una prueba que lo rompe a propósito y comprueba que se da cuenta.
2. Lo que no se pudo revisar se dice, y no suma.
3. Lo que se acepta lleva su razón y su fecha de vencimiento.
4. La nota sale de contar. Si hay una falla, no es 10.

Para abrir una oficina: `tools/oficinas/<nombre>/reglas.mjs` (exporta `reglas`), su prueba, y agregarla en `tools/oficinas/revisar.mjs`.
