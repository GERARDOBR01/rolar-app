// Corre los audios reales de evals/audio/gym por cada oído y luego por el cerebro, como producción: reintento,
// respaldo y anclaje al texto. Si hay clave de Gemini, prueba además el camino directo audio→JSON.
// Uso: npm run eval:audio -- [--only gym-001,libre-002] [--save-heard]
//   --save-heard  guarda lo que oyó Whisper en evals/audio/gym/heard.json, para medir cerebros sin volver a gastar oído.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { CATALOG_VERSION, GymLog } from '@rolar/catalog';
import {
  cloudflareParser,
  cloudflareWhisper,
  geminiAudioParser,
  geminiParser,
  geminiTranscriber,
  groundLog,
  gymVocabulary,
  parseWithFallback,
  PARSER_VERSION,
  ProviderError,
  speechPrompt,
  validateGymLog,
  type GymAudioParser,
  type GymParser,
  type SpeechToText,
} from '@rolar/parser';

import { GYM_CASES } from './cases';
import { termStats } from './lab';
import { outcome, summarizeOutcomes, type Outcome } from './score';
import { wer } from './wer';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const envFile = join(root, '.env.local');
if (existsSync(envFile)) process.loadEnvFile(envFile);
const env = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`Falta ${k} en evals/.env.local`);
  return v;
};

const MIME: Record<string, string> = {
  '.m4a': 'audio/mp4', '.webm': 'audio/webm', '.mp3': 'audio/mp3', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.flac': 'audio/flac', '.aac': 'audio/aac',
};

// Oídos y cerebros a comparar. Gemini solo si hay clave; su modelo es configurable porque su plan gratis cambia seguido.
const GEMINI_MODEL = process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite';
const gemini = Boolean(process.env.GEMINI_API_KEY);
const cf = { accountId: env('CLOUDFLARE_ACCOUNT_ID'), apiToken: env('CLOUDFLARE_API_TOKEN') };
const ears: SpeechToText[] = [
  cloudflareWhisper(cf),
  ...(gemini ? [geminiTranscriber({ apiKey: env('GEMINI_API_KEY'), model: GEMINI_MODEL })] : []),
];
// La cadena de producción: el primero con un reintento, los demás de respaldo.
const BRAIN_MODEL = process.env.BRAIN_MODEL ?? '@cf/openai/gpt-oss-120b';
const brains: GymParser[] = [
  cloudflareParser({ ...cf, model: BRAIN_MODEL }),
  ...(gemini ? [geminiParser({ apiKey: env('GEMINI_API_KEY'), model: GEMINI_MODEL })] : []),
];
const direct: GymAudioParser[] = gemini ? [geminiAudioParser({ apiKey: env('GEMINI_API_KEY'), model: GEMINI_MODEL })] : [];

interface Clip {
  id: string;
  file: string;
  mime: string;
  /** Lo que de verdad se dijo, para medir la transcripción. */
  said: string;
  /** El registro esperado: el del caso, o el `.json` que acompaña a un audio libre. Sin él, solo se mide transcripción. */
  expected?: GymLog;
}

function loadClips(dir: string): Clip[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => MIME[extname(f).toLowerCase()])
    .flatMap((f): Clip[] => {
      const id = basename(f, extname(f));
      const c = GYM_CASES.find((x) => x.id === id);
      const txt = join(dir, `${id}.txt`);
      const said = c?.transcript ?? (existsSync(txt) ? readFileSync(txt, 'utf8').trim() : '');
      if (!said) {
        console.warn(`Saltando ${f}: no es un caso conocido y no tiene ${id}.txt con lo que se dijo.`);
        return [];
      }
      const json = join(dir, `${id}.json`);
      const expected = c?.expected ?? (existsSync(json) ? GymLog.parse(JSON.parse(readFileSync(json, 'utf8'))) : undefined);
      return [{ id, file: join(dir, f), mime: MIME[extname(f).toLowerCase()]!, said, expected }];
    });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (e) {
      if (!(e instanceof ProviderError) || !(e.status === 429 || e.status >= 500) || attempt === 3) throw e;
      await sleep((e.retryAfterS ?? 20 * attempt) * 1000);
    }
  }
}
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

const args = process.argv.slice(2);
const onlyIdx = args.indexOf('--only');
const only = onlyIdx >= 0 ? new Set(args[onlyIdx + 1]?.split(',')) : null;
const audioDir = args.find((a) => a.startsWith('--dir='))?.slice(6) ?? join(root, 'audio', 'gym');
const clips = loadClips(audioDir).filter((c) => !only || only.has(c.id));

if (clips.length === 0) {
  console.log(`No hay audios en ${audioDir}. Mira evals/audio/README.md para saber cómo grabarlos y nombrarlos.`);
  process.exit(0);
}

