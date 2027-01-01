#!/usr/bin/env bash
# El recorrido de Rolar en un Android de verdad (decisión 0029): la app compilada con la Supabase de mentira
# (apps/mobile/dobles, ROLAR_DOBLES=1) se abre en varios días, se toca como lo harías tú y se fotografía cada pantalla.
# Falla si un texto que debe salir no sale o si la app se cierra. Lo corre .github/workflows/recorrido.yml.
# Necesita un emulador con root (imagen google_apis) para cambiar la fecha. Uso: tools/prueba/recorrido.sh rolar.apk
set -euo pipefail

APK=${1:?Falta el APK}
PKG=com.gerardobr01.rolar
AQUI=$(cd "$(dirname "$0")" && pwd)
OUT=${OUT:-capturas}
mkdir -p "$OUT"
n=0

# En GitHub, el emulador a veces no termina de apagarse por su crashpad_handler y el trabajo se cancela al llegar a su tope
# aunque todo haya salido bien (ReactiveCircus/android-emulator-runner#385). Se le pide que salga antes de apagar.
if [ -n "${GITHUB_ACTIONS:-}" ]; then trap 'pkill -TERM -f crashpad_handler || true' EXIT; fi

foto() { n=$((n + 1)); adb exec-out screencap -p > "$OUT/$(printf '%02d' $n)-$1.png"; }
leer() { adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1 || true; adb pull /sdcard/ui.xml ui.xml > /dev/null; }
viva() { adb shell pidof $PKG > /dev/null || { echo "::error::La app se cerró ($1)."; foto "cerrada"; exit 1; }; }
# Espera hasta 20 s a que aparezca un texto; si no, falla con foto.
hay() {
  for _ in $(seq 1 16); do leer; python3 "$AQUI/ui.py" hay "$1" ui.xml && return 0; sleep 2; done
  echo "::error::No apareció «$1»."; foto "falta"; exit 1
}
toca() {
  hay "$1"
  read -r x y < <(python3 "$AQUI/ui.py" donde "$1" ui.xml)
  adb shell input tap "$x" "$y"
  sleep 2
  viva "después de tocar «$1»"
}
# Pausa el reloj del paso a paso tocando donde está el botón: mientras corre, la pantalla cambia cada segundo y uiautomator no
# alcanza a leerla (tardaba tanto que el paso avanzaba solo).
pausa() { sleep 1; adb shell input tap "$1" "$2"; sleep 1; hay "En pausa"; }
atras() { adb shell input keyevent 4; sleep 2; }
# Desde dónde desliza: por encima de la barra de abajo, que no deja pasar el dedo.
DESDE=1750
# Desde qué altura tapa la barra de abajo: lo que quede detrás se sube antes de tocarlo.
TAPA=2080
# Baja la pantalla (o la hoja que sube) hasta que aparezca un texto; hasta 16 veces.
busca() {
  local x y antes
  for _ in $(seq 1 16); do
    leer
    if python3 "$AQUI/ui.py" hay "$1" ui.xml; then
      # Ya está, pero puede seguir moviéndose o quedar detrás de la barra: se espera a que quede quieto y a la vista, para que
      # el toque le dé a él.
      read -r x y < <(python3 "$AQUI/ui.py" donde "$1" ui.xml)
      for _ in 1 2 3 4; do
        antes=$y
        if [ "$y" -gt "$TAPA" ]; then adb shell input swipe 540 $DESDE 540 $((DESDE - 400)) 500; fi
        sleep 2; leer
        read -r x y < <(python3 "$AQUI/ui.py" donde "$1" ui.xml) || true
        [ -n "$y" ] || { y=$antes; continue; }
        if [ "$y" = "$antes" ] && [ "$y" -le "$TAPA" ]; then break; fi
      done
      return 0
    fi
    adb shell input swipe 540 $DESDE 540 750 500; sleep 2
  done
  echo "::error::No apareció «$1» ni bajando."; foto "falta"; exit 1
}
# Que un texto salga como parte de otro (p. ej. «kcal» en «2,600 kcal»); espera hasta 20 s.
contiene() {
  for _ in $(seq 1 16); do leer; python3 "$AQUI/ui.py" contiene "$1" ui.xml && return 0; sleep 2; done
  echo "::error::No apareció nada con «$1»."; foto "falta"; exit 1
}
# Que un texto NO salga (ni como parte de otro).
nohay() { leer; if python3 "$AQUI/ui.py" contiene "$1" ui.xml; then echo "::error::Salió «$1» y no debía."; foto "sobra"; exit 1; fi; }
# Escribe en el campo de texto enfocado, renglón por renglón (adb no escribe acentos: solo ASCII).
escribe() { local first=1; for line in "$@"; do [ $first = 1 ] || adb shell input keyevent 66; first=0; adb shell input text "${line// /%s}"; done; sleep 1; }
# El lugar que se ve («Lugar: Miami»), y que dos días del mismo tipo no lo repitan.
lugar() { leer; python3 "$AQUI/ui.py" empieza "Lugar:" ui.xml || true; }
distintos() { [ -n "$1" ] && [ "$1" != "$2" ] || { echo "::error::Se repitió el lugar ($3): «$1» y «$2»."; exit 1; }; }
# Guardar la hoja como salió. Si a algo le falta peso pregunta «¿Con cuánto?»: aquí se guarda sin él (decisión 0091).
salio() {
  toca "Salió como en la hoja"; leer
  if python3 "$AQUI/ui.py" hay "Guardar sin peso" ui.xml; then foto con-cuanto; busca "Guardar sin peso"; toca "Guardar sin peso"; fi
}
# El Atleta que se ve (su etiqueta de accesibilidad: qué hace y cómo viene).
monito() { leer; python3 "$AQUI/ui.py" empieza "Tu Atleta" ui.xml || true; }
# Desliza a la izquierda en la parte de arriba (la escena o el disco) y revisa que cambie el monito.
desliza() {
  local antes despues
  antes=$(monito)
  adb shell input swipe 950 760 130 760 800; sleep 3; viva "al deslizar"
  despues=$(monito)
  [ -n "$antes" ] && [ "$antes" != "$despues" ] || { echo "::error::Deslizar no cambió el monito ($1): «$antes» → «$despues»."; foto "no-deslizo"; exit 1; }
}
# La fecha del teléfono (YYYY-MM-DD) a las 10 de la mañana; la app se abre de cero para que lo tome.
dia() {
  local y=${1:0:4} m=${1:5:2} d=${1:8:2}
  adb shell date "${m}${d}1000${y}.00" > /dev/null
  abrir
}
abrir() {
  adb shell am force-stop $PKG
  adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1 > /dev/null 2>&1
  sleep 10
  viva "al abrir"
}

