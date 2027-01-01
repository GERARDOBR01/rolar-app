// Una señal de alarma (decisión 0085): qué hacer y a quién llamar, sin nada más que compita. Los textos salen de
// core/alarm.ts. Si puede ser del entreno, primero pregunta.
import { alarmQuestion, alarmText, type Alarm } from '@rolar/core';
import { Linking, Text, View } from 'react-native';

import { makeStyles, space, type } from '@/theme';

import { Button, Card, Muted } from './ui';

export function AlarmHelp({
  alarm,
  local,
  onYes,
  onNo,
  onDone,
}: {
  alarm: Alarm;
  /** La leyó el teléfono: el texto no se mandó a ningún lado. */
  local: boolean;
  onYes: () => void;
  /** No era eso: sigue el día. */
  onNo: () => void;
  onDone: () => void;
}) {
  const styles = useStyles();
  if (alarm.level === 'ask') {
    const q = alarmQuestion(alarm.kind);
    return (
      <Card style={styles.card}>
        <Text accessibilityRole="header" style={styles.title}>
          {q.title}
        </Text>
        <Text style={styles.line}>{q.line}</Text>
        <View style={styles.actions}>
          <Button label={q.yes} onPress={onYes} />
          <Button variant="secondary" label={q.no} onPress={onNo} />
        </View>
      </Card>
    );
  }
  const t = alarmText(alarm.kind);
  return (
    <Card style={styles.card}>
      <Text accessibilityRole="header" accessibilityLiveRegion="assertive" style={styles.title}>
        {t.title}
      </Text>
      {t.lines.map((line) => (
        <Text key={line} style={styles.line}>
          {line}
        </Text>
      ))}
      <View style={styles.actions}>
        {t.calls.map(({ label, tel }, k) => (
          <Button key={tel} variant={k ? 'secondary' : 'primary'} label={label} onPress={() => void Linking.openURL(`tel:${tel}`).catch(() => {})} />
        ))}
        <Button variant="ghost" label="Volver a Hoy" onPress={onDone} />
        <Button variant="ghost" label="Me entendiste mal" onPress={onNo} />
      </View>
      {local && <Muted>Lo que escribiste no salió de tu teléfono.</Muted>}
    </Card>
  );
}

const useStyles = makeStyles(({ color }) => ({
  card: { gap: space.md },
  title: { ...type.title, color: color.text },
  line: { ...type.body, color: color.text },
  actions: { gap: space.sm, marginTop: space.xs },
}));