const prompt = speechPrompt();
const vocabulary = gymVocabulary();
const pipelines = new Map<string, { outcomes: { outcome: Outcome }[]; ms: number[] }>();
const earStats = new Map<string, { wers: number[]; refs: { reference: string; hypothesis: string }[] }>();
const record = (name: string, o: Outcome, ms: number) => {
  const p = pipelines.get(name) ?? { outcomes: [], ms: [] };
  p.outcomes.push({ outcome: o });
  p.ms.push(ms);
  pipelines.set(name, p);
};
const detail: unknown[] = [];
const heard: Record<string, string> = {};

for (const clip of clips) {
  const audio = new Uint8Array(readFileSync(clip.file));
  process.stdout.write(`${clip.id} `);
  const clipDetail: Record<string, unknown> = { id: clip.id, said: clip.said };

  for (const ear of ears) {
    const t0 = Date.now();
    let transcript: string;
    try {
      const heard = await withRetry(() => ear.transcribe(audio, clip.mime, { language: 'es', prompt }));
      transcript = typeof heard === 'string' ? heard : heard.text;
    } catch (e) {
      clipDetail[ear.name] = { error: errText(e) };
      continue;
    }
    const sttMs = Date.now() - t0;
    if (ear === ears[0]) heard[clip.id] = transcript;
    const w = wer(clip.said, transcript);
    const st = earStats.get(ear.name) ?? { wers: [], refs: [] };
    st.wers.push(w);
    st.refs.push({ reference: clip.said, hypothesis: transcript });
    earStats.set(ear.name, st);
    const earDetail: Record<string, unknown> = { transcript, wer: w, ms: sttMs };
    clipDetail[ear.name] = earDetail;

    if (!clip.expected) continue;
    const t1 = Date.now();
    const r = await parseWithFallback(brains, transcript, { timeoutMs: 30_000 });
    const g = r.ok ? groundLog(r.log, transcript) : null;
    const o = outcome(clip.expected, g?.log ?? null);
    record(`${ear.name} → ${brains.map((b) => b.name).join(' > ')}`, o, sttMs + Date.now() - t1);
    earDetail.brain = r.ok
      ? { brain: r.brain, fallback: r.fallbackReason, log: g!.log, notes: g!.notes, outcome: o }
      : { error: r.reason, outcome: o };
  }

  if (clip.expected) {
    for (const d of direct) {
      const t0 = Date.now();
      let log: GymLog | null = null;
      let error: string | undefined;
      try {
        const v = validateGymLog(await withRetry(() => d.parseAudio(audio, clip.mime)));
        if (v.ok) log = groundLog(v.log, clip.said).log;
        else error = v.errors.join('; ');
      } catch (e) {
        error = errText(e);
      }
      const o = outcome(clip.expected, log);
      record(`${d.name} (directo)`, o, Date.now() - t0);
      clipDetail[d.name] = { log, error, outcome: o };
    }
  }
  detail.push(clipDetail);
}
console.log('\n');

const pct = (x: number) => `${Math.round(x * 100)}%`;
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(xs.length, 1);

console.log('OÍDOS');
console.log('| Oído | Palabras bien | Términos de gym bien | Audios |');
console.log('|---|---|---|---|');
for (const [name, st] of earStats) {
  const t = termStats(st.refs, vocabulary);
  console.log(`| ${name} | ${pct(1 - avg(st.wers))} | ${t.found}/${t.expected} | ${st.wers.length} |`);
}

console.log('\nCAMINOS COMPLETOS (útil = perfecto o lo pregunta; la meta es 85% y cero silenciosos)');
console.log('| Camino | Útil | Perfectos | Lo pregunta | Silenciosos | Rotos | Tiempo medio |');
console.log('|---|---|---|---|---|---|---|');
const summaries: Record<string, unknown> = {};
for (const [name, p] of pipelines) {
  const s = summarizeOutcomes(p.outcomes);
  summaries[name] = { ...s, avgMs: avg(p.ms) };
  console.log(`| ${name} | ${pct(s.useful)} | ${s.perfect}/${s.total} | ${s.asks} | ${s.silent} | ${s.broken} | ${(avg(p.ms) / 1000).toFixed(1)} s |`);
}

if (args.includes('--save-heard')) {
  const file = join(audioDir, 'heard.json');
  writeFileSync(file, `${JSON.stringify({ ear: ears[0]!.name, prompt: 'speechPrompt', date: new Date().toISOString().slice(0, 10), texts: heard }, null, 2)}\n`);
  console.log(`\nLo que oyó ${ears[0]!.name} quedó en ${file}`);
}

const outDir = join(root, 'results');
mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
writeFileSync(
  join(outDir, `audio-${stamp}.json`),
  JSON.stringify({ parserVersion: PARSER_VERSION, catalogVersion: CATALOG_VERSION, geminiModel: gemini ? GEMINI_MODEL : null, summaries, detail }, null, 2),
);
console.log(`\nDetalle guardado en evals/results/audio-${stamp}.json`);