adb root > /dev/null; adb wait-for-device
adb shell settings put global auto_time 0
# Un emulador lento avisa «System UI isn't responding» encima de la app. Si la que se cierra es Rolar, lo ven `viva` y el logcat.
adb shell settings put global hide_error_dialogs 1
adb install -r "$APK" > /dev/null
# El guiado pide permiso de notificaciones (el entreno en la pantalla de bloqueo) y su aviso tapa la app: se da desde aquí.
adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS
adb logcat -c

# La política de privacidad cambió: la app lo dice al abrir, una sola vez.
dia 2026-12-01; hay "Cambió la política de privacidad"; foto politica; toca "Entendido"
abrir; nohay "Cambió la política"

# Escribe en el campo número tal de la pantalla y cierra el teclado, para que no tape lo que sigue.
campo() {
  local x y
  leer; read -r x y < <(python3 "$AQUI/ui.py" campo "$1" ui.xml); adb shell input tap "$x" "$y"; sleep 1
  escribe "$2"; adb shell input keyevent 111; sleep 1
}

# PARTE=grande corre solo la letra grande, al final (Run workflow > parte): para no esperar todo al ajustar pantallas.
if [ "${PARTE:-todo}" != grande ]; then
# ── Una persona nueva: crea su cuenta y entra ──
# La bienvenida sale sola y Hoy no se queda en «Preparando tu día». Antes solo salía al cerrar la app y volver a abrirla.
toca "Tú"; busca "Salir de la cuenta"; toca "Salir de la cuenta"
toca "Crear una cuenta"; hay "Año en que naciste"
campo 1 "nueva@ejemplo.com"; campo 2 "inventada123"; campo 3 "1995"
# El texto del permiso, como está en la app: tocarlo marca la casilla.
PERMISO="$(sed -n "/CONSENT_TEXT =/{n;s/^ *'//;s/';\$//p;}" "$AQUI/../../apps/mobile/src/lib/consent.ts") Qué se guarda"
busca "$PERMISO"; toca "$PERMISO"
# El botón queda al final de la hoja, y el título dice lo mismo: se baja antes de tocarlo.
adb shell input swipe 540 1750 540 750 500; sleep 2; foto cuenta-nueva; toca "Crear cuenta"
hay "Olvidé mi contraseña"; toca "Entrar"
hay "Tu coach de gym, acomodado a tu tapete"; foto cuenta-nueva-bienvenida
toca "Lo hago después"; sleep 5; hay "Hoy"; nohay "Preparando tu día"; foto cuenta-nueva-hoy
# La siguiente vez que se abre, el doble vuelve a su cuenta con historia.
# ── Los días: jiu jitsu (martes y jueves), gym (lunes, miércoles, viernes) y descanso, cada uno con su lugar ──
dia 2026-12-01; hay "Jiu jitsu"; hay "Anotar jiu jitsu"; foto hoy-martes-jiu-jitsu; j1=$(lugar)
dia 2026-12-03; hay "Jiu jitsu"; foto hoy-jueves-jiu-jitsu; j2=$(lugar)
dia 2026-12-08; hay "Jiu jitsu"; foto hoy-martes-otro-lugar; j3=$(lugar)
# Dos lugares por tipo (decisión 0033): días seguidos del mismo tipo nunca repiten; el tercero vuelve al primero.
distintos "$j1" "$j2" "martes y jueves"; distintos "$j2" "$j3" "jueves y martes"; [ "$j1" = "$j3" ] || { echo "::error::Con dos lugares, el tercer día de jiu jitsu debía volver al primero: «$j1» y «$j3»."; exit 1; }
dia 2026-12-04; hay "Ver la hoja"; foto hoy-viernes-gym; g1=$(lugar)
dia 2026-12-07; hay "Ver la hoja"; foto hoy-lunes-gym; g2=$(lugar)
distintos "$g1" "$g2" "viernes y lunes de gym"
dia 2026-12-06; hay "Descanso"; foto hoy-domingo-descanso; d1=$(lugar)
dia 2026-12-12; hay "Descanso"; foto hoy-sabado-descanso; d2=$(lugar)
distintos "$d1" "$d2" "dos descansos"
echo "Lugares: jiu jitsu $j1, $j2, $j3; gym $g1, $g2; descanso $d1, $d2."

# Los puntos y deslizar cambian el monito por el de la otra opción del día; la escena se queda.
dia 2026-12-02; hay "Ver la hoja"; foto hoy-miercoles-gym
antes=$(monito); toca "Otra opción"; despues=$(monito)
[ -n "$antes" ] && [ "$antes" != "$despues" ] || { echo "::error::«Otra opción» no cambió el monito: «$antes» → «$despues»."; foto "no-cambio"; exit 1; }
foto hoy-otra-opcion
desliza "lugares"; foto hoy-deslizar
dia 2026-12-02

# ── «Cambiar el día» (decisiones 0044 y 0050): el día se acomoda a la vista, y se puede deshacer ──
toca "Cambiar el día"; hay "30 min"; foto cambiar-el-dia; busca "Muy largo"; toca "Muy largo"; contiene "Dijiste que era muy largo"; foto no-me-tocaba-acomodado
toca "Cambiar el día"; busca "Deshacer lo que dije hoy"; toca "Deshacer lo que dije hoy"; nohay "Dijiste que era"
# ── Hoy es corto (decisión 0087): abajo solo Mañana y Cómo estás. Las rutinas y la comida se llegan por Tú; la técnica, por Mapa ──
busca "Cómo estás"; nohay "Tus rutinas"; nohay "Técnica de la semana"; nohay "Comida de hoy"; foto hoy-abajo
# ── Cómo estás (decisión 0043): las barras, desde Hoy ──
busca "Cómo estás"; toca "Cómo estás"; hay "Qué tan cargado estás"; hay "Pierna"; foto como-estas
toca "Pierna"; contiene "Lo que la cargó"; foto como-estas-pierna; busca "Tu fuerza"; adb shell input swipe 540 1600 540 1000 500; sleep 2; foto tu-fuerza
toca "Hoy"; dia 2026-12-02

# ── Un entreno de principio a fin ──
toca "Ver la hoja"; hay "Salió como en la hoja"; hay "Iniciar entreno"; foto la-hoja
# Modo gym (decisión 0093): el telón pasa y queda la hoja con la luz baja.
toca "Iniciar entreno"; sleep 3; hay "Entrenando"; nohay "Iniciar entreno"; foto modo-gym
# Cómo se sintió, desde la hoja (decisión 0036): un toque y la fila lo dice.
toca "Press banca"; toca "Cómo se sintió"; hay "Al límite"; foto como-se-sintio; toca "Fácil"; contiene "Se sintió: fácil"; foto la-hoja-facil
salio; sleep 3; hay "Hecho."; foto hecho
toca "Listo"; hay "Listo"; foto hoy-listo

# ── Diario y jiu jitsu ──
toca "Diario"; hay "Sesiones"; foto diario
toca "Ejercicios"; toca "Guía"; hay "Calentar"; foto guia; nohay "Volver de un dolor"
# Estirar y calentar con dibujos y reloj (decisión 0046).
toca "Estirar"; toca "Pierna"; hay "Paso a paso · 8 min"; foto estirar; toca "Paso a paso · 8 min"; pausa 910 2050; hay "Un lado · 1 de 2"; foto paso-reloj
toca "Siguiente"; pausa 910 2050; hay "El otro lado · 1 de 2"; foto paso-siguiente; atras; atras
toca "Calentar"; hay "Paso a paso · 5 min"; foto calentar; toca "Paso a paso · 5 min"; pausa 910 2050; toca "Siguiente"; hay "Círculos de brazos"; foto paso-calentar; atras; atras; atras; toca "Sesiones"
toca "Tus rolas"; contiene "Lo que más te sale"; foto tus-rolas; atras
dia 2026-12-01; toca "Anotar jiu jitsu"; hay "Qué fue"; hay "Con kimono"; foto anotar-jiu-jitsu; busca "Anotar tus rolas"; toca "Anotar tus rolas"; busca "Mataleón"; foto anotar-rolas; atras

# ── Antes del micrófono, dice a dónde va tu voz; «Ahora no» deja seguir y vuelve a preguntar. Licencias, en Tú ──
dia 2026-12-02; toca "Anotar"; toca "Contarla con la voz"; toca "Empezar a grabar"; hay "Antes de grabar"; contiene "Cloudflare"; foto antes-de-grabar
toca "Ahora no"; toca "Empezar a grabar"; hay "Antes de grabar"; toca "Ahora no"; atras
toca "Tú"; busca "Licencias"; toca "Licencias"; hay "Archivo"; foto licencias; toca "Archivo"; contiene "Archivo Project Authors"; foto licencia-archivo; atras; atras

# ── Mapa BJJ-gym, técnica de la semana y la ficha de un ejercicio con su viñeta ──
dia 2026-12-02; toca "Mapa"; hay "Del suelo al final"; hay "Técnica de la semana"; hay "El gym que la refuerza"; foto mapa; busca "Ver el mapa completo"; toca "Ver el mapa completo"; foto mapa-completo
toca "Hoy"; busca "Mañana"; toca "Mañana"; hay "Lo que viene"; foto lo-que-viene; toca "Listo"; toca "Mapa"; toca "Técnica de la semana"; foto tecnica; busca "Ver en el mapa"; toca "Ver en el mapa"; hay "Del suelo al final"; foto mapa-desde-tecnica
toca "Diario"; toca "Ejercicios"; busca "Sentadilla con barra"; toca "Sentadilla con barra"; hay "1RM estimado"; foto ejercicio; atras

# ── Lo que se vio en el teléfono el 5 de diciembre (escena del doble: martes 15) ──
# Un jiu jitsu marcado que ya pasó no tapa el de hoy; la espalda anotada hace 8 días pregunta si sigue y no cuenta días.
dia 2026-12-15; hay "Jiu jitsu"; hay "Anotar jiu jitsu"; busca "¿Te sigue doliendo la espalda baja?"; nohay "Llevas"; foto fallos-jiu-jitsu-y-dolor
toca "Ya bajó"; sleep 2; nohay "Te sigue doliendo"; foto dolor-ya-bajo
# Volver de un dolor está apagado (decisión 0094): al bajar, Hoy ya no ofrece ejercicios.
nohay "Ver ejercicios"

# ── Tus rutinas: un programa del libro, abrir una y pegar la de tu entrenador ──
dia 2026-12-02; toca "Tú"; busca "Tus rutinas"; toca "Tus rutinas"; hay "Un programa del libro"; foto rutinas-vacio
toca "Un programa del libro"; busca "Tres de gym y jiu jitsu"; toca "Tres de gym y jiu jitsu"; hay "Empuje y hombro sano"; foto libro-programa
busca "Usar este programa"; toca "Usar este programa"; hay "Tu plan"; hay "Jalón y agarre"; foto rutinas-plan
toca "Jalón y agarre"; busca "Empezar"; foto rutina-editor; atras
busca "Pegar una rutina"; toca "Pegar una rutina"; hay "Leer la rutina"
read -r x y < <(python3 "$AQUI/ui.py" campo 1 ui.xml); adb shell input tap "$x" "$y"; sleep 1
escribe "Zancadas 3x10 por pierna" "Sentadilla libre 5x5 100kg" "Remo con mancuerna 3x12 c/brazo" "Curl alterno 3x12"
atras; toca "Leer la rutina"; hay "Desplantes"; hay "Sentadilla con barra"; hay "Remo con mancuerna"; busca "Curl con mancuernas"; foto pegar-leida
busca "Guardar en tu plan"; toca "Guardar en tu plan"; busca "Rutina 1"; foto rutinas-con-la-pegada
# Con rutinas tuyas, el botón de anotar también las abre.
dia 2026-12-02; toca "Anotar"; toca "Una rutina tuya"; hay "Tu plan"; foto rutinas-desde-anotar; atras
# ── Atleta y comida (decisión 0030): la comida del día, buscar un alimento y sumarlo, la tendencia del peso ──
# En campamento de torneo (escena del doble), la comida sale en Hoy con su línea del pesaje.
dia 2026-12-16; busca "Comida de hoy"; contiene "kcal"; contiene "Te faltan"; foto hoy-campamento
dia 2026-12-02; toca "Tú"; busca "Comida de hoy"; foto tu-comida
toca "Comida de hoy"; hay "Porciones"; hay "Proteína"; contiene "kcal"; foto comida
# Con el teclado a medio abrir, el emulador revuelve las primeras letras («rtotilla»): se espera a que abra.
toca "Buscar alimento"; sleep 4; escribe "tortilla"
# adb a veces cambia dos letras de lugar al escribir tan rápido («otrtilla»): se borra y se escribe otra vez.
for _ in 1 2; do
  sleep 2; leer; python3 "$AQUI/ui.py" hay "Tortilla de maiz" ui.xml && break
  for _ in 1 2 3 4 5 6 7 8 9 10; do adb shell input keyevent 67; done; escribe "tortilla"
done
hay "Tortilla de maiz"; foto buscar-alimento
toca "Tortilla de maiz"; hay "Sumar"; toca "2"; contiene "cereales"; foto alimento-porciones
toca "Sumar"; sleep 2; hay "Porciones"; foto comida-sumada; atras
toca "Tú"; busca "Peso y medidas"; toca "Peso y medidas"; hay "Tu tendencia"; contiene "por semana"; foto atleta
busca "Tus pesajes"; foto atleta-pesajes; atras; toca "Hoy"
# De vuelta al martes de jiu jitsu, como esperan los estilos de abajo.
dia 2026-12-01

# ── Los tres estilos: Lugares, Atardecer y Emblema ──
toca "Tú"; hay "Estilo"; foto tu
# «Estilo» puede quedar detrás de la barra de abajo (pasó al sumar «Tu Atleta»): se sube antes de tocarlo.
busca "Lugares"; toca "Lugares"; toca "Atardecer"; toca "Hoy"; foto hoy-atardecer
desliza "atardecer"; foto hoy-atardecer-deslizar
toca "Tú"; busca "Atardecer"; toca "Atardecer"; toca "Emblema"; toca "Hoy"; foto hoy-emblema
# De vuelta en Lugares. La opción que elegiste al deslizar se queda hasta reabrir: se reabre para empezar por la primera.
toca "Tú"; busca "Emblema"; toca "Emblema"; toca "Lugares"; toca "Hoy"; abrir; hay "Jiu jitsu"

# ── En oscuro ──
adb shell cmd uimode night yes; abrir; hay "Jiu jitsu"; foto hoy-oscuro
toca "Tú"; foto tu-oscuro
adb shell cmd uimode night no

# ── Serie por serie: al terminar un ejercicio, en el descanso, pregunta cómo se sintió ──
dia 2026-12-04; toca "Tú"; busca "Con la hoja"
# Puede quedar detrás de la barra de abajo, y el toque le daría a la barra: se sube un poco más.
adb shell input swipe 540 1400 540 900 500; sleep 2; toca "Con la hoja"; toca "Guiado"; toca "Hoy"
toca "Empezar entreno"; hay "Serie hecha"; foto serie
for _ in 1 2 3 4 5 6 7 8; do
  leer; python3 "$AQUI/ui.py" contiene "¿Cómo se sintió" ui.xml && break
  if python3 "$AQUI/ui.py" hay "Saltar" ui.xml; then toca "Saltar"; fi
  toca "Serie hecha"
done
contiene "¿Cómo se sintió"; toca "Justo"; foto serie-como-se-sintio

fi

# ── Teléfono chico (360 × 640) y letra grande (1.3, la más grande del ajuste normal de Android) ──
# Se revisa que se pueda llegar a todo; que nada salga cortado se ve en las fotos. Cada bloque va por su cuenta: si uno
# falla, los demás igual dejan sus fotos, y al final el recorrido sale mal.
nombres() { leer; local s; s=$(python3 "$AQUI/ui.py" sinnombre - ui.xml); [ -z "$s" ] || { echo "::warning::Sin nombre para el lector de pantalla ($1): $s"; }; }
grande() { foto "grande-$1"; nombres "$1"; }
sube() { adb shell input swipe 540 1300 540 500 500; sleep 2; }
mal=0
# Lo empezado se descarta: la app se abre limpia.
adb shell pm clear $PKG > /dev/null; adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS
# Limpia otra vez dice que cambió la política: se cierra aquí, para que no tape la primera pantalla.
( n=49; dia 2026-12-02; hay "Cambió la política de privacidad"; toca "Entendido" ) || mal=1
DESDE=1450; TAPA=1560; adb shell wm size 1080x1920; adb shell wm density 480; adb shell settings put system font_scale 1.3
( n=50; dia 2026-12-02; hay "Hoy"; grande hoy-gym; busca "Cómo estás"; grande hoy-abajo ) || mal=1
( n=55; dia 2026-12-02; busca "Ver la hoja"; toca "Ver la hoja"; hay "Salió como en la hoja"; grande hoja; sube; grande hoja-abajo
  salio; sleep 3; hay "Hecho."; grande hecho ) || mal=1
( n=60; dia 2026-12-02; toca "Diario"; hay "Sesiones"; grande diario; toca "Tu cuerpo"; sleep 2; grande diario-cuerpo; toca "Ejercicios"; sleep 2; grande diario-ejercicios; sube; grande diario-ejercicios-abajo ) || mal=1
( n=65; dia 2026-12-01; grande hoy-jiu-jitsu; busca "Anotar jiu jitsu"; toca "Anotar jiu jitsu"; hay "Qué fue"; grande jiu-jitsu; sube; grande jiu-jitsu-abajo ) || mal=1
( n=70; dia 2026-12-02; toca "Tú"; busca "Comida de hoy"; toca "Comida de hoy"; hay "Porciones"; grande comida ) || mal=1
( n=75; dia 2026-12-02; toca "Tú"; busca "Tus rutinas"; toca "Tus rutinas"; grande rutinas ) || mal=1
( n=90; dia 2026-12-02; toca "Diario"; busca "Tus rolas"; toca "Tus rolas"; contiene "Lo que más te sale"; grande tus-rolas; sube; grande tus-rolas-abajo ) || mal=1
( n=93; dia 2026-12-01; busca "Anotar jiu jitsu"; toca "Anotar jiu jitsu"; busca "Anotar tus rolas"; toca "Anotar tus rolas"; busca "Mataleón"; grande anotar-rolas ) || mal=1
( n=95; dia 2026-12-02; toca "Diario"; toca "Ejercicios"; toca "Guía"; hay "Calentar"; grande guia; toca "Calentar"; sleep 2; grande guia-calentar ) || mal=1
( n=103; dia 2026-12-02; toca "Diario"; toca "Tu cuerpo"; sube; sube; grande diario-cuerpo-abajo ) || mal=1
( n=98; dia 2026-12-02; toca "Diario"; toca "Ejercicios"; toca "Guía"; toca "Estirar"; toca "Pierna"; busca "Paso a paso · 8 min"; toca "Paso a paso · 8 min"; pausa 886 1523; hay "Siguiente"; grande paso ) || mal=1
( n=101; dia 2026-12-02; busca "Cambiar el día"; toca "Cambiar el día"; hay "30 min"; grande cambiar-el-dia; sube; grande cambiar-el-dia-abajo ) || mal=1
( n=104; dia 2026-12-02; toca "Mapa"; hay "Del suelo al final"; grande mapa; busca "Técnica de la semana"; toca "Técnica de la semana"; sleep 2; grande tecnica; sube; grande tecnica-abajo; atras; sube; grande mapa-abajo ) || mal=1
# El guiado va al final: deja un entreno en curso, y con eso Hoy es otra.
( n=80; dia 2026-12-04; toca "Tú"; grande tu; sube; grande tu-medio; busca "Con la hoja"; toca "Con la hoja"; grande tu-menu; toca "Guiado"; toca "Hoy"
  busca "Empezar entreno"; toca "Empezar entreno"; hay "Serie hecha"; grande serie; toca "Serie hecha"; grande descanso ) || mal=1
adb shell wm size reset; adb shell wm density reset; adb shell settings put system font_scale 1.0

adb logcat -d > "$OUT/logcat.txt"
node "$(dirname "$0")/logcat.mjs" "$OUT/logcat.txt"
[ $mal = 0 ] || { echo "::error::Algo no salió con letra grande: ver arriba y las fotos «falta»."; exit 1; }
echo "Recorrido completo: $(ls "$OUT"/*.png | wc -l) fotos."
