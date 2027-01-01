// Un tema de la guía. /guia/calentar?dia=push&ejercicio=…&series=… llega de la hoja, con las series de aproximación de hoy;
// /guia/volver?zona=knee, de «Qué te duele». Los demás temas son los principios del libro.
import { PRINCIPLES, type Joint } from '@rolar/catalog';
import {
  activeComebacks,
  avoidedJoints,
  capitalize,
  COMEBACK_OFFERED,
  comebackSteps,
  exerciseName,
  extraWarmup,
  FOCI,
  FOCUS,
  JOINT,
  localDate,
  guideMinutes,
  guideWithout,
  PART_NAME,
  RECOVERY,
  RETURN_RULES,
  SEE_SOMEONE,
  stretchesFor,
  warmupFor,
  type Focus,
  type GuideStep,
  type Pain,
  type Part,
} from '@rolar/core';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { MoveFigure } from '@/components/MoveFigure';
import { Button, Choice, Group, GroupBox, Muted, SelectRow } from '@/components/ui';
import { useComebacks } from '@/lib/comebacks';
import { useBodyNow } from '@/lib/body-now';
import { makeStyles, space, type, useTheme } from '@/theme';

/** Las series como las manda la hoja. Otra app puede abrir esta pantalla con cualquier texto, y saldría como consejo de Rolar. */
const SETS = /^\d{1,3} con \d{1,4}(\.\d+)? (kg|lb)(, \d{1,3} con \d{1,4}(\.\d+)? (kg|lb))*\.$/;

type Day = Focus | 'bjj';
const DAYS: { value: Day; label: string }[] = [...FOCI.map((f) => ({ value: f as Day, label: capitalize(FOCUS[f].short) })), { value: 'bjj', label: 'Jiu jitsu' }];
const ZONES = (Object.keys(JOINT) as Joint[]).map((j) => ({ value: j, label: capitalize(JOINT[j].name) }));

export default function Tema() {
  const { pains, loaded } = useBodyNow();
  const { tema, dia, zona, ejercicio, series } = useLocalSearchParams<{ tema: string; dia?: string; zona?: string; ejercicio?: string; series?: string }>();
  if (tema === 'calentar') return <Warm from={DAYS.find((d) => d.value === dia)?.value ?? 'push'} exercise={ejercicio} sets={series && SETS.test(series) ? series : undefined} pains={pains} loaded={loaded} />;
  // Si algo ya te duele, abre en eso.
  if (tema === 'volver' && COMEBACK_OFFERED) return <Back from={ZONES.find((z) => z.value === zona)?.value ?? pains[0]?.joint ?? null} pains={pains} />;
  if (tema === 'estirar') return <Stretch from={DAYS.find((d) => d.value === dia)?.value ?? null} pains={pains} loaded={loaded} />;
  if (tema === 'recuperar')
    return (
      <Page title="Recuperarte">
        <Intro>En orden: lo de arriba es lo que más cuenta.</Intro>
        <Group>
          {RECOVERY.map((r) => (
            <GroupBox key={r.title}>
              <Line title={r.title} body={r.body} />
            </GroupBox>
          ))}
        </Group>
      </Page>
    );
  const p = PRINCIPLES.find((x) => x.id === tema);
  return (
    <Page title={p?.title ?? 'Guía'}>
      <Intro>{p?.body ?? 'Este tema ya no está.'}</Intro>
    </Page>
  );
}

function Warm({ from, exercise, sets, pains, loaded }: { from: Day; exercise?: string; sets?: string; pains: Pain[]; loaded: Part[] }) {
  const [day, setDay] = useState<Day>(from);
  const styles = useStyles();
  const steps = warmupFor(day, pains, loaded);
  const extra = extraWarmup(day, loaded, avoidedJoints(pains));
  const without = guideWithout(pains);
  return (
    <Page title="Calentar" foot="Si algo te molesta, sáltatelo. Los estiramientos largos y quietos déjalos para después.">
      <Choice label="Qué toca" options={DAYS} value={day} onChange={setDay} />
      {without && <Muted style={styles.foot}>{without}</Muted>}
      {extra && (
        <Muted style={styles.foot}>
          Se suma: {extra.step.name.toLowerCase()}. Todavía sin recuperar: {PART_NAME[extra.part].toLowerCase()}.
        </Muted>
      )}
      <Go tema="calentar" dia={day} steps={steps} />
      <Steps steps={steps} />
      {day !== 'bjj' &&
        (exercise && sets && day === from ? (
          <Group title="Luego, sube hasta tu peso" note="No cuentan como series de trabajo.">
            <GroupBox>
              <Line title={exerciseName(exercise)} body={sets} />
            </GroupBox>
          </Group>
        ) : (
          <Group title="Luego, sube hasta tu peso" note="No cuentan como series de trabajo.">
            <GroupBox>
              <Line title="En tu primer básico" body="8 con la mitad de tu peso, 5 con el 70% y 2 con el 85%." />
            </GroupBox>
          </Group>
        ))}
    </Page>
  );
}

type Which = Day | 'all' | 'loaded';
const WHICH: { value: Which; label: string }[] = [{ value: 'all', label: 'Todo' }, ...DAYS];

const LOADED: { value: Which; label: string } = { value: 'loaded', label: 'Lo cargado' };

