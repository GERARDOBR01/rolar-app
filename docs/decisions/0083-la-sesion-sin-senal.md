# 0083: Sin señal, la app abre con la sesión guardada

27-dic-2026. Aceptada.

**Qué pasaba.** El pase de la cuenta dura una hora y renovarlo pide red. Sin señal, al abrir Rolar después de esa hora, supabase-js
esperaba unos 25 segundos y contestaba que no había sesión. La app mandaba a «Entrar», donde sin red tampoco se puede entrar. La sesión
seguía guardada en el teléfono. Lo halló el alfil con el cliente de verdad: la Supabase de mentira siempre daba un pase vigente.

**Qué se decide** (`lib/stored-session.ts`):

- Se abre de una vez con la sesión guardada. Solo se cierra si la nube dice que ya no vale; no poder preguntar no es un «no».
- Con el pase vencido, supabase-js manda las lecturas sin tu nombre y la nube contesta vacío. Con una sesión guardada, esa llamada
  cuenta como sin señal y se intenta después: nunca parece que se borró tu historial.
- Un 429, el proyecto en pausa o el portal de un wifi tampoco cierran la sesión: solo un rechazo con su código.
- Salir de la cuenta también funciona sin señal.

**Lo que se acepta.** Quien tenga el teléfono desbloqueado ve lo que ya estaba guardado en él, igual que antes durante la primera hora.
La nube no entrega nada nuevo con un pase vencido.

Al salir sin red, el teléfono olvida la llave pero la nube no se entera y no la revoca. Solo importa si alguien la copió antes.

**Cómo se prueba.** `stored-session.test.ts` con supabase-js de verdad, y el robot con `__VENCIDA`.
