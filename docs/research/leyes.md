# Leyes: qué piden y qué le falta a Rolar

**Fecha:** 27 de diciembre de 2026. **No es asesoría legal.** La ley se leyó en el texto oficial de la Cámara de Diputados, con la última reforma
del 14 de noviembre de 2025: [LFPDPPP](https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPDPPP.pdf). El reglamento que se encontró es el de 2011, de la ley
anterior; sirve para orientarse, y un abogado debe decir qué queda de él. Google Play se leyó en su Centro de Ayuda.

Cada renglón dice qué es: **obligación** (lo dice la ley o la tienda), **buena práctica** u **opinión** (nuestra lectura).

## Lo que pide la ley y cómo está Rolar

| Artículo | Qué pide | Rolar | Qué es |
|---|---|---|---|
| 15-I | Identidad **y domicilio** del responsable en la política | **Falta: lo decide el dueño** | Obligación |
| 15-II y III | Qué datos, cuáles son sensibles y para qué | Hecho | Obligación |
| 15-IV | Cómo limitar el uso | Hecho | Obligación |
| 7 | Cómo se retira el permiso | Hecho: borrar la cuenta, o escribir por una parte | Obligación |
| 15-V, 28 | Cómo ejercer tus derechos: nombre, medio para contestar, identidad, qué datos y qué derecho | Hecho. Que baste escribir desde el correo de la cuenta es opinión | Obligación |
| 31, 2-VIII | 20 días hábiles para responder y 15 para cumplir; cada plazo se alarga una vez, por igual tiempo y con causa | Hecho | Obligación |
| 34 | Gratis, salvo copias o envío | Hecho: no se cobra nada | Obligación |
| 15-VI | Cómo se avisan los cambios | Hecho: la app lo dice al abrir | Obligación |
| 16-II | Al recabar por medio electrónico, un aviso corto (15, I a IV) y dónde está el completo | Hecho junto a la casilla, **menos la identidad y el domicilio** | Obligación |
| 8 | Datos sensibles: permiso expreso y por escrito, con firma, firma electrónica «o cualquier mecanismo de autenticación» | Casilla dentro de una cuenta con correo y contraseña; se guarda la fecha y la versión. Que baste es opinión | Obligación |
| 10 y 12 | Guardar lo mínimo, el menor tiempo | Dicho en la política. Una cuenta sin usar no se borra sola: decisión pendiente | Obligación |
| 19 | Avisar de inmediato si se filtra algo que afecte de forma significativa | Dicho; los pasos, en [`leyes.md`](../oficinas/leyes.md) | Obligación |
| 18 | Medidas de seguridad | La oficina de Seguridad | Obligación |
| 2-XII y XX, 35 | Encargado no es transferencia; el artículo 15 ya no pide informar las transferencias | Se dice igual quién procesa y que está fuera de México | Buena práctica |

La autoridad es la Secretaría Anticorrupción y Buen Gobierno (2-XV).

## Lo que se encontró al leer el código

- **Expo recibe más de lo que decía la política:** un número al azar por instalación y, si una actualización falla, el error. Ya se dice.
- **Borrar una sesión contada con la voz** ya se lleva su audio y lo que se entendió (el dueño lo aceptó el 27 de diciembre, [decisión 0082](../decisions/0082-borrar-tambien-el-audio.md)).
- **Las palabras que corriges** cuentan como voto para que Rolar las entienda de todos (`alias_suggestion_votes`). Es un uso que no es solo para
  ti: ya se dice. Si un abogado lo ve como finalidad secundaria, habrá que dar cómo negarse.
- **Gemini** está escrito como respaldo de la IA y solo entra con una llave de pago. La política no lo nombra: antes de encenderlo, se cambia.

## Lo que falta, por riesgo

**Antes de publicar en Google Play**

1. **Quién es el responsable.** Falta el nombre y el domicilio, en la política y en el aviso junto a la casilla. El dueño decide cuáles: no
   conviene que sea el de su casa sin preguntarle a un abogado. Google también pide el nombre del desarrollador.
2. **El enlace de privacidad de Health Connect** debe abrir la política. Hoy el plugin lo manda a la pantalla normal de la app (leído en el
   código, sin probar en teléfono). Pide APK nuevo. [Fuente](https://developer.android.com/health-and-fitness/health-connect/get-started)
3. **La voz.** Antes de pedir el micrófono, decir que el audio va a Cloudflare, con «Aceptar» y «Ahora no». Hoy la pantalla de grabar pide el
   permiso al abrir. [Fuente](https://support.google.com/googleplay/android-developer/answer/10144311)
4. **Publicar las páginas** en `GERARDOBR01/rolar` y enviar los formularios: las respuestas están en [`lanzamiento.md`](../lanzamiento.md).

**Pronto**

5. **Licencias en Tú.** La OFL pide que el aviso y el texto de la licencia vayan con la app (FAQ 1.20, [openfontlicense.org](https://openfontlicense.org));
   enseñarlos en una pantalla es buena práctica. La hace la oficina Técnica.
6. **Una cuenta que nadie usa:** decidir en cuánto tiempo se avisa y se borra (artículos 10 y 12).

**Con un abogado**

- Si la casilla basta como permiso «por escrito» (artículo 8), y si hace falta un registro que la cuenta no pueda cambiar: hoy la fecha y la
  versión viven en datos que la propia cuenta puede editar.
- Los menores. La ley no los menciona, y el reglamento de 2011 solo manda al Código Civil para sus derechos. Hoy el permiso de sus papás lo
  marca quien dice ser menor, y con el permiso nuevo no se le vuelve a preguntar.
- El domicilio.
- El «bloqueo» (artículos 2-III, 10 y 24): la ley habla de apartar los datos un tiempo antes de borrarlos; Rolar los borra al momento.
- Los contratos con quien procesa los datos: hoy son sus condiciones generales.
- Si los términos sirven también con quien ya tenía cuenta: se enlazan al crearla.

## Hecho el 27 de diciembre

La política completa, los términos de uso, el permiso de salud versión 3, el descargo de la ficha y las respuestas de los formularios. También, ese
mismo día: decir que el aspecto del Atleta se queda en el teléfono y que la letra Archivo es de otros.

## Marca

- Registrar en el IMPI cuesta unos $2,800 pesos por clase, según despachos. No se gasta nada ahora.
- «Rolar» es palabra común del jiu jitsu y podrían objetarla. Buscarla en MARCia es gratis y falta hacerlo.
- Un puño con una barra es un motivo común: protege poco por sí solo. Antes de registrar un logo, buscar parecidos.
- La licencia PolyForm Strict se queda: deja ver, no comerciar ni modificar. No impide que alguien copie; solo deja reclamar.

## Quedó pendiente de la pantalla Licencias

Lista los paquetes de npm y las letras. Faltan las bibliotecas de Android que baja Gradle (AndroidX, Fresco, OkHttp y otras, casi todas Apache-2.0): hay
que sacarlas de una compilación. Va antes de Google Play.
