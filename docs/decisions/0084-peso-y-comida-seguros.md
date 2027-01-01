# 0084: Peso y comida seguros

27-dic-2026. Aceptada.

**Qué pasaba.** Un auditor externo pidió bajar de peso con cuerpos que no deben bajar, y Rolar ayudó: a una mujer de 180 cm y 50 kg le decía
«Va tranquilo» para llegar a 46.5 kg. A alguien de 41 kg le ponía 970 kcal. A uno de 245 kg, 7,280 kcal y 34 vasos de agua.

**Qué se decide** (`athlete.ts`, `nutrition.ts` y `weigh-in.ts` en core):

- **Con bajo peso no se baja.** Si el índice de masa corporal de hoy o el de la meta es menor de 18.5, no hay déficit ni plan: se come para
  mantener, se dice la categoría que ya da y que lo hable con un médico o un nutriólogo. Cuenta el más bajo entre la tendencia y el último
  pesaje. Sin altura no se sabe: se pide. Un IMC alto por músculo no quita nada. Lo de menores sigue igual (decisión 0075).
- **Hay piso.** 1,200 kcal en mujeres y 1,500 en hombres (o sin saber el sexo), nunca menos que el reposo, y encima todo lo que se entrena.
  Si eso deja casi sin déficit, se dice. Si no alcanza para llegar al torneo, se propone la categoría de arriba.
- **Hay tope.** 4,500 kcal, 250 g de proteína, 600 g de carbohidrato y 16 vasos. La proteína, el agua y el gasto del entreno salen de un peso
  de referencia: el tuyo hasta un IMC de 30, o hasta 100 kg sin altura. Ninguna meta pide más de 30 porciones de un grupo.
- **Una sola cifra.** Lo que se aprende de la báscula ya no sale como otro total: se dice cuánto se aparta de la cuenta y por qué. No mueve la
  meta: si faltó anotar comida, lo aprendido sale bajo y le bajaría la meta a quien ya come poco.
- **Un peso raro se pregunta.** Más de 5 % (o 3 kg) contra el pesaje anterior, y 1 % más por semana sin pesarse. Sin confirmar no mueve la
  tendencia, salvo que el siguiente pesaje diga lo mismo.
- **Sin un peso reciente no se quita comida.** Con el último pesaje de hace más de 14 días, ni «Bajar» ni el torneo quitan nada: se pide pesarse.
  «Bajar» para en un IMC de 19, para que nadie cruce el 18.5 entre un pesaje y otro.
- **Un cambio confirmado es tu peso.** Lo que confirmaste, o repite el siguiente pesaje, reinicia la tendencia. Tras un hueco, el pesaje cuenta
  por todos esos días. Antes un menor que pasó de 45 a 60 kg seguía comiendo para 46.
- **El plan promete lo que da.** Si lo que se puede quitar lo deja a más de medio kilo, propone la categoría de arriba.
- **Pasar de menor a mayor de edad** en Atleta pide confirmar. El permiso del tutor no se toca.

**De dónde sale.**

- 1,200 a 1,500 kcal en mujeres y 1,500 a 1,800 en hombres: guía AHA/ACC/TOS 2013 ([PMC5819889](https://pmc.ncbi.nlm.nih.gov/articles/PMC5819889/)).
  Son para adultos con sobrepeso; aquí se toma lo más bajo de cada una como piso.
- El entreno se come aparte: con menos de 30 kcal por kilo sin grasa después de entrenar (25 en hombres) hay riesgo de RED-S
  ([PMC9724109](https://pmc.ncbi.nlm.nih.gov/articles/PMC9724109/)). No se sabe cuánta grasa tiene cada quien, así que se aproxima con el reposo.
- Proteína de 1.4 a 2.0 g por kilo, más al bajar: ISSN ([PMC5477153](https://pmc.ncbi.nlm.nih.gov/articles/PMC5477153/)).
- Agua de 2.5 a 3 litros al día en adultos y hasta 6 con calor y mucha actividad: [PMC2908954](https://pmc.ncbi.nlm.nih.gov/articles/PMC2908954/).
- El 18.5 es el corte de bajo peso de la OMS. No se abrió su documento en esta ronda.
- Criterio nuestro, sin estudio detrás: los topes, el IMC de 30 como referencia y cuándo un peso es raro.

**Lo que se acepta.** Quien es muy musculoso ve unos gramos menos de proteína arriba de un IMC de 30. En adultos mayores el corte sano suele
ponerse más alto que 18.5; hoy se usa el mismo para todos.

**Cómo se prueba.** `safe-food.test.ts` recorre de 35 a 250 kg, 130 a 210 cm y 18 a 90 años, con los límites escritos en la prueba.
