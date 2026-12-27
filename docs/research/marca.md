# La cara de Rolar (27 de diciembre de 2026)

Tres peones buscaron referencias. Son lecturas y opiniones: nada se ha probado con gente.

## En qué coinciden

- Evolucionar, no tirar. Se quedan la interfaz, el monito con tu cinta, los lugares y la voz sobria.
- El ícono es lo primero que falla: parece un botón de grabar y no dice ni gym ni jiu jitsu.
- Conviven cuatro estilos: cuartos casi en 3D, monito en pixel, póster de puntos y listas de iOS.
- El azul y el morado del día son también colores de cinta: dicen dos cosas a la vez.
- No encontramos evidencia de que el pixel art aleje ni de que atraiga a los adultos.
- Evitar: calaveras, tribal, samurái, kanji, sol con rayos, máscaras de luchadores, negro con neón, rachas diarias, mascota que regaña.

## Las tres direcciones

| | Idea | Gym / tapete / hecho | Riesgo |
|---|---|---|---|
| Función | Cartel de pelea impreso, letra Anton | `#1D3F8F` / `#C8321E` / `#E9A820` | Se lee como lucha libre; pierde los lugares |
| Rol | Dos cuerpos geométricos que giran, letra Unbounded | `#FFC21A` / `#FF4A1C` / `#141414` | El símbolo se parece al de Ubuntu; pierde el monito |
| Barrio (recomendada) | Monito y lugares en la misma rejilla de pixel, letra Archivo | `#B83418` / `#0F6A64` / `#FFD98A` | Se lee como videojuego |

Las tres letras son gratuitas. Cambiar el ícono exige un APK nuevo. El color del día sale de `toneOf`: con cualquiera de las
tres hay que decidir qué pasa con los días cercanos al tapete, que hoy son un punto medio entre azul y morado.

---

# El logo: qué funciona en otras marcas

**Fecha:** 2026-12-27. Tres peones, a pedido del dueño, que no quiso ninguno de los cuatro primeros (disco con cinta, R con hoyo, nudo, dos mitades).

**Qué tan firme es.** La evidencia es débil: lo que hay son estudios de recuerdo y gusto, no de descargas, y varias fuentes no se
pudieron abrir desde aquí. Lo que sigue es en lo que coinciden, no una regla.

- De quince marcas conocidas de entrenamiento y deporte revisadas: cinco abstractas, cuatro letras, cuatro animales, una figura y una palabra.
- Se recuerdan las formas simples y planas, de dos colores (a lo más tres piezas y tres colores), **con un solo rasgo raro**.
- Ayuda que digan de qué trata la marca y que sugieran movimiento.
- Tienen que leerse a 48 px y en un solo color.
- Ya cansan en este ramo: disco, mancuerna, brazo flexionado, llama, nudo de cinta, letra angular en negro y escudo con león o calavera.

**Medidas.** Android: capas de 108 dp, con el dibujo dentro de 66 dp, y una capa de un color. Google Play: PNG de 512 sin esquinas ni
sombra. Apple: 1024 sin máscara. Sin texto y, en Rolar, sin pixeles (ESENCIA).

**Las propuestas** salen de `tools/marca/barrio/logos2.cjs` y, el puño rudo que pidió el dueño, de `puno.cjs`; con pesas, para que se entienda que es de entrenamiento, de `pesas.cjs`; los simples, de `simples.cjs`. 

**La escogida (27 de diciembre de 2026):** el puño con mancuerna, de `pesas.cjs` ([decisión 0081](../decisions/0081-el-logo.md)). El dueño la usa una semana y
quizá la edite. La mancuerna y el brazo son de lo más visto en este ramo (arriba): lo suyo es el puño vendado y rudo. En un solo color y a
24 px se distinguen los discos y el puño, no los dedos.
