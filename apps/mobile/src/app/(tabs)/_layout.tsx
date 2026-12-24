// Cuatro pestañas: Hoy, Mapa, Diario y Tú (decisión 0015; el mapa BJJ-gym se sumó después). La barra flota (components/TabBar.tsx) y lleva «+» para anotar.
import type { Draft } from '@rolar/core';
import { useFocusEffect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useCallback, useEffect, useState } from 'react';

import { LiveContext, TabBar } from '@/components/TabBar';
import { readDraft } from '@/lib/draft';
import { nearToday } from '@/lib/near';
import { useOutbox } from '@/lib/outbox';
import { ensureOwn, syncOwn } from '@/lib/own-exercises';
import { useSession } from '@/lib/session';
import { useTheme } from '@/theme';

export default function TabsLayout() {
  const { color } = useTheme();
  const userId = useSession().session?.user.id;
  const { entries } = useOutbox();
  // Tus ejercicios propios, antes de pintar nada que los nombre; luego se traen de la nube.
  if (userId) ensureOwn(userId);
  useEffect(() => {
    if (userId) syncOwn(userId);
  }, [userId]);

  // Al volver de un entreno (o de donde sea) se ve si quedó uno empezado y de qué color va el día.
  const [live, setLive] = useState<{ draft: Draft | null; near: number }>({ draft: null, near: 0.5 });
  useFocusEffect(
    useCallback(() => {
      if (userId) setLive({ draft: readDraft(userId), near: nearToday(userId, entries) });
    }, [userId, entries]),
  );

  return (
    <LiveContext value={live.draft !== null}>
      <Tabs screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: color.bg } }} tabBar={(props) => <TabBar {...props} draft={live.draft} near={live.near} />}>
        <Tabs.Screen name="index" options={{ title: 'Hoy' }} />
        <Tabs.Screen name="mapa" options={{ title: 'Mapa' }} />
        <Tabs.Screen name="diario" options={{ title: 'Diario' }} />
        <Tabs.Screen name="tu" options={{ title: 'Tú' }} />
      </Tabs>
    </LiveContext>
  );
}
