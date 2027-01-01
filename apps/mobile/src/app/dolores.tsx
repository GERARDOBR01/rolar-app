// Qué te duele: cada articulación con su nivel. Un dolor queda abierto hasta que lo quitas, así Rolar sabe desde
// cuándo dura. «Duele» y «Fuerte» apartan de la rutina lo que carga esa articulación; una molestia no.
// Cada cambio va al buzón de salida al momento: no hay botón de guardar.
import type { Joint } from '@rolar/catalog';
import { capitalize, COMEBACK_OFFERED, JOINT, localDate, PAIN_LEVEL_NAME, painSign, SEE_SOMEONE, type PainLevel } from '@rolar/core';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';

import { Button, Group, GroupBox, LinkRow, Muted, SelectRow } from '@/components/ui';
import { readCache } from '@/lib/cache';
import { useComebacks } from '@/lib/comebacks';
import { dayKey } from '@/lib/draft';
import { withPending, type DayData, type PainRow } from '@/lib/history';
import { useOutbox } from '@/lib/outbox';
import { endDay, putPain, withCheck } from '@/lib/pains';
import { usePrefs } from '@/lib/prefs';
import { useSession } from '@/lib/session';
import { makeStyles, space } from '@/theme';

const JOINTS = Object.keys(JOINT) as Joint[];
const LEVELS: { value: PainLevel | 0; label: string }[] = [
  { value: 0, label: 'Nada' },
  ...([1, 2, 3] as PainLevel[]).map((l) => ({ value: l, label: PAIN_LEVEL_NAME[l] })),
];

export default function Dolores() {
  const styles = useStyles();
  const outbox = useOutbox();
  const userId = useSession().session!.user.id;
  const [cached] = useState(() => readCache<DayData>(dayKey(userId))?.value ?? null);
  // Lo que cambias aquí manda sobre lo demás: con señal, sale del buzón en un segundo y la memoria es de antes.
  const [mine, setMine] = useState<Partial<Record<Joint, PainRow | null>>>({});
  const base: PainRow[] = cached
    ? withPending(cached, outbox.entries).pains
    : outbox.entries.flatMap((e) => (e.kind === 'pain' && !e.payload.ended_on ? [e.payload] : []));
  const pains = [...base.filter((p) => !(p.joint in mine)), ...Object.values(mine).filter((p): p is PainRow => !!p)];
  const today = localDate(new Date());

  const [prefs, change] = usePrefs();
  const { lowered } = useComebacks();

  function set(joint: Joint, level: PainLevel | 0) {
    const open = pains.find((p) => p.joint === joint);
    lowered(open, level, today);
    const row = putPain(outbox.put, open, joint, level, today, open ? endDay(open, prefs.painChecks, today) : today);
    // Cambiar el nivel de uno que ya estaba también dice que sigue.
    if (row && open) change({ painChecks: withCheck(prefs.painChecks, row.id, today, pains.map((p) => p.id)) });
    setMine((m) => ({ ...m, [joint]: row }));
  }

  const since = (p: PainRow) => (p.started_on === today ? 'hoy' : `${p.started_on.slice(8)}/${p.started_on.slice(5, 7)}`);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Group note="Con «Duele» o «Fuerte», la rutina aparta lo que carga esa zona. Una molestia solo se anota.">
        {JOINTS.map((j) => {
          const open = pains.find((p) => p.joint === j);
          return (
            <SelectRow
              key={j}
              label={capitalize(JOINT[j].name)}
              options={LEVELS}
              value={open?.level ?? 0}
              onChange={(l) => set(j, l)}
              {...(open ? { help: [`Anotado desde ${since(open)}.`, painSign(j)].filter(Boolean).join(' ') } : {})}
            />
          );
        })}
      </Group>
      {/* Sin los ejercicios para volver (decisión 0094), cuándo ver a alguien se sigue leyendo aquí. */}
      {pains.length > 0 && !COMEBACK_OFFERED && (
        <Group title="Que lo vea alguien si">
          {SEE_SOMEONE.map((t) => (
            <GroupBox key={t}>
              <Muted>{t}</Muted>
            </GroupBox>
          ))}
        </Group>
      )}
      {pains.length > 0 && COMEBACK_OFFERED && (
        <Group title="Cuando ya baje">
          {pains.map((p) => (
            <LinkRow key={p.id} label={`Volver: ${JOINT[p.joint].name}`} value="Ejercicios" onPress={() => router.push({ pathname: '/guia/[tema]', params: { tema: 'volver', zona: p.joint } })} />
          ))}
        </Group>
      )}
      <Muted style={styles.foot}>Rolar no diagnostica. Si algo duele fuerte o dura más de una semana, que lo vea un profesional.</Muted>
      <Button label="Listo" onPress={() => router.back()} />
    </ScrollView>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.grouped },
  content: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.xxl, gap: space.xl },
  foot: { paddingHorizontal: space.lg },
}));
