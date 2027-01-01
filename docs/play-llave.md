# La llave de Google Play, paso a paso

Google solo acepta paquetes firmados con **tu** llave. Es un archivo y una contraseña. Se hace una vez, en tu PC con Windows.
Nunca los mandes por chat o correo, ni los subas al repo.

## 1. ¿Ya la tienes?

Abre `Documentos\Palestra-Play`. Si está `upload-key.p12` y sabes su contraseña (mira el `LEEME` de esa carpeta), esa sirve:
salta al paso 3 y cambia `Rolar-llave` por `Palestra-Play` en las órdenes.

## 2. Crearla (solo si no la tienes)

1. Busca **Git Bash** en el menú de inicio (viene con Git; si no está, se baja de <https://git-scm.com>).
2. Piensa una contraseña de 12 caracteres o más, sin espacios, y anótala en tu gestor de contraseñas.
3. Pega estas órdenes, **una por una**:

```bash
mkdir -p ~/Documents/Rolar-llave && cd ~/Documents/Rolar-llave
```

```bash
MSYS_NO_PATHCONV=1 openssl req -x509 -newkey rsa:4096 -sha256 -days 10950 -subj "/CN=Rolar" -keyout llave.pem -out cert.pem
```

Te pide la contraseña dos veces. No se ve nada mientras escribes: es normal.

```bash
openssl pkcs12 -export -inkey llave.pem -in cert.pem -name rolar -out upload-key.p12
```

Te la pide tres veces: usa **la misma** siempre.

```bash
rm llave.pem cert.pem
```

Si alguna orden de `openssl` se queda pensando sin preguntarte nada, ciérrala con `Ctrl+C` y vuelve a pegarla con `winpty ` delante.

**Guarda una copia** de `upload-key.p12` en una memoria USB.

## 3. Ponerla en GitHub

1. En la misma ventana de Git Bash, copia la llave como texto:

```bash
cd ~/Documents/Rolar-llave && base64 -w0 upload-key.p12 | clip
```

2. Abre <https://github.com/GERARDOBR01/rolar-app/settings/environments>, entra a **publicar** y toca **Add environment secret** (si no existe,
   haz antes el paso 1 de [`secretos.md`](oficinas/secretos.md)). Ahí solo los abre main. Son cuatro:

| Name (cópialo tal cual) | Secret |
|---|---|
| `ROLAR_UPLOAD_KEYSTORE_BASE64` | Pega lo que copiaste (`Ctrl+V`) |
| `ROLAR_UPLOAD_STORE_PASSWORD` | Tu contraseña |
| `ROLAR_UPLOAD_KEY_ALIAS` | `rolar` |
| `ROLAR_UPLOAD_KEY_PASSWORD` | La misma contraseña |

3. Copia cualquier otra cosa para que la llave no se quede en el portapapeles.

Con una llave de antes, el alias puede ser otro. Sale aquí, en la línea `friendlyName`:

```bash
openssl pkcs12 -in upload-key.p12 -nokeys -info
```

## 4. Hacer el paquete

1. En GitHub: **Actions > Paquete para Google Play > Run workflow**. Deja «Ensayo» sin marcar.
2. Cuando salga en verde, en **Releases** aparece el borrador «Rolar para Google Play», que solo ves tú. Descarga `rolar.aab`.

Si sale en rojo, copia el mensaje del paso que falló y pégalo en el chat del proyecto (no pegues contraseñas).

## 5. Subirlo a la prueba interna (cuando tengas la cuenta)

1. En [Play Console](https://play.google.com/console): **Create app**, nombre Rolar.
2. **Testing > Internal testing > Create new release** y sube `rolar.aab`.
3. Acepta **Play App Signing**: Google guarda la llave con la que la app llega a los teléfonos, y la tuya solo sirve para subir.
   Si un día la pierdes, se pide otra ahí mismo.
4. En **Testers** agrega tu correo, publica la versión de prueba y abre el enlace de invitación en tu teléfono.
5. Antes de instalar, desinstala tu APK de ahora: van con llaves distintas. Abre la app con señal antes, para que suba lo pendiente.
