// Tocar un ejercicio en la hoja o en la lista (decisión 0014): así aprende la app de ti, sin preguntarte nada sola.
//   Cambiar      → los parecidos (ExercisePicker), solo por hoy. Lo que repites pesa solo en las siguientes rutinas.
//   Me duele     → eliges dónde; se anota el dolor (como en Dolores) y hoy entra uno que no lo cargue.
//   No me gusta  → hoy entra un parecido y no vuelve a salir; se deshace en Tú.
//   Quitar hoy   → fuera de la rutina de hoy, nada más.
//   Cómo se sintió → fácil, justo o al límite: con eso y tus reps, la próxima vez propone el peso (decisión 0036).
//   Acomodar     → una serie más o menos, subir, bajar y superserie con el que sigue, sin salir del menú (decisión 0088).
//   Cómo se hace → la ficha del libro (app/ejercicio/[id].tsx), si es del catálogo.
// En la hoja sale como menú junto a la fila; desde la lista o el foco, como hoja desde abajo.
import { capitalize, catalogItem, exerciseName, FEEL_NAME, JOINT, jointsOf, type Feel } from '@rolar/core';
import type { Joint } from '@rolar/catalog';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { makeStyles, space, type, useTheme } from '@/theme';

import { Icon } from './Icon';
import { Menu, type Anchor, type MenuItem } from './Menu';
import { BottomSheet, Group, Muted } from './ui';

export type ExerciseAction = 'replace' | 'hurt' | 'dislike' | 'remove';
export type Arrange = 'more' | 'less' | 'up' | 'down' | 'superset';

/** Lo que se puede acomodar del ejercicio tocado. */
export interface Arrangeable {
  /** «Va el 2 de 5, con 4 series.» */
  at: number;
  of: number;
  sets: number;
  /** Si se le puede quitar una serie (`spareSet`). */
  less: boolean;
  /** Si ya va en superserie con el que sigue. */
  linked: boolean;
}

const ASK = '¿Dónde te duele? Se anota en Dolores y la rutina aparta lo que carga esa zona.';

const ASK_FEEL = '¿Cómo se sintió la última serie?';
export const FEELS: Feel[] = ['easy', 'right', 'limit'];
const FEEL_HELP: Record<Feel, string> = { easy: 'Te sobraban tres o más.', right: 'Te sobraba una o dos.', limit: 'No salía otra.' };

