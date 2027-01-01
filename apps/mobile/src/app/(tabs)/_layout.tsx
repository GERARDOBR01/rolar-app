// Cuatro pestañas: Hoy, Mapa, Diario y Tú (decisión 0015; el mapa BJJ-gym se sumó después). La barra flota (components/TabBar.tsx) y lleva «+» para anotar.
import type { Draft } from '@rolar/core';
import { Tabs } from 'expo-router/js-tabs';
import { useCallback, useEffect, useState } from 'react';

import { LiveContext, TabBar } from '@/components/TabBar';
import { useOnAwake } from '@/lib/awake';
import { liveDraft } from '@/lib/draft';
import { ensureOwn, syncOwn } from '@/lib/own-exercises';
import { useSession } from '@/lib/session';
import { useTheme } from '@/theme';

export default function TabsLayout() {
  const { color } = useTheme();
  const userId = useSession().session?.user.id;
  // Tus ejercicios propios, antes de pintar nada que los nombre; luego se traen de la nube.
  if (userId) ensureOwn(userId);
  useEffect(() => {
    if (userId) syncOwn(userId);
  }, [userId]);

  // Al volver de un entreno (o de donde sea) se ve si quedó uno empezado.
  const [draft, setDraft] = useState<Draft | null>(null);
  useOnAwake(
    useCallback(() => {
      if (userId) setDraft(liveDraft(userId));
    }, [userId]),
  );

  return (
    <LiveContext value={draft !== null}>
      <Tabs screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: color.bg } }} tabBar={(props) => <TabBar {...props} draft={draft} />}>
        <Tabs.Screen name="index" options={{ title: 'Hoy' }} />
        <Tabs.Screen name="mapa" options={{ title: 'Mapa' }} />
        <Tabs.Screen name="diario" options={{ title: 'Diario' }} />
        <Tabs.Screen name="tu" options={{ title: 'Tú' }} />
      </Tabs>
    </LiveContext>
  );
}
