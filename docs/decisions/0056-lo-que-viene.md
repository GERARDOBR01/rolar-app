# 0056. Lo que viene, y un gym mejor repartido

**Fecha:** 2026-12-25. **Estado:** el dueño pidió seguir sumando lo que haga falta para organizar bien el entreno.

**Lo que viene.** Hoy decidía el día, pero no dejaba ver la semana.

- Una fila «Mañana» en Hoy, y al tocarla (o al tocar los sellos de la semana) los próximos seis días, con su porqué si van suaves.
- Usa las mismas reglas que Hoy (`packages/core/src/ahead.ts`): supone que haces lo que toca, y decide el siguiente día con eso. No se
  guarda nada ni es un plan fijo: cada día se vuelve a calcular.
- Sin días de gym dichos, supone que entrenas cada día libre, y ofrece decirlos.

**El reparto.** Ver la semana completa enseñó que el motor cargaba el empuje: pierna y espalda siempre perdían contra el jiu jitsu
de ayer o el de mañana. Ahora resta repetir el último día y pasarse de dos en las últimas seis sesiones de gym.

Con gente inventada (`people.ts`, 110 personas, 120 días), tres días de gym y tres de rolas:

| | Antes | Ahora |
|---|---|---|
| Días de empuje | 57% | 49% |
| Espalda / pierna | 24% / 19% | 29% / 22% |
| Mismo día dos veces seguidas | 20% | 5% |

El empuje sigue arriba a propósito: el tapete ya carga espalda, agarre y pierna. Los pesos son criterio nuestro: falta verlos con uso real.
