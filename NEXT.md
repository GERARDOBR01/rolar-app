# Qué sigue

**Meta:** que Rolar acierte todos los días y que la usen personas de verdad. Hasta que eso pase no se agregan funciones.

Lo de antes está en [`docs/historial.md`](docs/historial.md); las razones, en [`docs/decisions/`](docs/decisions/).

**Rumbo (25 de diciembre):** ser lo que un atleta necesita para organizar y entender su entreno: qué toca, por qué, cómo
cuidarse y cómo le ayuda al tapete. Se afina lo que ya hay antes de sumar pantallas. Los huecos, por pilar:

| Pilar | Lo que falta |
|---|---|
| Rutinas y decisiones | Hoy enseña los próximos días y reparte mejor el gym si ruedas seguido (decisión 0056); los pesos faltan de verse con uso real. Con uno o dos días de gym, o si ruedas dos veces o más, va cuerpo completo (0063, 0071, 0072), y a quien rueda mucho le toca una semana ligera cada seis (0072), sin peso también se progresa (0064), sugiere qué días ir (0060) y entiende gym y clase el mismo día (0059). Revisa tu plan y arma lo que le falta (0065), y cambia un ejercicio cuando ya no da más (0066). Con poco tiempo, tu rutina ya va en corto (decisión 0049). Falta usarla en el gym y ver si el cálculo de tiempo atina |
| Entenderte | Tus rutinas viejas ya se pueden pegar desde Notion o una tabla (decisión 0053). El dueño no tiene historial que importar. El Diario dice qué tan parejo vas (0057) y qué hubo antes de un dolor (0062) |
| Cuidarte | Hoy ya ofrece los ejercicios para volver de un dolor (decisión 0048) y afloja cuando te enfermas (0061). Falta que los revise un fisioterapeuta |
| Calentar y estirar | Ya respetan lo que duele (0047) y parten de lo que traes cargado (0052). Falta que lo revise un fisioterapeuta |
| Jiu jitsu | El mapa trae 6 técnicas, con su nivel, y nada de defensa. Hay un borrador para que lo revise un profe: [`defensa-borrador.md`](docs/research/defensa-borrador.md) |

## En orden

1. **La nube, viva.** El proyecto gratis de Supabase se pausó en diciembre por falta de uso. El flujo «Vigilancia» la revisa
   dos veces al día. Antes de abrirla a más gente, decidir si se paga el plan que no se pausa.
2. **El motor.** Lo de la auditoría del 23 de diciembre y lo de la oficina técnica (decisiones 0071 a 0078) ya están en main. Falta verlo con uso real: [la prueba con gente](docs/oficinas/prueba-con-gente.md) está lista para hacerse.
3. **Publicar** (pedido del 1 de enero de 2027: Google Play y otros lados, solo México por ahora). Lo que falta está abajo, en «Tu parte»;
   los textos y la ficha, en [`lanzamiento.md`](docs/lanzamiento.md).
4. **Dos semanas de uso propio**, anotando en qué se equivocó Hoy. Luego, 3 a 5 compañeros del tapete.
5. **Prueba cerrada en Google Play** (12 personas durante 14 días, si la cuenta es personal y nueva).

## Tu parte

- [ ] Decidir la idea de los golpes en la cabeza ([`ideas.md`](docs/oficinas/ideas.md)): es un dato de salud nuevo y sus textos los tiene que leer alguien de salud.
- [ ] Que un entrenador lea las dos ideas en espera para avanzados: un día fuerte para quien rueda diario y dar prioridad a un músculo.
- [ ] Usar el APK 143 (rama `claude/awesome-bell-jzlylo`, decisiones 0086 a 0093). **Lo que solo se ve en un teléfono:** grabar
      desde el micrófono de la hoja y que se cierre, y que llegue el aviso de gym.
- [ ] Decir que sí al merge de esa rama a main, después de publicar la política.
- [ ] Llamar a la Línea de la Vida (800 911 2000) y confirmar que es gratis y a toda hora: la app lo dice (decisión 0085).
- [ ] **Lo primero (quedó para el 1 de enero):** decir qué nombre y domicilio van como responsable en la política. También, qué hacer con cuentas sin uso y audios descartados.
- [ ] En la política, «Solo en tu teléfono», agregar: «si un día te decimos que busques ayuda médica, qué señal fue y qué día». Ya se guarda así
      (decisión 0085) y la política no lo dice. Pide subir `POLICY_VERSION`.
- [ ] **Antes de mergear:** publicar la política. Ya está lista, sin el responsable, en la rama `claude/awesome-bell-jzlylo` de `GERARDOBR01/rolar`;
      falta juntarla con su main. Ese merge no cambia la base: solo vuelve a publicar el entrenador (`coach`). Si algo sale mal, el flujo «Volver atrás».
