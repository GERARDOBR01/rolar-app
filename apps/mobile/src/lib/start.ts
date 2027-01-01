// Empezar una rutina guardada desde Tus rutinas. Si hay un entreno empezado y sin guardar, antes se abría ese en
// silencio y la rutina que tocaste no aparecía: ahora se pregunta cuál quieres.
import { router } from 'expo-router';
import { Alert, Platform } from 'react-native';

import { clearDraft, startedDraft } from './draft';

export function startRoutine(userId: string, id: string, how: 'push' | 'replace' = 'push') {
  const go = () => router[how]({ pathname: '/entreno', params: { rutina: id, suave: '0' } });
  // Una hoja que solo miraste no estorba: entreno.tsx arma la nueva en su lugar.
  if (!startedDraft(userId)) return go();
  const fresh = () => {
    clearDraft(userId);
    go();
  };
  const title = 'Tienes un entreno sin guardar';
  const message = 'Si empiezas esta rutina, lo que marcaste en el otro se pierde.';
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) fresh();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Seguir el otro', style: 'cancel', onPress: () => router[how]('/entreno') },
    { text: 'Empezar esta', style: 'destructive', onPress: fresh },
  ]);
}
