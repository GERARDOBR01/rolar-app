// Entra con tu cuenta y llama a la misma función que la app (delete-account): solo puede borrar la cuenta con la que
// entraste. Sin bibliotecas a propósito: aquí se escribe una contraseña, y todo lo que corre en esta página está en este
// archivo. La llave es la publicable de Rolar: va dentro de cada app y no da acceso a nada que no sea tuyo.
(() => {
  const API = 'https://ckzbjztpmnjmesvkdhry.supabase.co';
  const KEY = 'sb_publishable_OkfnAsAqndt0BJ28XG_QOg_0EYwRvVX';
  const el = (id) => document.getElementById(id);
  const form = el('borrar');
  const boton = el('boton');
  const estado = el('estado');
  const decir = (texto, error = false) => { estado.textContent = texto; estado.className = error ? 'error' : ''; };
  // Metida dentro de otra página podrían engañarte para que toques el botón sin verlo.
  if (window.top !== window.self) {
    form.replaceChildren('Abre esta página sola, fuera de cualquier otra, para borrar tu cuenta.');
    return;
  }
  boton.disabled = false;
  const mandar = (ruta, cuerpo, token) =>
    fetch(API + ruta, {
      method: 'POST',
      headers: { apikey: KEY, 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(cuerpo),
    });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    boton.disabled = true;
    const otraVez = (texto) => { boton.disabled = false; decir(texto, true); };
    try {
      decir('Entrando…');
      const entrar = await mandar('/auth/v1/token?grant_type=password', { email: el('correo').value.trim(), password: el('clave').value });
      if (entrar.status === 429) return otraVez('Muchos intentos seguidos. Espera un minuto y vuelve a intentar.');
      if (entrar.status >= 500) return otraVez('No se pudo entrar. Inténtalo otra vez en un momento.');
      const token = entrar.ok ? (await entrar.json()).access_token : null;
      if (!token) return otraVez('El correo o la contraseña no coinciden.');
      decir('Borrando todo lo tuyo…');
      const borrar = await mandar('/functions/v1/delete-account', { confirm: 'borrar' }, token);
      if (!borrar.ok) {
        await mandar('/auth/v1/logout?scope=local', {}, token).catch(() => {});
        return otraVez('No se pudo borrar. Inténtalo otra vez en un momento.');
      }
      form.reset();
      form.querySelectorAll('input, button').forEach((x) => (x.disabled = true));
      decir('Listo: tu cuenta y todos tus datos se borraron.');
    } catch {
      otraVez('No hay conexión. Revisa tu internet y vuelve a intentar.');
    }
  });
})();
