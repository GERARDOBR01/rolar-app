# 0037. Volver de una pausa, y un campamento que baja poco a poco

**Fecha:** 2026-12-23. **Estado:** el campamento lo eligió el dueño; lo de volver espera su visto bueno en el PR.

**Contexto.** Se simularon 144 personas distintas durante 26 semanas (metas, equipo, dolores, torneos, faltas y vacaciones):
- Después de un mes sin gym, Rolar proponía un día fuerte con el mismo peso, y a veces subirlo.
- 1,730 opciones salían sin decir por qué.
- El campamento quitaba la mitad de las series durante cuatro semanas. La evidencia de 41 a 60% menos es para unas dos
  semanas de puesta a punto ([meta-análisis de 2007](https://pubmed.ncbi.nlm.nih.gov/17762369/)).

**Decisión.**
- **14 días o más sin gym:** el primer día es suave y lo dice. El siguiente, normal.
- **Un ejercicio que no haces hace 21 días:** no se propone cambiar el peso. **Hace 28:** vuelve con 10% menos. La fuerza casi
  no baja en las primeras cuatro semanas ([Bosquet, 2013](https://pubmed.ncbi.nlm.nih.gov/23529287/)); lo que se pierde antes
  es la costumbre al volumen. Los cortes exactos son prudencia nuestra, no salen de un estudio.
- **Campamento:** un tercio menos de series, con los ejercicios de siempre. Cansado, antes de rolar, en descarga o en las
  últimas dos semanas, la mitad.
- Toda opción dice al menos una razón.

**Consecuencias.** `people.ts` inventa personas con semilla y `people.test.ts` revisa lo que nunca debe pasar. Quien encuentre
una recomendación absurda agrega ahí la regla.

**Límite conocido.** Sin equipo y con dolor de muñeca o de hombro, el día de empuje puede quedar con un solo ejercicio: el
catálogo no tiene más que no carguen esa zona.
