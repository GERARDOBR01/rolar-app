// El enlace del correo de «Olvidé mi contraseña»: rolar://nueva-clave?code=…. Sin React Native, para probarlo con Vitest.
//
// Solo se acepta el código (PKCE): se cambia por la sesión junto con un secreto que se quedó en el teléfono que lo pidió.
// Antes el enlace traía la sesión entera (#access_token=…) y la app la abría sin preguntar. Cualquiera podía mandarte un
// enlace con SU sesión: quedabas dentro de su cuenta y tus dolores, tu peso y tu voz se guardaban donde esa persona los
// lee. Y si otra app interceptaba el enlace, se quedaba con tu cuenta. Con el código, ni lo uno ni lo otro.
export interface RecoveryLink {
  code: string | null;
  /** De cuál de los correos que pediste es: así un código inventado no echa a perder el bueno. */
  flowId?: string;
  /** Llegó de un correo (sirva o no), en vez de abrirse desde Tú. */
  fromMail: boolean;
  expired: boolean;
}

const CODE = /^[\w-]{8,200}$/;

export function readRecoveryLink(url: string | null | undefined): RecoveryLink {
  const [beforeHash = '', hash = ''] = (url ?? '').split('#', 2);
  if (!/^[a-z][\w+.-]*:\/\/(?:.*\/)?nueva-clave\/?(?:\?|$)/i.test(beforeHash)) return { code: null, fromMail: false, expired: false };
  const query = new URLSearchParams(beforeHash.split('?')[1] ?? '');
  const fragment = new URLSearchParams(hash);
  const code = query.get('code');
  const flow = query.get('sb_flow_id');
  const error = query.has('error') || fragment.has('error');
  // Un enlace de una versión anterior trae la sesión en el fragmento: no se usa, se pide otro.
  const old = fragment.has('access_token');
  return { code: !error && code && CODE.test(code) ? code : null, ...(flow ? { flowId: flow } : {}), fromMail: !!code || error || old, expired: error || old };
}
