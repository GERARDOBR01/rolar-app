# 0035. Suave por el jiu jitsu: menos series, y el peso sí puede subir

**Fecha:** 2026-12-23. **Estado:** aceptada (la aprobó el dueño). Ajusta el día suave de la 0034.

**Contexto.** Simulando 16 semanas de gym 3 días y jiu jitsu 2 o 3, pierna y espalda salían siempre suaves, porque casi
siempre rodaste ayer o ruedas mañana. Un día suave nunca proponía subir el peso: esa fuerza no avanzaba nunca.

**Decisión.**
- Hay dos razones para un día suave. Si es **solo** por el jiu jitsu de ayer o el que viene (`DayOption.grow`): la mitad de las series, sin
  fallo, y si toca subir, se propone. Si es por cansancio, descarga, días muy duros, campamento o
  torneo, o si la zona todavía se recupera de su propio día de gym: no se propone.
- La fatiga estimada del jiu jitsu no bloquea la subida: es una estimación, y completar todas las reps es la medida.
- Lo ganado en un día suave se queda: si subiste el peso, o hiciste más reps con el mismo, la siguiente rutina parte de ahí,
  con las series de tu último día fuerte. Hacer menos en un día suave no te baja.
- Lo que duele no sube, como siempre.

**Consecuencias.** Bajar por estancamiento sigue saliendo solo en días fuertes: quien nunca tiene uno de pierna no lo verá. La
simulación de 16 semanas revisa que los tres días ganen peso y que en la descarga no se proponga subir.
