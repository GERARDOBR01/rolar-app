# 0096. Tus datos no se copian de un teléfono a otro

**Fecha:** 2027-01-01. **Estado:** lo decidió el dueño (lo encontró Seguridad).

- **El hueco:** la copia en la nube de Android ya estaba apagada (`allowBackup: false`), pero desde Android 12 algunos fabricantes
  igual copian todo en la transferencia directa al estrenar teléfono
  ([ayuda](https://developer.android.com/identity/data/autobackup)): la sesión, los audios sin subir y lo de salud guardado.
- **Decisión:** `apps/mobile/plugins/with-no-device-transfer.js` excluye todo, en la nube y entre teléfonos.
- **Lo que cuesta:** en un teléfono nuevo entras a tu cuenta y vuelve lo de la nube. Lo que solo vive en el teléfono (foto, tu Atleta,
  recuerdos, notas de ejercicios) no pasa.
- **Es un cambio nativo:** cambia la versión nativa, así que un APK de antes ya no recibe actualizaciones; hay que instalar el nuevo encima.
