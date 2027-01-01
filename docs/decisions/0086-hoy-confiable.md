# 0086. Hoy, la hoja y «Tu cuerpo» dicen lo mismo

**Fecha:** 2027-01-01. **Estado:** hecha y auditada en la rama; se aplica al mergear. La pidió el dueño: «es la cara A de la app, debe ser muy
confiable». Amplía la [0035](0035-subir-antes-de-rolar.md), la [0072](0072-como-un-preparador.md) y la [0085](0085-senales-de-alarma-y-edad.md). Los números son de 91 semanas
de atletas inventados, 12 semanas cada una; falta uso real.

**El problema.** En 24% de los días de gym la hoja traía ejercicios de una parte que «Tu cuerpo» marcaba «Necesita descanso», sin decir
nada. «Suave» quería decir dos cosas: la mitad de las series (cansado, descarga) o un tercio menos (solo por el tapete). Y el porqué era
«Ruedas seguido: cada día de gym, un poco de todo», que no explica qué cambió.

**Decisión.**
- **Lo cargado se cuida.** `recommend` calcula una vez qué partes vienen cargadas (`DayOption.care`, lo mismo que pinta «Tu cuerpo») y la hoja
  lo recibe. Sus ejercicios entran una vez, al final, con dos series y sin fallo, y la hoja lo dice. Lo que solo ayuda (la espalda en un
  peso muerto) tampoco va al fallo.
- **Subir, solo si lo cargó el tapete.** Si lo cargó el gym, no sube. Quien rueda diario siempre trae algo cargado y no avanzaría nunca.
- **Tu rutina es tuya.** Sus series no se tocan: solo se deja de llegar al fallo. Si la abres desde Tus rutinas, va tal cual.
- **Fuerte, normal y suave** (`effortOf`). Normal es un tercio menos solo por el tapete. Lo guardado no cambia: sigue siendo `train` o `light`.
- **El porqué es causa y efecto:** «Ayer fue jiu jitsu, esfuerzo 7. Pierna viene cargada: de eso, pocas series.»
- **Un renglón antes del botón:** «6 ejercicios, unos 35 min». Lo dice la misma función que arma la hoja (`sheetFor`).
- **Un día cuidado no es tu medida.** Se recalcula qué venía cargado el día de cada sesión (`markCared`), con lo que entrenaste antes de ella.
  Si venía cargado y fueron dos series o menos, se trata como un día suave: lo que ganaste se queda y las series vuelven a las de siempre. No
  se guarda nada nuevo. Un intento de máximo (mucho más peso que
  la vez anterior, o muchas menos repeticiones) no cuenta como cuidado. Antes se adivinaba por peso y repeticiones, y fallaba con pirámides, con
  varios cuidados seguidos y con quien empieza.

| | Antes | Ahora |
|---|---|---|
| Días con algo cargado sin cuidar | 24% | 0% |
| Subidas de peso, quien rueda dos veces o más | 2,199 | 2,045 |
| Lo más que esperó una parte, con tapete dos veces o más | 8 días | 8 días |

**Lo que se probó y no.** Sacar del día lo cargado, y dejar que lo demás tomara su lugar: la espalda bajaba de cuatro series por semana, el día
de cuerpo completo dejaba de serlo y el hueco se llenaba de cuello. Lo atraparon las pruebas de atletas y el auditor.

**Lo que cuesta.**
- Nadie pierde más de una cuarta parte de sus series o de sus subidas, salvo que le queden siete series por parte y una subida y media por
  semana. Ese piso es criterio nuestro.
- **Cuatro semanas pasan de ahí**, y la prueba las lista por nombre. Con una sesión de gym y cinco de tapete, la pierna baja de tres series
  por semana a dos. Sin días fijos y con cinco de tapete, las subidas bajan de 18 a 10 en doce semanas. Sin días fijos y con tres de sparring,
  la pierna baja de 10 a 6 series. Que lo lea un entrenador, junto con el día fuerte para quien rueda diario.
- Quien haga dos series a propósito, y siempre con esa parte cargada, verá las de un día normal. Si no venía cargada, dos es su medida.
- El teléfono guarda 40 sesiones de gym y 30 clases. De las más viejas no se sabe qué hubo antes: ahí, dos series no cuentan como medida.
- El tiempo es una cuenta (40 segundos por serie más su descanso), sin calentar.
- «Cargado» es como estaba al abrir la hoja: en la noche puede haber cambiado.
- Un intento de máximo queda como tu última sesión fuerte: después de un 1x1 a 140, la hoja pide 1x1 a 140 hasta que hagas otra sesión larga.
- En una cuenta nueva, 2x3 con la parte cargada se queda en dos series: sin nada antes, no se distingue de un intento.