- [ ] Pegar las dos plantillas de correo (`supabase/templates`) en Supabase > Authentication > Email Templates.
- [ ] Abrir la cuenta para donaciones y poner su enlace en `DONAR` (`tools/marca/sitio.mjs`) y en `.github/FUNDING.yml`.
- [ ] GitHub > Settings > Advanced Security: revisar que estén prendidos secret scanning y push protection (Dependabot ya avisa).
- [ ] Al mergear, correr «Nube» a mano con «voz» marcada, cuando `gym-5` esté medido: mientras, el tope de la voz sigue siendo el de antes (decisión 0069).
- [ ] Guardar en una USB la llave privada del respaldo (`Documents\Rolar-respaldos`): sin ella no se abre ninguno. La pública ya está
      en main y el respaldo semanal corre (decisión 0070).
- [ ] GitHub > Settings > Emails: «Keep my email addresses private» y «Block command line pushes that expose my email».
- [ ] Segundo factor en GitHub, Supabase, Expo y el correo del proyecto: quien entre ahí ve los datos de todos.
- [ ] **Antes de pasarle la app a alguien:** que no sea el APK del borrador. Va firmado con la llave de pruebas de Expo, que tiene cualquiera: alguien
      podría mandar una «versión nueva» falsa que se instala encima y abre la sesión. Repártela por la prueba cerrada de Google Play (`play.yml`), con tu
      llave. Cambiar de llave obliga a desinstalar una vez: abre la app con señal antes, y se pierde lo que solo vive en el teléfono.
- [ ] `bash subir-secretos.sh` en `Documents\Palestra-Play`: los cuatro `ROLAR_UPLOAD_*` que pide `play.yml`.
- [ ] Supabase > SQL Editor, si no lo has hecho: `insert into public.app_admins (user_id) values ('<tu id>');` para publicar
      programas del libro.
- [ ] Supabase > Authentication > URL Configuration: Site URL `https://gerardobr01.github.io/rolar/legal/confirmada.html` y,
      en Redirect URLs, `rolar://**` y `https://gerardobr01.github.io/rolar/**`.
- [ ] La cuenta de Google Play Console (US$25, una vez; todavía no la tienes), cuando esté decidido de qué tipo. Ahí se declara Health Connect
      y se llena Data safety (con «Registros de fallos»).
- [ ] **Que alguien de fuera pueda crear su cuenta:** probar con un correo que no sea del proyecto de Supabase que llegue la confirmación.
      Sin SMTP propio, Supabase solo manda a su equipo (decisión 0019).
- [ ] **Pasar de tu APK a la versión de Play** (van con llaves distintas): abrirla con señal para que suba lo pendiente, desinstalar e
      instalar desde la **prueba interna**, que no pide 12 personas. Se pierde lo que solo vive en el teléfono: foto y nombre, tu Atleta,
      recuerdos, «No me tocaba», notas de ejercicios y permisos.
- [ ] **Otras tiendas:** subir el «APK universal firmado» que da Play Console, no el de pruebas. Así todos quedan con la misma firma.

## Por decidir

- **El respaldo semanal** guarda, cifrados, datos de todas las cuentas en GitHub (decisión 0045). La política ya lo dice en
  `web/legal`; al mergear hay que copiarla a `GERARDOBR01/rolar`. Falta decidir si se vuelve a pedir el permiso (`CONSENT_VERSION`).
- **Leyes:** la política, los términos y el permiso 3 están escritos y cotejados con la ley ([oficina](docs/oficinas/leyes.md)). Falta el nombre y el domicilio
  del responsable, y lo que toca a un abogado: [`docs/research/leyes.md`](docs/research/leyes.md).
- **El logo:** el puño con mancuerna, a prueba una semana ([decisión 0081](docs/decisions/0081-el-logo.md)). Cambiarlo es una línea y un APK nuevo.
- **La voz:** el parser `gym-5` está sin medir en el Lab. No se despliega `parse-recording` sin medirlo.
- Que un entrenador revise las variantes y los números de progresar sin peso (0064) y los límites con que se revisa tu plan (0065) y las seis semanas de la 0066.
- Que un fisioterapeuta lea «Volver de un dolor» y las articulaciones de los ejercicios nuevos (decisión 0041).

## Después de que la usen

- El tema de la temporada, de la rama `jiu-jitsu`.
- El widget «Hoy toca», una pose por ejercicio y los sellos en pixel art.
- MMA e Hyrox, con su propio catálogo.
