# Los secretos de publicación

Quien pueda subir una rama puede cambiar un flujo en esa rama. Con los secretos sueltos en el repositorio, ese flujo cambiado los podría
leer. Por eso van en un **environment** de GitHub llamado `publicar`, que solo se abre desde `main`. En un repo público es gratis.

Los flujos ya lo piden (`environment: publicar`) y la regla `flujos` no deja que un trabajo use un secreto sin él. Mientras el environment no
esté preparado todo sigue sirviendo como antes, pero **sin esta protección**: la ponen los pasos de abajo.

## Prepararlo (una vez, unos diez minutos)

1. **Crear el environment.** En [Settings > Environments](https://github.com/GERARDOBR01/rolar-app/settings/environments): **New environment**,
   nombre `publicar` (si ya está en la lista, entra a él). En **Deployment branches and tags** escoge **Selected branches and tags**,
   **Add deployment branch or tag rule**, escribe `main` y guarda. No pongas revisores: la Vigilancia y el respaldo corren solos.
2. **Poner los secretos ahí**, con **Add environment secret**. GitHub no enseña los de antes, así que se hacen nuevos:

   | Nombre | De dónde sale |
   |---|---|
   | `EXPO_TOKEN` | [expo.dev > Access tokens](https://expo.dev/settings/access-tokens) |
   | `SUPABASE_ACCESS_TOKEN` | [Supabase > Access Tokens](https://supabase.com/dashboard/account/tokens) |
   | `SUPABASE_DB_PASSWORD` | La que ya tienes, si la usas; es opcional |
   | `ROLAR_UPLOAD_*` (cuatro) | [`play-llave.md`](../play-llave.md) |

3. **Comprobar.** En Actions, corre a mano desde `main` **Vigilancia** y **Oficinas**. Las dos en verde: los nuevos sirven.
   `EXPO_TOKEN` se comprueba en la siguiente actualización.
4. **Quitar los de antes.** En [Secrets and variables > Actions](https://github.com/GERARDOBR01/rolar-app/settings/secrets/actions) borra los
   de **Repository secrets** con esos nombres, y revoca los tokens viejos en Expo y Supabase. Hasta este paso no hay protección: un secreto del
   repositorio lo sigue leyendo cualquier rama.

Las **variables** (`vars`) se quedan donde están: son públicas.

## Después

- Un flujo con secretos corrido a mano desde otra rama sale en rojo sin empezar: es lo que se busca. El ensayo de Google Play no usa
  secretos y corre desde cualquiera.
- Esto cuida tanto como se cuide `main`. En [Settings > Rules](https://github.com/GERARDOBR01/rolar-app/settings/rules) conviene una regla para
  `main` que no deje borrarla ni reescribir su historia.
- **Si uno se filtra:** primero revócalo donde se creó (Expo, Supabase), luego pon uno nuevo en `publicar`. Borrar el commit no sirve.