export function ExerciseActions({
  exerciseId,
  anchor = null,
  preview,
  plates = null,
  feel,
  onFeel,
  arrange,
  onArrange,
  past = false,
  onAction,
  onClose,
}: {
  /** El ejercicio tocado, o null si está cerrado. */
  exerciseId: string | null;
  /** Dónde está su fila. Sin esto, sale desde abajo. */
  anchor?: Anchor | null;
  /** La fila tocada, para verla levantada. */
  preview?: ReactNode;
  /** Los discos de su peso, si va en barra (components/PlateBar.tsx). */
  plates?: ReactNode;
  /** Cómo se sintió, si ya lo dijiste. */
  feel?: Feel | null;
  /** Sin esto no se ofrece (por tiempo, o sin series). */
  onFeel?: (feel: Feel) => void;
  arrange?: Arrangeable | null;
  onArrange: (what: Arrange) => void;
  /** Ya terminaste y estás corrigiendo: «Me duele» y «No me gusta» solo se anotan. */
  past?: boolean;
  /** En «Me duele», `joint` dice dónde. */
  onAction: (action: ExerciseAction, joint?: Joint) => void;
  onClose: () => void;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  const [askJoint, setAskJoint] = useState(false);
  const [askFeel, setAskFeel] = useState(false);
  const [arranging, setArranging] = useState(false);
  const joints = exerciseId ? jointsOf(exerciseId) : [];

  function close() {
    setAskJoint(false);
    setAskFeel(false);
    setArranging(false);
    onClose();
  }

  function act(action: ExerciseAction, joint?: Joint) {
    setAskJoint(false);
    onAction(action, joint);
  }

  // Si el ejercicio no dice qué carga (uno propio), «Me duele» lo cambia sin preguntar dónde.
  const hurt = () => (joints.length === 1 ? act('hurt', joints[0]) : joints.length ? setAskJoint(true) : act('hurt'));

  const main = !askJoint && !askFeel && !arranging;
  // No se cierra al tocar: mover de abajo hasta arriba son varios toques. Lo que no se puede se apaga en su lugar.
  const last = !arrange || arrange.at === arrange.of - 1;
  const order: MenuItem[] = arrange
    ? [
        { icon: 'up', label: 'Subir', disabled: arrange.at === 0, onPress: () => onArrange('up') },
        { icon: 'down', label: 'Bajar', disabled: last, onPress: () => onArrange('down') },
        { icon: 'swap', label: arrange.linked ? 'Separar del siguiente' : 'Superserie con el siguiente', disabled: last, onPress: () => onArrange('superset') },
        { icon: 'plus', label: 'Una serie más', onPress: () => onArrange('more') },
        { icon: 'minus', label: 'Una serie menos', disabled: !arrange.less, onPress: () => onArrange('less') },
        { icon: 'check', label: 'Listo', onPress: close },
      ]
    : [];
  const items: MenuItem[] = arranging
    ? order
    : askFeel
    ? FEELS.map((f) => ({
        label: FEEL_NAME[f],
        help: f === feel ? 'Elegido. Toca para quitarlo.' : FEEL_HELP[f],
        onPress: () => {
          onFeel?.(f);
          close();
        },
      }))
    : askJoint
    ? joints.map((j) => ({ label: capitalize(JOINT[j].name), onPress: () => act('hurt', j) }))
    : [
        { icon: 'swap', label: 'Cambiar', help: past ? 'Si hiciste otro en su lugar.' : 'Por uno parecido, solo hoy.', onPress: () => act('replace') },
        { icon: 'hurt', label: 'Me duele', help: past ? 'Se anota. Lo que hiciste se queda.' : 'Lo cambio por uno que no cargue esa zona.', onPress: hurt },
        { icon: 'nope', label: 'No me gusta', help: past ? 'No vuelve a salir. Se deshace en Tú.' : 'Lo cambio y no vuelve a salir. Se deshace en Tú.', onPress: () => act('dislike') },
        { icon: 'minus', label: 'Quitar hoy', help: past ? 'Si no lo hiciste.' : 'Solo de la rutina de hoy.', danger: true, onPress: () => act('remove') },
      ];
  if (main && arrange) items.splice(1, 0, { icon: 'list', label: 'Acomodar', help: 'Series, orden y superserie.', onPress: () => setArranging(true) });
  if (main && onFeel) {
    items.unshift({ icon: 'updown', label: 'Cómo se sintió', help: feel ? `${FEEL_NAME[feel]}. Toca para cambiarlo.` : 'Para acertar el peso la próxima vez.', onPress: () => setAskFeel(true) });
  }
  // La ficha va arriba: en el gym es lo primero que se busca. Lo propio no tiene.
  if (main && exerciseId && catalogItem(exerciseId)) {
    items.unshift({
      icon: 'book',
      label: 'Cómo se hace',
      help: 'Los pasos, qué evitar y tus marcas.',
      onPress: () => {
        close();
        router.push({ pathname: '/ejercicio/[id]', params: { id: exerciseId } });
      },
    });
  }

  const note = askJoint ? ASK : askFeel ? ASK_FEEL : arranging && arrange ? `Va el ${arrange.at + 1} de ${arrange.of}, con ${arrange.sets} ${arrange.sets === 1 ? 'serie' : 'series'}.` : null;

  if (anchor) return <Menu visible={exerciseId !== null} anchor={anchor} items={items} preview={preview} top={main ? plates : null} {...(note ? { note } : {})} onClose={close} />;

  return (
    <BottomSheet visible={exerciseId !== null} title={exerciseId ? exerciseName(exerciseId) : ''} onClose={close}>
      {main && plates}
      {note && <Muted style={styles.note}>{note}</Muted>}
      <Group inset={askJoint || askFeel ? space.lg : 56}>
        {items.map((i) => (
          <Pressable key={i.label} accessibilityRole="button" disabled={!!i.disabled} accessibilityState={{ disabled: !!i.disabled }} onPress={i.onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
            {i.icon && <Icon name={i.icon} color={i.disabled ? color.faint : i.danger ? color.danger : color.text} size={23} width={1.9} />}
            <View style={styles.text}>
              <Text style={[styles.label, i.danger && { color: color.danger }, i.disabled && { color: color.faint }]}>{i.label}</Text>
              {i.help ? <Text style={styles.help}>{i.help}</Text> : null}
            </View>
          </Pressable>
        ))}
      </Group>
    </BottomSheet>
  );
}

const useStyles = makeStyles(({ color }) => ({
  note: { paddingHorizontal: space.sm },
  row: { minHeight: 54, paddingHorizontal: space.lg + 2, paddingVertical: space.sm, flexDirection: 'row', alignItems: 'center', gap: space.md + 2 },
  pressed: { backgroundColor: color.fillPressed },
  text: { flex: 1 },
  label: { ...type.body, lineHeight: 22, color: color.text },
  help: { ...type.small, color: color.muted },
}));
