// Solo para las pruebas care-24-*: qué ejercicios se quedan en dos series en un día fuerte sin nada que cuidar (decisión 0086).
import { entrenar, type Atleta } from './atletas';

export const cortosEnDiaFuerte = (atletas: Atleta[]): string[] =>
  atletas.flatMap((a) =>
    entrenar(a, 24).flatMap((d) =>
      d.opcion.kind !== 'train'
        ? []
        : (d.rutina?.exercises ?? []).filter((e) => !e.care && !e.mat && e.sets.filter((s) => s.set_type !== 'warmup').length <= 2).map((e) => `${a.nombre} ${d.hoy} ${e.exercise_id}`),
    ),
  );
