// Lo que se mueve en un lugar (decisión 0087): el neón y el costal del Sótano, el agua del Lago y del mar. Cada pedacito mide lo suyo, no la
// escena entera. Se mueve un momento y luego se queda quieto varios segundos; con la pantalla fuera de foco, la app en segundo plano, menos
// movimiento en el teléfono o un día de no entrenar, no se mueve nada. Para el lector no existe: el lugar ya dice su nombre.
import { memo, useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { ALIVE, type AlivePatch } from '@/figures/alive';
import { THING_GRID } from '@/figures/keepsakes';
import type { Place } from '@/figures/scenes';
import { useWhileSeen } from '@/lib/awake';
import { useDayPart } from '@/lib/place';
import { alivePaths, REST } from '@/lib/alive';

const Patch = memo(function Patch({ patch, px, order }: { patch: AlivePatch; px: number; order: number }) {
  const part = useDayPart();
  const [frame, setFrame] = useState(0);
  useWhileSeen(
    useCallback(() => {
      let k = -1;
      let timer: ReturnType<typeof setTimeout>;
      const next = () => {
        const step = patch.steps[k];
        setFrame(step ? step[0] : 0);
        // Antes de cada vuelta, quieto. Cada pedacito empieza a su tiempo: que no brinque todo junto.
        timer = setTimeout(next, step ? step[1] : REST + order * 1300);
        k = k + 1 >= patch.steps.length ? -1 : k + 1;
      };
      next();
      return () => {
        clearTimeout(timer);
        setFrame(0);
      };
    }, [patch, order]),
  );
  if (!frame) return null;
  const colors = patch.colors[part];
  return (
    <Svg width={patch.w * px} height={patch.h * px} viewBox={`0 0 ${patch.w} ${patch.h}`} accessible={false} style={{ position: 'absolute', left: patch.x * px, top: patch.y * px }}>
      {alivePaths(patch, frame).map(({ c, d }) => (
        <Path key={c} d={d} fill={colors[c]} />
      ))}
    </Svg>
  );
});

/** Los pedacitos de un lugar de ancho `width`. `top`: cuánto se le recortó al cielo (cero o negativo). */
export function Alive({ place, width, top }: { place: Place; width: number; top: number }) {
  const still = useReducedMotion();
  const patches = ALIVE[place];
  if (still || !patches) return null;
  const px = width / THING_GRID;
  return (
    <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={[StyleSheet.absoluteFill, { top }]}>
      {/* Lo que el recorte de arriba se llevaría no se monta. */}
      {patches.map((p, k) => (p.y * px >= -top ? <Patch key={k} patch={p} px={px} order={k} /> : null))}
    </View>
  );
}
