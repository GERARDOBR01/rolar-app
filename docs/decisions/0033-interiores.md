# 0033. Adentro de donde se entrena, y monitos con proporción

**Fecha:** 2026-12-06. **Estado:** aceptada. Cambia los lugares de jiu jitsu y gym de la decisión 0029; el descanso sigue
afuera (lago y hamaca).

**Contexto.**
- Al dueño los monitos le gustan, pero uno «tiene la cadera mucho más grande que el cuerpo»: el short medía de ancho casi
  el doble que la cintura (`gymBody` en `tools/monito/sprites.mjs`).
- Pidió fondos de un gym de jiu jitsu de verdad (tatami, trofeos, dummies, cintas) y de un gym oscuro de fierros, de la
  vieja escuela. Eligió que **reemplazaran** a Japón, Brasil, California, la playa, Miami y la azotea.

**Decisión.**
- **Monitos:** forma en V (hombros anchos, cintura angosta, short apenas más ancho que la cadera), trapecios, muslo y
  pantorrilla con rodilla, franja al lado del short y tenis con suela. Mismo tamaño de cuadrícula: la app no cambia.
- **Interiores** (`tools/escenas/interiores.mjs`), con la misma imprenta (papel, trama, grano, la morada de Rolar y una
  segunda tinta por lugar):
  - Jiu jitsu: **Academia** (de día: tatami en dos tonos, barra con las cinco cintas, repisa de trofeos, dummy, kimono
    colgado, estandarte «OSS») y **Tatami** (de noche: focos, kimonos en fila, pizarrón con la técnica, dummies).
  - Gym: **Hierro** (pared de ladrillo, foco colgante, rack con la barra cargada, cadena, árbol de discos, mancuernas,
    gis en el aire) y **Sótano** (costal, espejo, banca, pesas rusas, «UNA MÁS» en la pared).
  - Sin marcas, sin gyms ni personas reales.
- **Escenas oscuras.** Tatami, Hierro y Sótano son de noche. El build mide cada imagen ya pintada: el color de su orilla
  de arriba (`top`, la franja de la hora) y si en el rincón del título se lee mejor el papel que la tinta (`dark`). Hoy
  pone la fecha, el título y la hora del color que se lee. Ese rincón (x < 240, y < 165) va vacío en todas.
- Se quedó la imprenta y no el pixel art para los fondos: con monitos en pixel art encima, un fondo también en pixel
  competía con ellos, y así no se rehace lo demás (sellos, atardecer).

**Consecuencias.**
- Dos lugares por tipo en vez de tres: `nextScene` va por índice en vuelta, así que lo que recordaba el teléfono sigue
  sirviendo (cae en uno de los dos).
- Las imágenes pesan de 77 a 135 KB, como antes.
