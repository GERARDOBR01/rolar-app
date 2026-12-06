# 0030. Atleta y comida: tus datos sirven para algo

**Fecha:** 2026-12-06. **Estado:** aceptada.

**Contexto.**
- Alguien que probó la app dijo que se veía bien, pero que podía ser más completa. El dueño estuvo de acuerdo: falta la
  parte de atleta (peso, altura, medidas) y algo de comida, «tipo campamento».
- La regla del dueño: lo fuerte de Rolar sigue siendo entrenar, los dolores y la rutina que se acomoda sola. Peso y
  comida son **ayuda**: completos, pero sin querer ser una app de nutrición.
- Pedir datos solo vale si se usan (ESENCIA: «pedirte datos que no va a usar» está en lo que Rolar no hace). La
  investigación está en [`docs/research/atleta.md`](../research/atleta.md).

**Decisión.**
- **Atleta** (Tú > Atleta, `atleta.tsx`): tu peso de cada día con su **tendencia** (promedio que se mueve 10 % por día,
  `weightTrend`), lo que bajas o subes por semana, medidas con cinta, grasa estimada por medidas (fórmula de la Marina,
  como estimación) y tus datos: altura, año en que naciste, sexo y qué quieres con tu peso.
- **Si compites:** categorías IBJJF (con y sin kimono, hombres y mujeres) y MMA, o un límite propio. Con un torneo
  marcado, `weighInPlan` dice si llegas tranquilo, apretado o no llegas sin riesgo (más de 1 % por semana), y entonces
  propone la categoría de arriba. **Nunca cortes de agua.**
- **Comida** (`comida.tsx`): porciones del SMAE (como un nutriólogo en México), no calorías a mano. La meta cambia con el
  día (`trainingFor` + `dayTargets`): más en día de jiu jitsu, menos en descanso. Proteína por kilo según tu meta.
  Un buscador de alimentos (162, de la base propia de Grind001) vuelve un alimento en porciones (`portionsOfFood`):
  el carbohidrato dice el grupo, la proteína y la grasa que sobran se suman aparte. Con 14 días de comida y báscula,
  Rolar te dice cuánto gastas de verdad (`learnedEnergy`); por ahora se muestra y no mueve la meta del día (eso
  necesita saber qué entrenaste cada uno de esos días: queda para después).
- **Qué hace Rolar con los datos:**
  - Hoy: «Comida de hoy · 2,600 kcal» bajo tus rutinas (la proteína y lo demás, en Comida), y en campamento la primera línea del plan
    del pesaje (`foodPlan`, la misma cuenta que Comida).
  - La ficha de cada ejercicio: tu 1RM estimado por tu peso («1.5×», `relativeStrength`).
  - La categoría en la que caes con tu tendencia (`divisionNow`), en Atleta.
  - Un límite propio guarda también sus reglas (`custom_ruleset`): con kimono resta el kimono y avisa de no recortar agua.
- **La bienvenida** suma «Tu cuerpo», opcional (peso, altura, año, sexo). No sube `WELCOME_VERSION`: nadie la contesta
  otra vez por esto.
- **Datos:** tabla `athlete_days` (un renglón por día: `body` y `food` en JSON con tope de tamaño, RLS por usuario,
  sin escritura para `anon`). Altura, año, sexo y categoría viajan con tus preferencias (`prefs.athlete`). El teléfono
  manda y sube por el buzón, como las rutinas.
- **Permiso:** el texto pasa a la versión 2 (`CONSENT_VERSION`): suma peso, medidas y comida. A quien aceptó la 1 se le
  pide una vez. La política de privacidad lo dice.

**Lo que no entra (por ahora).** Fotos de progreso (son las más sensibles y no cambian lo que la app decide), código de
barras, recetas, contar calorías a mano, ayuno, suplementos más allá de la lista de alimentos.

**Consecuencias.**
- Los alimentos no suben `CATALOG_VERSION`: lo que se guarda son porciones, nunca ids de alimentos, así que cambiar la
  lista no cambia nada de lo anotado. Sus ids pueden cambiar.
- En Hoy, «Comida de hoy» solo sale si ya te pesaste: a quien no usa la comida no se le pide.
- La lógica vive en `packages/core` (`athlete.ts`, `nutrition.ts`, `weigh-in.ts`) con pruebas; las pantallas solo
  pintan. Los alimentos son datos validados en `packages/catalog/data/foods.json`.
- Los valores de los alimentos son aproximados; la proteína se cuenta por sus gramos, así que en lo muy magro (atún,
  pechuga) el equivalente del SMAE da algo más de energía de la real. Para una guía basta.
- Es una guía para entrenar, no un plan clínico: lo dice la pantalla de Comida.
