// La vista en el navegador con los dobles: en el navegador, la base del teléfono (expo-sqlite) arranca en un worker y
// las llamadas síncronas fallan hasta que termina. Se espera a que abra una vez y luego arranca la app como siempre.
import { openDatabaseAsync } from 'expo-sqlite';

// Al recargar deprisa, la página de antes puede tener la base tomada todavía («createSyncAccessHandle»): se espera a que la suelte.
// Solo pasa en el navegador; en el teléfono la app es una sola.
const abrir = (faltan) =>
  openDatabaseAsync('rolar.db').then(
    () => require('expo-router/entry-classic'),
    (e) => {
      if (!faltan || !/createSyncAccessHandle/.test(String(e?.message))) throw e;
      setTimeout(() => abrir(faltan - 1), 300);
    },
  );
abrir(30);
