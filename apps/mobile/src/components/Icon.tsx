// Los íconos: trazo redondo de 2 puntos en una caja de 24. Toman el color que se les pase.
import type { ColorValue, StyleProp, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

const PATHS = {
  /** Hoy: el disco. */
  hoy: 'M12 3.2a8.8 8.8 0 1 1 0 17.6 8.8 8.8 0 0 1 0-17.6zM12 8.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z',
  diario: 'M6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-11A2.5 2.5 0 0 1 6.5 4zM4 9.2h16M8.3 13h.01M12 13h.01M15.7 13h.01M8.3 16.4h.01M12 16.4h.01',
  /** Tú: el nudo de la cinta. */
  tu: 'M2.8 7.8h6M15.2 7.8h6M2.8 12h6M15.2 12h6M10.2 6.4h3.6a1.4 1.4 0 0 1 1.4 1.4V12a1.4 1.4 0 0 1-1.4 1.4h-3.6A1.4 1.4 0 0 1 8.8 12V7.8a1.4 1.4 0 0 1 1.4-1.4zM10.3 13.4L8 20.4M13.7 13.4l2.3 7',
  mapa: 'M6 15.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM18 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM17 14.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM8 16.5 15.5 7.5M8.5 18h6',
  plus: 'M12 5v14M5 12h14',
  down: 'M6 9.5l6 6 6-6',
  up: 'M6 14.5l6-6 6 6',
  right: 'M9.5 5.5l6.5 6.5-6.5 6.5',
  left: 'M14.5 5.5L8 12l6.5 6.5',
  updown: 'M8 9.5l4-4 4 4M8 14.5l4 4 4-4',
  close: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  more: 'M5.5 12h.01M12 12h.01M18.5 12h.01',
  pencil: 'M4.5 19.5l1-4.2L16 4.8a2.1 2.1 0 0 1 3 3L8.7 18.5zM14 7l3 3',
  mic: 'M12 3a3.2 3.2 0 0 1 3.2 3.2v5a3.2 3.2 0 0 1-6.4 0v-5A3.2 3.2 0 0 1 12 3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V20.5',
  /** Cambiar por otro. */
  swap: 'M4 8h13l-3-3M20 16H7l3 3',
  /** Me duele. */
  hurt: 'M12 8.2v7.6M8.2 12h7.6M6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-11A2.5 2.5 0 0 1 6.5 4z',
  /** No me gusta. */
  nope: 'M6.2 17.8L17.8 6.2M12 3.7a8.3 8.3 0 1 1 0 16.6 8.3 8.3 0 0 1 0-16.6z',
  minus: 'M8 12h8M12 3.7a8.3 8.3 0 1 1 0 16.6 8.3 8.3 0 0 1 0-16.6z',
  /** Jiu jitsu: dos que se cruzan. */
  mat: 'M9 5.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15 5.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13z',
  /** Cómo se hace: un libro abierto. */
  book: 'M12 6.5C10.3 5.2 8 4.6 4.5 4.8v13.4c3.5-.2 5.8.4 7.5 1.7 1.7-1.3 4-1.9 7.5-1.7V4.8c-3.5-.2-5.8.4-7.5 1.7zM12 6.5v13.4',
  /** Ver como lista. */
  list: 'M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, color, size = 24, width = 2, style }: { name: IconName; color: ColorValue; size?: number; width?: number; style?: StyleProp<ViewStyle> }) {
  // Los puntos sueltos (calendario, más) van un poco más gruesos para que se vean.
  const dots = name === 'more' ? 3.2 : width;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={style} accessible={false}>
      <Path d={PATHS[name]} stroke={color} strokeWidth={dots} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}
