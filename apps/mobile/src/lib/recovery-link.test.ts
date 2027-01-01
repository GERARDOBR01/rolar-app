import { describe, expect, it } from 'vitest';

import { readRecoveryLink } from './recovery-link';

describe('el enlace de «Olvidé mi contraseña»', () => {
  it('trae un código, y nada más', () => {
    expect(readRecoveryLink('rolar://nueva-clave?code=0f3c1a52-1b7e-4a53-9d3e-6b1f7f8f9a00')).toEqual({ code: '0f3c1a52-1b7e-4a53-9d3e-6b1f7f8f9a00', fromMail: true, expired: false });
    expect(readRecoveryLink('exp://192.168.0.2:8081/--/nueva-clave?code=abcdefgh').code).toBe('abcdefgh');
  });
  it('dice de cuál correo es, para que un código inventado no eche a perder el bueno', () => {
    expect(readRecoveryLink('rolar://nueva-clave?code=abcdefgh&sb_flow_id=f1').flowId).toBe('f1');
  });
  it('una sesión metida en el enlace no se abre: así te meterían en la cuenta de otro', () => {
    const l = readRecoveryLink('rolar://nueva-clave#access_token=eyJ.a.b&refresh_token=x&type=recovery');
    expect(l).toEqual({ code: null, fromMail: true, expired: true });
    expect(JSON.stringify(l)).not.toContain('eyJ');
  });
  it('vencido, desde Tú, o de otra pantalla', () => {
    expect(readRecoveryLink('rolar://nueva-clave?error=access_denied&error_code=otp_expired&code=abcdefgh')).toEqual({ code: null, fromMail: true, expired: true });
    expect(readRecoveryLink('rolar://nueva-clave#error=access_denied').expired).toBe(true);
    for (const url of [null, '', 'rolar://nueva-clave', 'rolar://hoy?code=abcdefgh', 'rolar://otra?x=nueva-clave&code=abcdefgh'])
      expect(readRecoveryLink(url)).toEqual({ code: null, fromMail: false, expired: false });
    expect(readRecoveryLink('rolar://nueva-clave?code=<script>').code).toBeNull();
  });
});
