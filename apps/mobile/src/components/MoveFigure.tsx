// El dibujo de un movimiento de la guía (figures/moves.ts), en claro sobre un recuadro del color de la app. `moving` lo anima;
// si en el teléfono quitaste las animaciones, se queda en la postura que hay que lograr.
import { memo, useEffect, useId, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { frameAt, MOVES, type Frame, type Move, type MoveId, type Pt } from '@/figures/moves';
import { pictoColors as C, toneOf, useTheme } from '@/theme';

import { lightFigure } from './Picto';

const isMove = (id: string): id is MoveId => id === 'roll' || id in MOVES;

/** Un miembro: una sola línea que se dobla, para que en lo tenue no se note la unión. */
const limb = (key: string, points: Pt[], width: number, opacity = 1) => (
  <Path key={key} d={`M${points.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L')}`} fill="none" stroke={C.figure} strokeWidth={width} strokeOpacity={opacity} strokeLinecap="round" strokeLinejoin="round" />
);

function body(f: Frame, move: Move): ReactNode {
  const spine = f.m ? `M${f.s[0]} ${f.s[1]}Q${2 * f.m[0] - (f.s[0] + f.h[0]) / 2} ${2 * f.m[1] - (f.s[1] + f.h[1]) / 2} ${f.h[0]} ${f.h[1]}` : null;
  const hand = f.a[1]!;
  const far = move.front || move.above ? 1 : 0.5;
  const to = move.band === 'hands' ? f.A[1]! : f.l[1]!;
  return (
    <>
      {limb('L', [f.h, ...f.L], far === 1 ? 14 : 13, far)}
      {limb('A', [f.s, ...f.A], 10, far)}
      {spine ? <Path d={spine} fill="none" stroke={C.figure} strokeWidth={22} strokeLinecap="round" /> : limb('t', [f.s, f.h], 22)}
      {limb('l', [f.h, ...f.l], 14)}
      {move.band && <Line x1={hand[0]} y1={hand[1]} x2={to[0]} y2={to[1]} stroke={C.rim} strokeWidth={4} strokeLinecap="round" />}
      {limb('a', [f.s, ...f.a], 10)}
      <Circle cx={f.hd[0]} cy={f.hd[1]} r={11} fill={C.figure} />
    </>
  );
}

function useClock(on: boolean) {
  const [ms, setMs] = useState(0);
  useEffect(() => {
    if (!on) return;
    const from = Date.now();
    const t = setInterval(() => setMs(Date.now() - from), 50);
    return () => clearInterval(t);
  }, [on]);
  return ms;
}

export const MoveFigure = memo(function MoveFigure({ art, size, moving = false }: { art: string; size: number; moving?: boolean }) {
  const { scheme } = useTheme();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const still = useReducedMotion();
  const animate = moving && !still && art !== 'roll';
  const ms = useClock(animate);
  if (!isMove(art)) return null;
  const tone = toneOf(0.5, scheme);
  const move: Move | null = art === 'roll' ? null : MOVES[art];
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 200 200">
        <Defs>
          <LinearGradient id={`${id}f`} x1="0.2" y1="0" x2="0.8" y2="1">
            <Stop offset="0" stopColor={tone.from} />
            <Stop offset="1" stopColor={tone.to} />
          </LinearGradient>
        </Defs>
        <Rect width={200} height={200} rx={44} fill={`url(#${id}f)`} />
        {move?.above ? (
          <Rect x={26} y={10} width={148} height={180} rx={14} fill={C.figure} fillOpacity={0.14} />
        ) : move?.air ? null : (
          <Line x1={24} y1={171} x2={176} y2={171} stroke={C.figure} strokeOpacity={0.4} strokeWidth={4} strokeLinecap="round" />
        )}
        {move?.props?.map(([x, y, w, h], k) => <Rect key={k} x={x} y={y} width={w} height={h} rx={3} fill={C.figure} fillOpacity={0.45} />)}
        {move ? body(animate ? frameAt(move, ms) : move.frames.at(-1)!, move) : lightFigure('bjj', 'white')}
      </Svg>
    </View>
  );
});
