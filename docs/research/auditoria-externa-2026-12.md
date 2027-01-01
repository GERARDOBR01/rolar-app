# Auditoría externa, 27-dic-2026

La hizo un agente que no conocía el proyecto, sobre el commit `4600037`: la usó como persona nueva y luego leyó el código. Calificación
general: **7 de 10**. Uso 7.5, diseño 8, función 7.5, **salud 5**, seguridad 9, privacidad y legal 6.5, código y pruebas 8.5.

| Hallazgo | Qué se hizo |
|---|---|
| Ayuda a bajar de peso a quien ya está bajo de peso; calorías sin piso | [0084](../decisions/0084-peso-y-comida-seguros.md) |
| Dolores que no entiende, señales de urgencia, la edad no cambia el entreno | [0085](../decisions/0085-senales-de-alarma-y-edad.md) |
| La letra al doble rompe pantallas | Arreglado; el robot ya la prueba (letra 2 a 360 puntos) |
| Una ruta que no existe sale en inglés | Pantalla propia (`app/+not-found.tsx`) |
| `borrar-cuenta.html` no nombra peso, comida ni rutinas | Arreglado |
| `config.toml` pedía menos que la app | 8 caracteres y correo confirmado; **falta comprobarlo en la nube** |
| Falta el nombre y el domicilio del responsable | Lo decide el dueño |
| Audios descartados y cuentas sin usar se quedan | Lo decide el dueño: es borrar datos |
| Falta que lo vean un fisioterapeuta, alguien de salud, un entrenador y un abogado | Personas, no agentes |

No pudo probar un teléfono real, el micrófono, la IA de verdad ni la nube en producción.
