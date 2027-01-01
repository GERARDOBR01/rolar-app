# 0093. «Iniciar entreno» y el modo gym

**Fecha:** 2027-01-01. **Estado:** en la rama; falta verla en un teléfono. Amplía la [0013](0013-la-hoja-y-como-entrenas.md) y la
[0091](0091-la-hoja-no-pierde-nada.md), y es la única excepción a la [0015](0015-personas-y-cercania.md) (claro u oscuro según el teléfono).

**El problema.** Lo pidió el dueño: poder ver la hoja sin empezar y que, al empezar, la app se sienta concentrada, ya entrenando. La hoja se veía
igual antes, durante y después, y su reloj corría desde que la abrías.

**Decisión.**
- **Antes:** la hoja dice cuánto tarda («5 ejercicios, unos 35 min»), sin reloj. «Iniciar entreno» es el botón principal; «Salió como en la hoja»
  sigue abajo, en suave, para quien lo anota después.
- **Al tocarlo:** una vibración y un telón de segundo y medio (`components/Begin.tsx`): baja la luz, tu Atleta hace lo de hoy en grande y dice
  «A entrenar». No deja pasar toques, así un doble toque no guarda nada. Con «reducir movimiento» no sale.
- **Mientras entrenas:** esa pantalla y sus menús van en oscuro aunque el teléfono esté en claro (`GymLight` en `theme.ts`), el cartel dice
  «Entrenando» con los minutos en grande, tu Atleta se mueve y se quita la ayuda. Si cierras la app, sigue igual.
- **Serie por serie** va en oscuro desde que abre: ahí ya vas a marcar. Escribir a mano y corregir, no.
- **El tiempo corre desde «Iniciar entreno»** (`begin`, `begun_at`). Sin iniciarla se guarda sin duración (`untimed`): desde que la abriste no dice nada.
  Iniciar no toca uno que ya iba ni el de otro día, y un momento después se puede deshacer. Una hoja que moviste sin iniciar no se pierde: Hoy dice «Tu hoja, con cambios».

**Lo que cuesta.**
- Un toque más, solo para quien quiere el modo gym: sin iniciar se guarda igual que antes, pero sin duración.
- La pantalla sigue apagándose con la hoja, como en la 0013.

**Cómo se prueba.** `guided.test.ts` en core y el caso «pone la app en modo gym» del robot: en claro, en oscuro, en 360 puntos con letra 1.3 y
con movimiento reducido. La hora del teléfono, en `status-bar.test.ts`; verla en un teléfono en claro, serie por serie, falta.
