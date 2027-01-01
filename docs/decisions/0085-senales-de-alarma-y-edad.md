# 0085: Señales de alarma, dolores y edad

27-dic-2026. Aceptada.

**Qué pasaba.** Al entrenador le podías contar un dolor de pecho con el brazo dormido y te proponía otro entreno. Sin señal, el lector
perdía zonas, negaciones y el «fuerte». Con nueve zonas en dolor abría una hoja vacía. A alguien de 14 años le tocaba lo mismo que a un
adulto, y saltarse la bienvenida daba dominadas y sentadilla con barra. Una cuenta creada en domingo ya debía un día de gym, y Hoy y
Comida decían cosas distintas.

**Qué se decide.**

- **Señales de alarma** (`core/alarm.ts`): se buscan en el teléfono antes de mandar nada a la IA, con o sin señal. Si aparece una: deja de
  entrenar y llama al 911 o ve a urgencias. No se dice qué tienes. Quien habla de hacerse daño ve la Línea de la Vida (800 911 2000) y el
  911. Ese día no se propone entreno. La IA también las busca (`coach-2`), como segunda red.
- **Si puede ser del entreno, pregunta.** «Me duele el pecho por el press» no dispara el aviso. «Me entendiste mal» lo quita, y antes pregunta.
  Tras una señal, lo escrito ya no se manda a la IA aunque digas que no era: se lee en el teléfono. El golpe en la cabeza no lo borra otra respuesta.
- **Un filtro no calla algo grave.** Lo de hacerse daño no se descarta por una palabra suelta ni por una fecha: solo por la broma pegada a la
  frase, y con duda se pregunta. Preguntar por tu peso en pecho y las agujetas no son una señal.
- **Si la encuentra el teléfono, se guarda qué señal fue y qué día**, solo ahí. Nunca lo que escribiste. Si se le escapa y la encuentra la IA, lo que le
  contaste al entrenador y la señal quedan en `coach_turns`, como cualquier otra plática con él (corregido el 1 de enero de 2027).
- **Dolores** (`core/painwords.ts`): varias zonas, negaciones, «ya no», «me dolía», intensidad y faltas de ortografía.
- **Demasiado dolor es descanso**: cinco zonas, tres fuertes, o ningún ejercicio que no las cargue. El límite es criterio nuestro.
- **De 13 a 17** (y el año en que cumple 18, porque solo se sabe el año): 10 a 15 repeticiones, dos series para empezar, nunca al fallo,
  sin peso que cargue el cuello, y se sube el salto más chico al completar 15. Lo que ya hacía de 8 o menos se queda en 8, con menos peso.
  Un renglón pide que lo acompañe alguien que sepa.
- **Sin experiencia dicha** y sin historia, la hoja es de principiante. Con ocho sesiones, o con algo más técnico ya hecho, nada cambia.
- **Una sola respuesta a «qué toca hoy»** (`core/today.ts`). Lo pendiente cuenta desde el día en que se creó la cuenta.

**En qué se basa.**

- Repeticiones, series, subir poco, sin fallo y con supervisión: Dahab y McCambridge, 2009
  ([PMC3445252](https://pmc.ncbi.nlm.nih.gov/articles/PMC3445252/)).
- Consenso internacional: Lloyd y otros, *Br J Sports Med* 2014;48:498-505. Se comprobó la cita, no se leyó el texto completo.
- Orina oscura después de entrenar: [PMC4437836](https://pmc.ncbi.nlm.nih.gov/articles/PMC4437836/).

**Lo que falta comprobar.** Desde aquí no se pudo abrir gob.mx: hay que confirmar el 800 911 2000 en su página. Las señales de pecho y de
golpe en la cabeza no se cotejaron con una fuente. Conviene que alguien de salud revise todos estos textos.

**Lo que se acepta.** Un lector de palabras no entiende todo: puede callar ante algo grave dicho de otra forma. No sustituye pedir ayuda.
Las notas de una sesión y las de jiu jitsu no pasan por aquí. Al día siguiente se vuelve a proponer entreno.

**Para después** (el dueño pidió dejarlo sencillo): sangrado que no para, golpe de calor, embarazo y azúcar baja; avisar también al abrir una
rutina a mano, y callar el recordatorio de gym de ese día.

**Cómo se prueba.** `alarm.test.ts`, `painwords.test.ts`, `today.test.ts` y `theme.test.ts`.
