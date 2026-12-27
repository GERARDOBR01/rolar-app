# 0081. El logo: un puño con mancuerna

**Fecha:** 2026-12-27. **Estado:** lo escogió el dueño. Lo usa una semana y, si no le gusta, se edita. El nombre no cambia.

**Contexto.** El ícono de antes (un disco azul y morado) parecía un botón de grabar y no decía ni gym ni jiu jitsu
([investigación](../research/marca.md)). El dueño pidió algo más rudo, de juego de peleas, y que se entendiera que es de entrenamiento.

**Decisión.**
- El puño vendado que levanta una mancuerna, sobre ladrillo (`tools/marca/barrio/pesas.cjs`, «mancuerna»).
- **Un solo guion, `tools/marca/logo.mjs`, saca todo:** los íconos de la app, el de un solo color, el del arranque, el de Google Play, su gráfico y el
  fondo en `app.json`. La página, los correos y la campaña toman los colores de `theme.ts`. Cambiar de logo es cambiar una línea y correrlo.
- En Android la mancuerna cabe entera en el círculo seguro (66 de 108). El brazo sí se sale, a propósito: por ahí entra.
- El ícono de un solo color sale del mismo dibujo: el contorno se vuelve corte, para que dedos y discos no se peguen.
- El arranque es el ícono en un disco, sobre el color con el que abre la app: crema o ciruela. Antes, en oscuro, era negro.
- Dentro de la app el logo no se repite.

**Consecuencias.**
- **Pide APK nuevo.** Cambia la huella (`runtimeVersion`): quien tenga el de antes deja de recibir actualizaciones hasta instalarlo. Cada edición del
  logo cuesta lo mismo, así que conviene juntarlas. La página, los correos y la ficha de Google Play no dependen de eso.
- La oficina de diseño ([sus reglas](../oficinas/diseno.md)) falla si un ícono no salió del guion o si Android le cortaría algo.
- La mancuerna es de lo más común en este ramo: se entiende rápido y se distingue menos. Falta verlo junto a otros en un teléfono y con gente.
