# 0038. Tus rolas y la fuerza para el tapete

**Fecha:** 2026-12-23. **Estado:** lo pidió el dueño; las pantallas y la regla esperan su visto bueno en el PR.

**Contexto.** Rolar cuidaba el gym alrededor del jiu jitsu, pero del jiu jitsu solo guardaba tipo, minutos, esfuerzo y una
nota. Faltaba lo que quien rueda quiere saber: qué le sale y qué le hacen. Y la rutina no tocaba lo que el tapete pide.

**Decisión.**
- **Anotar:** con o sin kimono (se queda como la última vez), cuántas rolas, con qué finalizaste y con qué te finalizaron. Todo
  opcional. «Tus rolas» viene cerrado: quien no quiera sigue guardando en dos toques.
- **Se guarda como texto en la nota** (`bjj_sessions.note`), igual que lo demás de la bitácora: no cambia la base y una app vieja
  lo lee como nota.
- **Tus rolas** (desde Diario): qué se repite. Hace falta que algo pase en dos clases, de tres anotadas, para decirlo. Cuenta clases,
  no victorias. Qué trabajar contra cada finalización es criterio nuestro.
- **Fuerza para el tapete:** uno o dos ejercicios cortos al final de un día fuerte de gym, solo si haces jiu jitsu: agarre, cuello,
  cadera y tronco. Entra lo que llevas más tiempo sin trabajar. Si ruedas hoy o mañana, solo tronco y puente. No entra en días
  suaves ni en tus propias rutinas.
- **Sin kimono, el agarre carga 30% menos.** Es una estimación nuestra: no hay estudio que lo mida.

**Consecuencias.** La rutina automática de quien rueda crece uno o dos ejercicios. Evidencia y dudas en
`docs/research/jiu-jitsu.md`.
