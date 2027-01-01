// Las oficinas de Rolar, en un solo lugar: de aquí las leen revisar.mjs, guardian.mjs y la regla «oficinas» de Seguridad, que
// falla si una de la lista no corre en CI, no va a la junta de los lunes o no tiene su documento.
export const OFICINAS = ['seguridad', 'tecnica', 'diseno', 'leyes'];

/** Las reglas de una oficina. */
export const cargar = async (nombre) => (await import(`./${nombre}/reglas.mjs`)).reglas;
