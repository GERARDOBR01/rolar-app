# Las oficinas

Rolar se cuida como una empresa con oficinas: cada una tiene su área, sus reglas y su propia revisión automática. Ninguna da algo
por bueno de palabra: o lo comprueba una prueba, o queda escrito como lo que falta.

| Oficina | De qué responde | Estado |
|---|---|---|
| [Seguridad](seguridad.md) | Que nadie vea, cambie o borre lo ajeno, que una sola cuenta no tumbe lo de todos, y que las otras oficinas sí revisen | Abierta |
| [Técnica](tecnica.md) | Que lo que propone tenga sentido, que responda y que no pierda nada | Abierta |
| [Diseño](diseno.md) | Que se vea y hable como Rolar | Abierta |
| [Leyes](leyes.md) | Que Rolar cumpla lo que promete, lo que pide la ley y lo que piden las tiendas | Abierta |

**Cómo trabajan**

- **En cada cambio** (CI): las reglas de todas que dependen del código. Si una falla, no pasa.
- **Dos veces al día** (Vigilancia): las que miran la red y la nube de verdad. Si algo falla, sale en rojo y GitHub manda un correo.
- **Cada lunes** (Oficinas): también los **avisos** salen en rojo. Un aviso es algo que hoy no falla y va a fallar.
- **A mano:** `npm run oficina -- seguridad` (o `tecnica`, `diseno`, `leyes`). Con `todas` se juntan: un renglón por oficina, lo que hay
  que arreglar y, al final, qué quedó sin revisar y por qué.

**La línea completa**, de la idea a los teléfonos, y qué puede cada pieza (rey, dama, torre, alfil, caballo y peón): [modo industria](proceso.md).

**El guardián**

`npm run guardian` decide si una rama se puede mergear a main, que es lo que manda la app a los teléfonos. Mira el commit exacto y
contesta una de tres:

- **Mergea:** las cuatro oficinas sin fallas, y CI, el robot y el recorrido en Android en verde sobre ese mismo commit.
- **Dudoso:** nada falla, pero toca algo que decide el dueño: una migración que borra o abre datos, la privacidad, la app nativa, un
  paquete nuevo, un permiso o un secreto en un flujo, un riesgo aceptado, pruebas de menos, o una regla, una oficina o un
  id del catálogo que desaparece.
- **No:** algo falla o no se ha probado. Lo que no pudo revisar cuenta aquí: un guardián que no ve no abre la puerta.

**Las reglas de las reglas**

1. Una regla existe por un ataque o un descuido concreto, y tiene una prueba que lo rompe a propósito y comprueba que se da cuenta. Si la
   regla se apaga y ninguna prueba falla, es de adorno y no pasa.
2. Lo que no se pudo revisar se dice, y no suma.
3. Un riesgo que se acepta lleva su razón (`porque`) y su vencimiento (`hasta`), a un año como máximo, en el `aceptado.mjs` de su oficina.
4. La nota sale de contar. Si hay una falla, no es 10.

Seguridad revisa que las cuatro se cumplan en todas las oficinas, también en la suya.

Para abrir una oficina: su nombre en `tools/oficinas/lista.mjs`, sus reglas en `tools/oficinas/<nombre>/reglas.mjs` (exporta `reglas`), su prueba, su
renglón en la junta de los lunes (`oficinas.yml`) y su documento, enlazado aquí. Si falta algo, la regla `oficinas` lo dice.
