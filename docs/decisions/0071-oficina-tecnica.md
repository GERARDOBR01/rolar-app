# 0071. La oficina técnica

**Fecha:** 2026-12-26. **Estado:** hecha en la rama; se aplica al mergear. Los números son de atletas inventados; falta uso real.

**Contexto.** El dueño pidió que esta oficina cuide que la app sea el mejor preparador de quien entrena gym y jiu jitsu. Se puso a
91 atletas inventados a obedecer a Rolar tres meses y a un robot a usarla con prisa. Salió esto:

- **A quien rueda tres veces y va tres al gym, todo le salía suave** y la pierna le tocaba cada 12 días.
- **La app abierta desde la noche proponía en la mañana el entreno de ayer.**
- **Una hoja que abriste y no hiciste** tapaba el día siguiente, y al guardarla contaba como cuatro horas de entreno.
- **Sin señal la primera vez,** la pantalla quedaba vacía. Los errores salían en inglés y un registro se descartaba de un toque.
- **Con años de datos,** cada pantalla volvía a abrir todo el historial del disco.

**Decisión.**
- **Cuerpo completo si el tapete se come la semana** (amplía la [0063](0063-cuerpo-completo.md)): con uno o dos días de gym; con tres, si
  ruedas dos o más; sin días fijos, si ruedas tres o más.
- **Suave solo por el tapete** quita un tercio, no la mitad, y sí deja subir el peso.
- **Un día fuerte por semana** cuando no hay rolas ni mañana ni pasado.
- **Un día que el dolor dejó casi vacío** ya no se propone, y con media hora no se suma lo del tapete en un día fuerte.
- **Un entreno de otro día se pregunta** («¿Lo hiciste ayer?») y su duración queda sin decir.
- **La memoria del teléfono se abre una vez.** Si la nube contesta lo mismo, nadie vuelve a pintar.
- [Los atletas, el robot y las reglas](../oficinas/tecnica.md) corren solos. Antes de cada actualización, también el robot.

| Tres de gym y tres de tapete, en días distintos | Antes | Ahora |
|---|---|---|
| Días con la mitad de las series | 100 % | 0 a 13 %; los demás suaves quitan un tercio |
| Lo más que esperó la pierna | 12 días | 3 días |
| Series de femoral por semana | 1.4 | 3.0 a 4.1 |

Si el gym y la clase caen el mismo día, ese día sigue con la mitad (decisión 0059); la pierna igual toca cada 3 días.

**Lo que cuesta.** Quien tenía empuje, espalda y pierna en tres días y rueda dos verá «Cuerpo completo»; los días sueltos siguen en «Otra
opción», y sus rutinas mandan. Cada actualización espera unos minutos más.