function Stretch({ from, pains, loaded }: { from: Day | null; pains: Pain[]; loaded: Part[] }) {
  const styles = useStyles();
  // Si no vienes de una sesión, abre en lo que traes cargado.
  const mine = stretchesFor('loaded', pains, loaded).length > 0;
  const [day, setDay] = useState<Which>(from ?? (mine ? 'loaded' : 'all'));
  const steps = stretchesFor(day === 'all' ? null : day, pains, loaded);
  const without = guideWithout(pains);
  return (
    <Page title="Estirar" foot="No hace falta hacerlos todos: escoge los dos o tres donde te sientes más duro.">
      <Intro>Después de entrenar o en un rato aparte. Hasta sentir que jala, sin dolor. Las pesas con todo el recorrido también te dan movilidad.</Intro>
      <Choice label="Qué estirar" options={mine ? [LOADED, ...WHICH] : WHICH} value={day} onChange={setDay} />
      {without && <Muted style={styles.foot}>{without}</Muted>}
      {day === 'loaded' && <Muted style={styles.foot}>Lo más cargado: {loaded.slice(0, 3).map((p) => PART_NAME[p].toLowerCase()).join(', ')}.</Muted>}
      <Go tema="estirar" dia={day} steps={steps} />
      <Steps steps={steps} />
    </Page>
  );
}

/** Al paso a paso, con dibujo y reloj (paso.tsx). */
const Go = ({ tema, dia, steps }: { tema: 'calentar' | 'estirar'; dia: string; steps: GuideStep[] }) => (
  <Button label={`Paso a paso · ${guideMinutes(steps)} min`} onPress={() => router.push({ pathname: '/guia/paso', params: { tema, dia } })} />
);

function Back({ from, pains }: { from: Joint | null; pains: Pain[] }) {
  const [zone, setZone] = useState<Joint | null>(from);
  // Si vienes de regreso de esa zona, se anota que los hiciste y Hoy los vuelve a ofrecer en tres días.
  const today = localDate(new Date());
  const { comebacks, answer } = useComebacks();
  const mine = activeComebacks(comebacks, pains, today).find((c) => c.joint === zone);
  // La primera vez se lee antes cuándo ver a alguien; ya que los hiciste, los ejercicios van arriba.
  const again = !!mine?.done;
  const exercises = zone && <Steps steps={comebackSteps(zone, pains)} />;
  return (
    <Page title="Volver de un dolor" foot="Es información general, no consejo médico ni un diagnóstico.">
      {again && exercises}
      <Group title="Que lo vea alguien si">
        {SEE_SOMEONE.map((t) => (
          <GroupBox key={t}>
            <Line body={t} />
          </GroupBox>
        ))}
      </Group>
      <Group title="Si no es nada de eso">
        {RETURN_RULES.map((t) => (
          <GroupBox key={t}>
            <Line body={t} />
          </GroupBox>
        ))}
      </Group>
      <Group>
        <SelectRow label="Zona" options={ZONES} value={zone} onChange={setZone} empty="Escoge" />
      </Group>
      {!again && exercises}
      {mine && mine.next <= today && (
        <Button
          label="Hecho por hoy"
          onPress={() => {
            answer(mine.joint, today, true);
            router.back();
          }}
        />
      )}
    </Page>
  );
}

function Page({ title, foot, children }: { title: string; foot?: string; children: ReactNode }) {
  const styles = useStyles();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title }} />
      {children}
      {foot ? <Muted style={styles.foot}>{foot}</Muted> : null}
    </ScrollView>
  );
}

const Intro = ({ children }: { children: ReactNode }) => <Text style={useStyles().intro}>{children}</Text>;

function Line({ title, body }: { title?: string; body: string }) {
  const styles = useStyles();
  return (
    <>
      {title ? <Text style={styles.name}>{title}</Text> : null}
      <Text style={styles.how}>{body}</Text>
    </>
  );
}

/** Los pasos. El que está en el libro abre su ficha. */
function Steps({ steps }: { steps: GuideStep[] }) {
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <Group inset={steps.some((s) => s.art) ? 112 : space.lg}>
      {steps.map(({ name, dose, how, exercise, art }) => {
        const body = (
          <>
            {art ? <MoveFigure art={art} size={84} /> : null}
            <View style={styles.text}>
              <Text style={styles.name}>{name}</Text>
              <Text style={styles.dose}>{dose}</Text>
              <Text style={styles.how}>{how}</Text>
            </View>
            {exercise ? <Icon name="right" color={color.faint} size={17} width={2.4} /> : null}
          </>
        );
        return exercise ? (
          <Pressable
            key={name}
            accessibilityRole="button"
            accessibilityHint="Abre cómo se hace"
            onPress={() => router.push({ pathname: '/ejercicio/[id]', params: { id: exercise } })}
            style={({ pressed }) => [styles.step, pressed && styles.pressed]}
          >
            {body}
          </Pressable>
        ) : (
          <View key={name} accessible style={styles.step}>
            {body}
          </View>
        );
      })}
    </Group>
  );
}

const useStyles = makeStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.grouped },
  content: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.xxl, gap: 24 },
  foot: { paddingHorizontal: space.lg },
  intro: { ...type.body, color: color.text, paddingHorizontal: space.xs },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.lg },
  text: { flex: 1, gap: 2 },
  name: { ...type.headline, color: color.text },
  dose: { ...type.sub, color: color.accent, fontVariant: ['tabular-nums'] },
  how: { ...type.sub, color: color.muted },
  pressed: { backgroundColor: color.fillPressed },
}));
