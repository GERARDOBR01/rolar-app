// La hoja de lib/notices.ts y cómo se usa: `guard(seguir)` sigue de una vez si ya aceptaste; si no, enseña la hoja, y solo
// «Aceptar» sigue. «Ahora no» no guarda nada: la próxima vez vuelve a preguntar. Hay que pintar `sheet` en la pantalla.
import { useCallback, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { BottomSheet, Body, Button } from '@/components/ui';
import { makeStyles, space } from '@/theme';

import { readCache, writeCache } from './cache';
import { isAccepted, NOTICES, noticesKey, withAccepted, type Accepted, type NoticeId } from './notices';
import { useSession } from './session';

export interface NoticeGate {
  /** Ya aceptó. Se lee al momento, no al pintar. */
  accepted: () => boolean;
  guard: (go: () => void) => void;
  sheet: ReactNode;
}

export function useNotice(id: NoticeId): NoticeGate {
  const styles = useStyles();
  const userId = useSession().session?.user.id;
  /** Lo que espera a que aceptes. */
  const [waiting, setWaiting] = useState<{ go: () => void } | null>(null);
  const accepted = useCallback(() => !!userId && isAccepted(readCache<Accepted>(noticesKey(userId))?.value, id), [userId, id]);
  const guard = useCallback((go: () => void) => (accepted() ? go() : setWaiting({ go })), [accepted]);
  const { title, lines } = NOTICES[id];

  function accept() {
    if (!userId || !waiting) return;
    const key = noticesKey(userId);
    writeCache(key, withAccepted(readCache<Accepted>(key)?.value, id, new Date().toISOString()));
    setWaiting(null);
    waiting.go();
  }

  return {
    accepted,
    guard,
    sheet: (
      <BottomSheet visible={waiting !== null} title={title} onClose={() => setWaiting(null)}>
        {lines.map((l) => (
          <Body key={l} style={styles.line}>
            {l}
          </Body>
        ))}
        {/* Lado a lado: en un teléfono chico, las dos se ven sin deslizar. */}
        <View style={styles.row}>
          <Button variant="secondary" label="Ahora no" onPress={() => setWaiting(null)} style={styles.button} />
          <Button label="Aceptar" onPress={accept} style={styles.button} />
        </View>
      </BottomSheet>
    ),
  };
}

const useStyles = makeStyles(() => ({
  line: { paddingHorizontal: space.sm },
  row: { flexDirection: 'row', gap: space.sm, paddingTop: space.xs },
  button: { flex: 1, paddingHorizontal: space.sm },
}));
