# 0089. Avisos sin culpa

**Fecha:** 2027-01-01. **Estado:** construida y auditada; falta verla en un teléfono.

**El problema.** El aviso de gym se repetía cada semana para siempre, aunque ya hubieras entrenado o llevaras meses sin ir.

**Decisión.**
- **Tres y silencio.** Avisa en tus próximos tres días de gym, a tu hora. El tercero dice que es el último, y calla hasta que anotes gym.
  Solo si tú lo encendiste.
- **Se cuentan desde un ancla:** lo más reciente entre tu último gym y cuando lo encendiste, cambiaste días u hora, sanaste o instalaste esta
  versión. Abrir la app no los rearma. El ancla y los que ya sonaron se guardan solo en el teléfono.
- **Calla** si estás enfermo, con un dolor fuerte, con tantas zonas que Hoy para el día (`painStops`) o, ese día, con una señal de alarma.
- **No contradice a Hoy** ([0086](0086-hoy-confiable.md)): si ya cumpliste tus días de la semana, esos se saltan (`gymWeekDone`, la misma
  cuenta), igual que los del torneo. Si ya hay gym hoy, empezaste la hoja ([0091](0091-la-hoja-no-pierde-nada.md)) o contaste la sesión con la voz, el de hoy se quita, también sin señal.
- **Si rodaste ayer**, el último espera a tu siguiente día de gym.
- **Nunca dice** cuántos días llevas ni nada de salud: se lee con el teléfono bloqueado.
- **Un solo lugar** lo recalcula (`lib/gym-reminder.ts`; la cuenta, en `core/reminders.ts`). Nunca pide permiso: eso lo hacen Tú y la bienvenida.

**Lo que cuesta.**
- Después de una señal de alarma, los avisos vuelven cuando abras la app.
- Un aviso cuenta como dado cuando pasa su hora. Si tenías las notificaciones apagadas en el teléfono, o saliste de tu cuenta, no se repone:
  vuelve con tu próximo gym o al cambiar la hora.
- Si sincronizas desde otro teléfono, este se entera al abrir la app.
- Hoy puede mandarte a descansar por otra razón (seis días seguidos, todo cargado) y el aviso sonar igual.

**Cómo se prueba.** `packages/core/src/reminders.test.ts` y `apps/mobile/src/lib/gym-reminder.test.ts`.
