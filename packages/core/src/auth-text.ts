// Los errores de entrar, crear cuenta y cambiar la contraseña, en español y en una línea.
// Supabase Auth los manda en inglés, con un código (`code`): la pantalla de entrar es lo primero que ve alguien nuevo,
// así que no puede decir «Invalid login credentials».

/** Lo que importa de un error de Supabase Auth (AuthError): su código, su nombre, su estado HTTP y su mensaje. */
export interface AuthProblem {
  code?: string;
  name?: string;
  status?: number;
  message?: string;
}

/**
 * El largo mínimo de una contraseña nueva (crear cuenta o cambiarla). Igual que en Supabase > Authentication > Email.
 * Para entrar basta la de siempre: quien la puso de 6 antes de subir el mínimo sigue entrando.
 */
export const MIN_PASSWORD = 8;
export const OLD_MIN_PASSWORD = 6;

const BY_CODE = {
  invalid_credentials: 'El correo o la contraseña no coinciden.',
  email_not_confirmed: 'Falta confirmar tu correo: abre el enlace que te mandamos.',
  user_already_exists: 'Ya hay una cuenta con ese correo. Entra con ella.',
  email_exists: 'Ya hay una cuenta con ese correo. Entra con ella.',
  weak_password: 'Esa contraseña es muy fácil de adivinar. Usa una más larga.',
  same_password: 'La contraseña nueva es igual a la de antes.',
  email_address_invalid: 'Ese correo no parece válido.',
  email_address_not_authorized: 'Por ahora no podemos mandar correos a esa dirección. Intenta más tarde.',
  over_email_send_rate_limit: 'Ya mandamos muchos correos. Espera un rato y vuelve a intentar.',
  over_request_rate_limit: 'Muchos intentos seguidos. Espera un minuto y vuelve a intentar.',
  signup_disabled: 'Por ahora no se pueden crear cuentas nuevas.',
  email_provider_disabled: 'Por ahora no se puede entrar con correo.',
  user_banned: 'Esta cuenta está bloqueada.',
  user_not_found: 'No hay una cuenta con ese correo.',
  otp_expired: 'El enlace ya venció. Pide otro.',
  session_not_found: 'Tu sesión venció. Entra otra vez.',
  session_expired: 'Tu sesión venció. Entra otra vez.',
  refresh_token_not_found: 'Tu sesión venció. Entra otra vez.',
  refresh_token_already_used: 'Tu sesión venció. Entra otra vez.',
  request_timeout: 'Tardó demasiado. Revisa tu internet y vuelve a intentar.',
} satisfies Record<string, string>;

/** El error de Supabase Auth en español, en una línea. Sin código conocido, lo deduce del mensaje. */
export function authErrorText(e: AuthProblem): string {
  const known = e.code ? (BY_CODE as Record<string, string | undefined>)[e.code] : undefined;
  if (known) return known;
  const message = e.message ?? '';
  // «For security purposes, you can only request this after 42 seconds.»
  const wait = /after (\d+) seconds?/i.exec(message);
  if (wait) return `Espera ${wait[1]} segundos y vuelve a intentar.`;
  if (e.name === 'AuthRetryableFetchError' || /network request failed|failed to fetch|fetch failed/i.test(message)) {
    return 'Sin conexión. Revisa tu internet y vuelve a intentar.';
  }
  if (/invalid login credentials/i.test(message)) return BY_CODE.invalid_credentials;
  if (/email not confirmed/i.test(message)) return BY_CODE.email_not_confirmed;
  if (/already registered/i.test(message)) return BY_CODE.user_already_exists;
  if (/password should be at least/i.test(message)) return 'La contraseña necesita 6 caracteres o más.';
  if (/rate limit/i.test(message)) return BY_CODE.over_request_rate_limit;
  if (e.status !== undefined && e.status >= 500) return 'El servidor no respondió bien. Vuelve a intentar en un momento.';
  return message || 'Algo falló. Vuelve a intentar.';
}

/** Si conviene ofrecer «Mandar el correo otra vez»: la cuenta existe pero falta confirmar el correo. */
export function needsConfirmation(e: AuthProblem): boolean {
  return e.code === 'email_not_confirmed' || /email not confirmed/i.test(e.message ?? '');
}
