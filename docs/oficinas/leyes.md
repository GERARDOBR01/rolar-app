# Oficina de leyes

La abrió el dueño el 27 de diciembre de 2026. **Su objetivo: estar muy informada y dar la mejor respuesta legal posible.** Cuida que Rolar
cumpla lo que promete, lo que pide la ley mexicana y lo que piden las tiendas. No es un abogado, y dice cuándo hace falta uno.

## Cómo se mantiene informada

| Fuente oficial | Qué se lee | Cada cuándo |
|---|---|---|
| [Cámara de Diputados](https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPDPPP.pdf) | La ley de datos personales. Primero, la fecha de «última reforma» | Cada seis meses, y antes de cambiar la política o el permiso |
| [Diario Oficial](https://www.dof.gob.mx) | Si ya salió el reglamento nuevo | Cada seis meses |
| Centro de Ayuda de Google Play: [datos del usuario](https://support.google.com/googleplay/android-developer/answer/10144311), [salud](https://support.google.com/googleplay/android-developer/answer/16679511), [permisos de salud](https://support.google.com/googleplay/android-developer/answer/12991134) y [seguridad de los datos](https://support.google.com/googleplay/android-developer/answer/10787469) | Qué piden la ficha, los permisos y los formularios | Cada seis meses, y antes de cada envío a revisión |
| Las condiciones de Supabase, Cloudflare, Google, GitHub y Expo | Qué hacen con los datos que procesan | Una vez al año, y al cambiar de proveedor |
| [OFL](https://openfontlicense.org) y [PolyForm](https://polyformproject.org) | Las licencias que usamos | Al agregar una letra o una pieza de otros |

La regla `fechas` avisa cuando toca. Un despacho o un blog sirven para encontrar algo, no para citarlo: se cita el texto oficial.

**Cada respuesta dice** tres cosas: la fuente con su artículo o enlace, la fecha en que se leyó, y si es **obligación**, **buena práctica** u
**opinión**. Lo que no se pudo abrir se dice; no se rellena de memoria.

**Manda a un abogado** cuando: el texto se puede leer de dos formas y equivocarse cuesta; hay menores, una filtración, una queja o una carta de
alguien; hay que firmar, registrar o publicar un nombre o un domicilio; o el dueño va a gastar o a cobrar.

## Las reglas

| Regla | Qué revisa |
|---|---|
| `politica-al-dia` | Si cambia la política, cambian su fecha y su versión, y la app lo avisa. Nació de un descuido real del 27 de diciembre |
| `permiso-al-dia` | Si cambia lo que se acepta al crear la cuenta, se pide otra vez |
| `politica-completa` | La política dice tus derechos y plazos, qué es sensible, cómo retirar el permiso, cuánto se guarda, quién está fuera de México, qué pasa si algo se filtra y cómo se avisan los cambios |
| `terminos` | Los términos tienen fecha, dicen que no es un médico y se enlazan desde la política y al crear la cuenta |
| `descargo` | La descripción de la ficha dice que no es un dispositivo médico y que consultes a un profesional |
| `misma-edad` | La política, los términos y la ficha dicen la edad mínima de `packages/core`, y la app la toma de ahí |
| `color` | Las páginas legales solo usan colores de `theme.ts` |
| `voz-se-borra` | Borrar una sesión contada con la voz se lleva su audio ([decisión 0082](../decisions/0082-borrar-tambien-el-audio.md)) |
| `terceros` | Todo paquete y toda letra tiene una licencia que nos deja usarlo |
| `fechas` | Cada seis meses se vuelve a leer qué cambió en la ley y en Google Play |

Que la política publicada sea la del repo lo revisa la Vigilancia (`tools/prueba/legales.mjs`); que nombre a cada proveedor, la regla
`privacidad` de Seguridad. Lo ya leído se anota con su huella en `tools/oficinas/leyes/aceptado.mjs`, y cambiarlo es «dudoso» para el guardián.

```bash
npm run oficina -- leyes
```

## Si alguien pide sus datos

Llega al correo de contacto. Se anota el día, porque de ahí corren los plazos.

1. ¿Escribe desde el correo de su cuenta? Es suficiente. Si no, se le pide que lo haga o algo que lo compruebe. Nunca se dice si otro correo
   tiene cuenta.
2. Se contesta en **20 días hábiles** qué procede y por qué, por el mismo medio (artículos 31 y 33).
3. Si procede, se hace en los **15 días hábiles** siguientes y se le avisa. Si se borró algo, desaparece del respaldo en unas cuatro semanas.
4. Ni la petición ni sus datos se escriben en este repo.

## Si se filtra algo

La ley pide avisar **de inmediato** cuando afecta de forma significativa a la gente (artículo 19). Con datos de salud, se supone que sí.

1. **Cerrar:** quitar el acceso y cambiar las llaves (oficina de Seguridad). Guardar los registros antes de que se borren.
2. **Saber:** qué datos, de cuántas cuentas, desde cuándo y si alguien los vio. Lo que no se sabe se dice que no se sabe.
3. **Decirle al dueño** el mismo día. Él decide si llama a un abogado; se recomienda siempre.
4. **Avisar a cada persona a su correo,** sin esperar a saberlo todo: qué pasó, qué datos, qué se hizo, qué puede hacer y a dónde escribir.
5. **Arreglar y dejar una regla o una prueba** para que no vuelva a pasar. Al repo público solo llega cuando ya está cerrado, sin datos de nadie.

## Lo que decide siempre el dueño

Qué se promete en la política y en la licencia, publicar un nombre o un domicilio, pagar un registro o un abogado, y llenar los
formularios de Google Play.

La investigación y lo pendiente, por riesgo: [`docs/research/leyes.md`](../research/leyes.md).
