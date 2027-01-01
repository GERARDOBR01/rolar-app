// Escuchar el audio original de una sesión. El enlace firmado se pide al tocar, no al abrir la pantalla:
// así no se gasta red si nadie lo escucha.
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { errorMessage, supabase } from '@/lib/supabase';
import { makeStyles, space, type } from '@/theme';

import { Button } from './ui';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function AudioReplay({ storagePath }: { storagePath: string }) {
  const styles = useStyles();
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const player = useAudioPlayer(url ? { uri: url } : null);
  const status = useAudioPlayerStatus(player);

  // En cuanto hay enlace, suena: fue lo que se pidió al tocar.
  useEffect(() => {
    if (url && status.isLoaded && !status.playing && status.currentTime === 0) player.play();
  }, [url, status.isLoaded]); // eslint-disable-line react-hooks/exhaustive-deps

  async function toggle() {
    setError(null);
    if (!url) {
      setLoading(true);
      const { data, error: e } = await supabase.storage.from('recordings').createSignedUrl(storagePath, 3600);
      setLoading(false);
      if (e || !data?.signedUrl) return setError(e ? await errorMessage(e) : 'No se pudo abrir el audio.');
      return setUrl(data.signedUrl);
    }
    if (status.playing) return player.pause();
    if (status.didJustFinish || (status.duration > 0 && status.currentTime >= status.duration)) await player.seekTo(0);
    player.play();
  }

  const label = status.playing ? 'Pausa' : url && status.currentTime > 0 ? 'Seguir' : 'Escuchar el audio';
  return (
    <View style={styles.box}>
      <Button variant="secondary" label={label} onPress={toggle} busy={loading} style={styles.button} />
      {url && status.duration > 0 && (
        <Text style={styles.time}>
          {clock(status.currentTime)} / {clock(status.duration)}
        </Text>
      )}
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const useStyles = makeStyles(({ color }) => ({
  box: { flexDirection: 'row', alignItems: 'center', gap: space.md, flexWrap: 'wrap', marginTop: space.xs },
  button: { minHeight: 44, paddingHorizontal: space.md },
  time: { ...type.small, color: color.muted, fontVariant: ['tabular-nums'] },
  error: { ...type.small, color: color.danger },
}));
