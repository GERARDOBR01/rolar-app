// Los pictogramas (decisión 0023): la figura en claro. Los sellos ya llevan el busto del monito (decisión 0068); de aquí
// salen los trazos de las figuras de calentar y estirar (MoveFigure). Las poses son datos (figures/pictos.ts), que también
// usa el ícono de la app (tools/marca).
import type { Belt } from '@rolar/core';
import type { ReactNode } from 'react';
import { Circle, G, Line, Rect } from 'react-native-svg';

import type { Pose } from '@/figures';
import { PICTOS, type Picto, type Seg } from '@/figures/pictos';
import { beltColors, pictoColors as C } from '@/theme';

const lines = (segs: Seg[], stroke: string, key: string, opacity = 1) =>
  segs.map(([x1, y1, x2, y2, w], k) => (
    <Line key={`${key}${k}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={stroke} strokeWidth={w} strokeOpacity={opacity} strokeLinecap="round" />
  ));

/** Banca y barra. */
function props(p: Picto, fill: string): ReactNode[] {
  const out: ReactNode[] = (p.rects ?? []).map(([x, y, w, h, r], k) => (
    <Rect key={`r${k}`} x={x} y={y} width={w} height={h} rx={r} fill={fill} fillOpacity={p.faintProps ? 0.6 : 1} />
  ));
  if (p.bar) out.push(...lines([p.bar], fill, 'b'));
  return out;
}

/** El disco de pesas visto de lado, en claro. */
function plate(p: Picto): ReactNode {
  if (!p.plate) return null;
  const [x, y, r] = p.plate;
  return (
    <G key="plate">
      <Circle cx={x} cy={y} r={r} fill={C.figure} fillOpacity={0.24} />
      <Circle cx={x} cy={y} r={r * 0.72} fill="none" stroke={C.figure} strokeOpacity={0.45} strokeWidth={3} />
      <Circle cx={x} cy={y} r={r * 0.2} fill={C.figure} fillOpacity={0.85} />
    </G>
  );
}

/** La figura en claro, en la caja de 200 de los pictogramas. */
export function lightFigure(pose: Pose, belt: Belt): ReactNode {
  const p = PICTOS[pose];
  return (
    <>
      {props(p, C.figure)}
      {plate(p)}
      {lines(p.back, C.figure, 'k', 0.55)}
      {lines(p.front, C.figure, 'f')}
      {p.belt && lines([p.belt], belt === 'white' ? C.beltOnLight : beltColors[belt].cloth, 'c')}
      <Circle cx={p.head[0]} cy={p.head[1]} r={11} fill={C.figure} />
      {p.other && (
        <>
          {lines(p.other.segs, C.ink, 'o')}
          {lines([p.other.belt], C.figure, 'ob', 0.7)}
          <Circle cx={p.other.head[0]} cy={p.other.head[1]} r={11} fill={C.ink} />
        </>
      )}
    </>
  );
}
