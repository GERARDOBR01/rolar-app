// El enlace del correo de Supabase llega aquí con un código (`?code=`) o un error. El código no se usa ni sirve sin el
// teléfono que lo pidió: se entra en la app. Se borra de la barra para que no quede en el historial.
// Las versiones de antes llegan con la sesión después de «#»: tampoco se usa.
(() => {
  const consulta = new URLSearchParams(location.search);
  const ancla = new URLSearchParams(location.hash.slice(1));
  const dato = (n) => consulta.get(n) ?? ancla.get(n);
  const decir = (titulo, texto) => {
    document.getElementById('titulo').textContent = titulo;
    document.getElementById('texto').textContent = texto;
  };
  const codigo = consulta.get('code');
  const alta = consulta.has('alta');
  history.replaceState(null, '', location.pathname);
  if (dato('error')) {
    decir(
      'El enlace ya no sirve',
      dato('error_code') === 'otp_expired'
        ? 'Venció o ya se usó. Si ya confirmaste, entra en la app. Si no, en la app toca «Entrar» y luego «Mandar el correo otra vez».'
        : 'En la app toca «Entrar» y luego «Mandar el correo otra vez».',
    );
    return;
  }
  // Si Supabase aún no permite rolar://** como vuelta, el correo de «Olvidé mi contraseña» cae aquí: se pasa a la app. Las
  // cuentas nuevas traen `alta`. Solo pasa el código, nunca una sesión.
  if (codigo && !alta && /^[\w-]{8,200}$/.test(codigo)) {
    decir('Abre Rolar', 'Si no se abrió sola, abre este enlace en el teléfono donde tienes Rolar.');
    location.replace(`rolar://nueva-clave?code=${codigo}`);
  } else if (ancla.get('type') === 'recovery') {
    decir('Pide otro enlace', 'Actualiza Rolar, toca «Olvidé mi contraseña» y abre el correo nuevo en ese teléfono.');
  }
})();
