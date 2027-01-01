import { toBase64 } from '../base64';
import { ProviderError, type SpeechToText } from '../types';

export function cloudflareWhisper(opts: { accountId: string; apiToken: string }): SpeechToText {
  const model = '@cf/openai/whisper-large-v3-turbo';
  return {
    name: 'cloudflare:whisper-large-v3-turbo',
    async transcribe(audio, _mime, { language, prompt }) {
      const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${opts.accountId}/ai/run/${model}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${opts.apiToken}` },
        body: JSON.stringify({
          audio: toBase64(audio),
          language,
          vad_filter: true,
          // Sin pista se omite el campo: mandarlo vacío no es lo mismo que no mandarlo.
          ...(prompt ? { initial_prompt: prompt } : {}),
        }),
      });
      const body = (await res.json()) as { success?: boolean; errors?: { message: string }[]; result?: { text?: string; transcription_info?: { duration?: unknown } } };
      if (!res.ok || !body.success) {
        throw new ProviderError(body.errors?.map((e) => e.message).join('; ') || `HTTP ${res.status}`, res.status);
      }
      const seconds = body.result?.transcription_info?.duration;
      return { text: (body.result?.text ?? '').trim(), ...(typeof seconds === 'number' ? { seconds } : {}) };
    },
  };
}
