// La cola de subida: los audios viven en el teléfono (Documentos/grabaciones) y su estado en SQLite hasta que la nube
// los tiene procesados. Se reintenta al abrir la app, al volver a ella, al grabar y cada poco mientras quede algo.
// Los pasos están en upload-steps.ts; aquí solo se guardan y se conectan con Supabase.
import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';

import { db } from './db';
import { useQueueRunner } from './queue-runner';
import { isPermanentPgCode, isPermanentStatus, PermanentError } from './retry';
import { supabase } from './supabase';
import { advance, isDue, retry as retryUpload, STEP_TIMEOUT_MS, type StepDeps, type Upload } from './upload-steps';

/** La carpeta de los audios. Se pide al usarla, no al cargar: así nada truena donde no hay archivos (la vista web). */
const audioDir = () => new Directory(Paths.document, 'grabaciones');

function save(u: Upload) {
  db.runSync(
    `insert or replace into uploads (id, user_id, file_uri, mime, duration_s, recorded_at, step, parse_id, attempts, last_error, next_try_at, failed_at, created_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [u.id, u.user_id, u.file_uri, u.mime, u.duration_s, u.recorded_at, u.step, u.parse_id, u.attempts, u.last_error, u.next_try_at, u.failed_at, u.created_at],
  );
}

const pendingFor = (userId: string) =>
  db.getAllSync<Upload>(`select * from uploads where user_id = ? and step != 'done' order by created_at`, [userId]);

const statusOf = (e: unknown) => {
  const s = (e as { status?: unknown; statusCode?: unknown }) ?? {};
  const n = Number(s.status ?? s.statusCode);
  return Number.isFinite(n) ? n : undefined;
};

const deps: StepDeps = {
  async readAudio(uri) {
    const file = new File(uri);
    if (!file.exists) throw new PermanentError('El audio ya no está en el teléfono.');
    return file.arrayBuffer();
  },
  async uploadAudio(path, data, mime) {
    const { error } = await supabase.storage.from('recordings').upload(path, data, { contentType: mime, upsert: false });
    if (!error) return 'ok';
    const status = statusOf(error);
    if (/exists|duplicate/i.test(error.message) || status === 409) return 'exists';
    // El tope de audios por cuenta (interno.cabe_audio): no se pierde, y Hoy ofrece reintentar.
    if (/row-level security/i.test(error.message)) throw new PermanentError('Hoy ya subiste muchos audios. Este sigue en tu teléfono: reinténtalo mañana.');
    if (isPermanentStatus(status)) throw new PermanentError(error.message);
    throw error;
  },
  async insertRecording(row) {
    const { error } = await supabase.from('recordings').insert(row);
    if (!error) return 'ok';
    if (error.code === '23505') return 'exists';
    if (isPermanentPgCode(error.code)) throw new PermanentError(error.message);
    throw error;
  },
  async parse(recordingId) {
    // La función corta un poco antes que la cola, para que el error diga qué pasó.
    const { data, error } = await supabase.functions.invoke<{ id: string }>('parse-recording', {
      body: { recording_id: recordingId },
      timeout: STEP_TIMEOUT_MS.parse - 5_000,
    });
    if (error) {
      const ctx = (error as { context?: unknown }).context;
      const res = ctx instanceof Response ? ctx : null;
      const body = res ? ((await res.json().catch(() => null)) as { error?: string } | null) : null;
      const message = body?.error ?? error.message;
      if (isPermanentStatus(res?.status)) throw new PermanentError(message);
      throw new Error(message);
    }
    if (!data?.id) throw new Error('La función no devolvió el procesamiento.');
    return data;
  },
};

interface UploadsState {
  /** Lo que falta subir o procesar del usuario actual, incluidos los que se dejaron de intentar (`failed_at`). */
  pending: Upload[];
  /** Sube cada vez que un audio termina: las pantallas lo usan para recargar lo de la nube. */
  finished: number;
  /** Guarda un audio recién grabado y lo pone en la cola. Mueve el archivo a Documentos: el caché se puede borrar. */
  enqueue(input: { uri: string; mime: string; durationS: number | null }): void;
  /** Reintenta ya lo que esté esperando. Lo que se dejó de intentar solo vuelve con `retry`. */
  retryNow(): void;
  /** Vuelve a intentar un audio que se había dejado. */
  retry(id: string): void;
  /** Borra un audio de la cola y del teléfono. */
  discard(id: string): void;
}

const UploadsContext = createContext<UploadsState>({
  pending: [],
  finished: 0,
  enqueue: () => {},
  retryNow: () => {},
  retry: () => {},
  discard: () => {},
});

export function UploadsProvider({ userId, children }: { userId: string | null; children: ReactNode }) {
  // El proveedor se monta de nuevo al cambiar de usuario (key en _layout), así que basta leer al inicio.
  const [pending, setPending] = useState<Upload[]>(() => (userId ? pendingFor(userId) : []));
  const [finished, setFinished] = useState(0);
  const running = useRef(false);
  /** Llegó algo mientras se subía: al terminar se da otra vuelta. */
  const again = useRef(false);

  const refresh = useCallback(() => setPending(userId ? pendingFor(userId) : []), [userId]);

  const run = useCallback(
    // `awake`: se acaba de abrir la app. `force`: lo pidió la persona, va todo.
    async (awake = false, force = false) => {
      if (!userId) return;
      if (running.current) {
        again.current = true;
        return;
      }
      running.current = true;
      const tried = new Set<string>();
      try {
        do {
          again.current = false;
          for (const item of pendingFor(userId)) {
            if (tried.has(item.id) || !isDue(item, force ? Number.MAX_SAFE_INTEGER : Date.now(), awake)) continue;
            tried.add(item.id);
            const next = await advance(item, deps);
            // Si se descartó mientras subía, no vuelve.
            if (!db.getFirstSync('select 1 from uploads where id = ?', [item.id])) continue;
            save(next);
            if (next.step === 'done') {
              // La nube ya tiene el audio: se libera el espacio del teléfono.
              try {
                new File(next.file_uri).delete();
              } catch {}
              setFinished((n) => n + 1);
            }
            refresh();
          }
        } while (again.current);
      } finally {
        running.current = false;
        refresh();
      }
    },
    [userId, refresh],
  );

  useQueueRunner(run);

  const enqueue = useCallback<UploadsState['enqueue']>(
    ({ uri, mime, durationS }) => {
      if (!userId) return;
      const id = randomUUID();
      const dir = audioDir();
      dir.create({ idempotent: true, intermediates: true });
      const dest = new File(dir, `${id}.m4a`);
      new File(uri).moveSync(dest);
      save({
        id,
        user_id: userId,
        file_uri: dest.uri,
        mime,
        duration_s: durationS,
        recorded_at: new Date().toISOString(),
        step: 'upload',
        parse_id: null,
        attempts: 0,
        last_error: null,
        next_try_at: 0,
        failed_at: null,
        created_at: Date.now(),
      });
      refresh();
      run();
    },
    [userId, refresh, run],
  );

  const retry = useCallback(
    (id: string) => {
      const item = pending.find((u) => u.id === id);
      if (!item) return;
      save(retryUpload(item));
      refresh();
      run();
    },
    [pending, refresh, run],
  );

  const discard = useCallback(
    (id: string) => {
      const item = pending.find((u) => u.id === id);
      if (!item) return;
      try {
        new File(item.file_uri).delete();
      } catch {}
      db.runSync('delete from uploads where id = ?', [id]);
      refresh();
    },
    [pending, refresh],
  );

  const value = useMemo(
    () => ({ pending, finished, enqueue, retryNow: () => run(true, true), retry, discard }),
    [pending, finished, enqueue, run, retry, discard],
  );
  return <UploadsContext.Provider value={value}>{children}</UploadsContext.Provider>;
}

export const useUploads = () => useContext(UploadsContext);
