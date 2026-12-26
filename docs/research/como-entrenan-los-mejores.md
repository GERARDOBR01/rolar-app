# Cómo entrenan los mejores

Investigación del 2026-11-19, para aprender de cómo entrenan en el día a día los mejores en lo que hace Palestra: bodybuilding y jiu jitsu,
y de paso MMA. Sirve al [brief del primer entreno](../ideas/2026-11-19-primer-entreno.md).

**Advertencia.** Casi todo sale de entrevistas citadas en medios secundarios, y cambia con cada campamento o temporada.
Los números son aproximados: lo que vale es el patrón, no la cifra.

## Chris Bumstead (bodybuilding)

- **Estructura:** empuje, jalón y pierna, dos veces por semana. Cada grupo dos veces: un día principal y otro para estimularlo.
  Unas 15 a 20 series por grupo a la semana.
- **Pocas series duras:** en su preparación para el Olympia 2020, máximo tres series de trabajo y solo si van al fallo; en los básicos, dos.
  Si siente que queda algo, una descendente al final.
- **Calentamiento de aproximación:** varias series ligeras y de pocas reps subiendo el peso, para no gastarse antes de las de trabajo.
  Las de trabajo, tan pesadas como se pueda.
- **Doble progresión:** sube el peso cuando llega a 10 reps o más.
- **Descarga:** menos series y todas lejos del fallo.

**Lo que ya no se toma (decisión 0077).** Ir al fallo en los básicos: él no rueda al otro día. Aquí, solo en los aislados.

**Lo que toma Palestra.** Su forma de entrenar cabe en una hoja: «aproximación, 2 de trabajo al fallo, 1 descendente». Palestra ya tiene
tipos de serie (`core/sets.ts`), cuándo subir (`progressionFor` en `core/training.ts`) y la semana de descarga (`core/week.ts`).
Falta que la rutina **diga la intensidad de cada serie** y un estilo bodybuilding que arme el día con pocas series duras.

## Ilia Topuria (MMA, golpeo)

- **Dos bloques al día:** técnica en la mañana; físico y acondicionamiento en la tarde.
- **Cada disciplina por separado:** boxeo, lucha y jiu jitsu en sus propias sesiones, no clases de MMA.
- **No quiere saber antes qué toca:** prefiere que lo sorprendan; decide el coach.
- Calentamiento de cuerda, escalera y cuello; luego sombra con liga, golpeo, manoplas, sparring técnico y costal. Potencia con balón medicinal.

**Lo que toma Palestra.** En un estilo mixto el día puede tener dos bloques, y el gym es complemento, no el centro.
Y la otra cara de la hoja: hay quien quiere que decida el entrenador. Eso ya lo hace «qué toca hoy».

## Islam Makhachev (MMA, sambo y lucha)

- **Hora y media y se acaba.** La regla del equipo de Khabib, según Makhachev (aunque a veces la estiran con rondas extra).
- **Básicos pesados** en el gym: sentadilla y peso muerto. El cardio, afuera del gym.
- Campamentos largos, de unos 100 días antes de una pelea.

**Lo que toma Palestra.** El tiempo habitual que da el usuario es un límite real: la rutina cabe en él o se recorta.
En estilo mixto, pocos básicos pesados en vez de muchos aislados.

## Charles Oliveira (jiu jitsu)

- **Dos turnos**, cinco días o más a la semana.
- **Sparring duro unas dos veces por semana**; el resto, técnica. Los coaches ajustan el trabajo al rival.
- **Repetición:** para su pelea con Holloway (UFC 326), Demian Maia le atribuye a la repetición que lo mantuviera más de 20 minutos en el suelo.
- El mismo coach de jiu jitsu (Jorge Patino) desde siempre.

**Lo que toma Palestra.** La bitácora de jiu jitsu ya separa técnica y sparring (`core/bjjlog.ts`), y las reglas ya cuidan pierna y agarre
antes de rolar (`core/recommend.ts`). Falta saber los **días fijos de sparring** sin preguntarlo cada vez. Para después: anotar
la técnica que repites en el ciclo, con el catálogo de técnicas.

## La lección

Los mejores entrenan con **un plan sabido y pocas cosas duras**, no mirando una pantalla. El que decide puede ser el atleta (su hoja)
o el coach (Topuria), pero en el entreno no se negocia. Eso respalda la hoja.

## Fuentes

- Chris Bumstead: [Generation Iron, rutina del Olympia 2020](https://generationiron.com/chris-bumstead-olympia-2020-workout/),
  [Fitness Volt, su división](https://fitnessvolt.com/chris-bumstead-olympia-training-split),
  [Sportskeeda, la división explicada](https://sportskeeda.com/health-and-fitness/cbum-workout-split-olympia-winner-chris-bumstead-s-training-split-explained).
- Ilia Topuria: [Low Kick MMA, su campamento](https://www.lowkickmma.com/revealed-ilia-topuria-training-white-house-ufc-title-match/),
  [Sportskeeda, cada disciplina por separado](https://widgets.sportskeeda.com/mma/news-ilia-topuria-dismisses-training-mma-whole-explains-trying-learn-every-discipline-separately-jre-podcast).
- Islam Makhachev: [ESPN, Khabib como coach](https://global.espn.com/mma/story/_/id/43431746/why-khabib-nurmagomedov-coaching-run-end-soon),
  [EssentiallySports, su rutina](https://www.essentiallysports.com/stories/ufc-mma-news-islam-makhachevs-grueling-training-routine-for-his-fight-against-bobby-green-at-ufc-vegas-49/),
  [Sportskeeda, el campamento de 100 días](https://sportskeeda.com/mma/news-he-s-going-go-deep-ocean-khabib-nurmagomedov-reveals-islam-makhachev-s-grueling-100-day-training-camp-ufc-294).
- Charles Oliveira: [Sherdog, entrevista](https://sherdog.com/news/articles/Charles-Oliveira-Catching-Up-with-the-Champ-183446),
  [AOL, Demian Maia y la repetición](https://www.aol.com/articles/demian-maia-details-training-helped-164059627.html),
  [EssentiallySports, su gym y sus coaches](https://www.essentiallysports.com/ufc-mma-news-all-about-charles-oliveiras-gym-chute-boxing-coach-diego-lima-and-his-training-partners/).
