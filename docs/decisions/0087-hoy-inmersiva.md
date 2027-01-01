# 0087. Hoy inmersiva: tu Atleta se ve como vienes

**Fecha:** 2027-01-01. **Estado:** hecha y auditada en la rama; se aplica al mergear. La pidió el dueño. Amplía la
[0029](0029-lugares-y-monitos.md), la [0068](0068-monitos-y-lugares-con-volumen.md), la [0079](0079-barrio.md), la
[0080](0080-atleta-discos-recuerdos.md) y la [0086](0086-hoy-confiable.md).

**El problema.** Hoy decía en letras cómo vienes, y el dibujo siempre decía «fresco». Con una señal de alarma y una hoja abierta, el Atleta
hasta levantaba pesas sobre «A quién llamar». Abajo había cinco renglones que también están en otro lado.

**Decisión.**
- **El dibujo sale de la causa, no de la frase** (`packages/core/src/look.ts`). Cargado: poca energía, una parte cargada que esa opción sí
  entrena, varios días duros seguidos, o descanso porque todo viene cargado. Volver de una pausa, llegar a un torneo, tener clase y el descanso
  de siempre van frescos, salvo que además traigas algo de lo anterior. Que el día diga «suave» no basta.
- **Cargado es calma, no tristeza.** Hombros y cabeza un poco más bajos, movimiento más corto y lento, la misma cara.
- **Lo que duele se ve:** una venda celeste en la zona, desde dolor (no molestia), a lo más dos. No dice de qué lado: no se sabe.
- **Si hoy no se entrena, descansa.** Con señal de alarma, demasiado dolor o enfermo: pose de descanso, sin venda, sin gato, lugar quieto.
- **Entrenando o al terminar, nunca cargado.** La venda sí se queda.
- **Solo Hoy y la miniatura de la hoja.** Sellos, Tú, técnica, cierre y bienvenida: siempre fresco.
- **Abajo de Hoy, solo Mañana y Cómo estás.** Las rutinas y la comida se llegan por Tú; la técnica de la semana, por Mapa. Si tienes rutinas, «+» las
  abre. En campamento de torneo, la comida vuelve a Hoy con su línea del pesaje.
- **Del lugar a la hoja:** la escena empieza grande y se encoge a su miniatura en 300 ms. Una vez, al abrirla desde Hoy.
- **Lugares vivos:** falla una letra del neón y se mece el costal del Sótano; se mueve el agua del Lago y del mar. Un momento, y luego unos segundos quietos. Hierro, Tatami y
  Academia se quedan quietos: no tienen nada que se mueva solo.
- **Nada se mueve** con «reducir movimiento», en segundo plano o con la pantalla fuera de foco.

**Una frase cambió de orden.** En «Te quedó un día de gym pendiente», lo que viene cargado se dice antes que «es tu día fuerte». Antes se
callaba, y el dibujo habría contradicho a la razón.

**Lo que se probó y no.** Venda crema: se perdía en la piel clara y en el kimono.

**Lo que cuesta.**
- Unos 87 KB de dibujos y 8 KB de lugares, con tope en las pruebas. Generar los monitos tarda unos ocho minutos; antes, cinco.
- La venda va en un solo lado, y puede no ser el tuyo. Por eso ningún texto lo dice.
- Con dos dolores al mismo nivel se pinta primero el más viejo; un tercero no se ve, aunque la rutina sí lo cuida.
- Quien entraba a sus rutinas o a la comida desde Hoy da un toque más.
