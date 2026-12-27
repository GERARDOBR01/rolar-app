# Oficina de leyes

La abrió el dueño el 27 de diciembre de 2026. Cuida que Rolar **cumpla lo que promete**, lo que pide la ley mexicana y lo que piden las
tiendas. No es un abogado: junta lo que hay que saber, revisa lo que una máquina puede ver y dice qué necesita a uno.

## Las reglas

| Regla | Qué revisa |
|---|---|
| `politica-al-dia` | Si cambia la política, cambian su fecha y su versión, y la app lo avisa. Nació de un descuido real del 27 de diciembre |
| `permiso-al-dia` | Si cambia lo que se acepta al crear la cuenta, se pide otra vez |
| `terceros` | Todo paquete y toda letra tiene una licencia que nos deja usarlo |
| `fechas` | Cada seis meses se vuelve a leer qué cambió en la ley y en Google Play |

Que la política publicada sea la del repo lo revisa la Vigilancia (`tools/prueba/legales.mjs`); que nombre a cada proveedor, la regla
`privacidad` de Seguridad. Lo ya leído se anota con su huella en `tools/oficinas/leyes/aceptado.mjs`, y cambiarlo es «dudoso» para el guardián.

```bash
npm run oficina -- leyes
```

## Lo que decide siempre el dueño

Qué se promete en la política y en la licencia, publicar un nombre o un domicilio, pagar un registro o un abogado, y llenar los
formularios de Google Play.

La investigación y lo pendiente, por riesgo: [`docs/research/leyes.md`](../research/leyes.md).
