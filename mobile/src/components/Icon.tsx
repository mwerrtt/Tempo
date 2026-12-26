import type { ReactElement } from 'react';
import { I18nManager } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

/**
 * 24×24 çizgi simge seti. Renk her zaman çağıran bileşenden (token) gelir;
 * simge tek başına anlam taşımaz, yanında metin ya da erişilebilirlik etiketi vardır.
 */
const ICONS = {
  back: <Path d="M15 5l-7 7 7 7" />,
  forward: <Path d="M9 5l7 7-7 7" />,
  close: <Path d="M6 6l12 12M18 6L6 18" />,
  gear: (
    <>
      <Path d="M3.5 7h8.5M17 7h3.5M3.5 17H7M12 17h8.5" />
      <Circle cx={14.5} cy={7} r={2.5} />
      <Circle cx={9.5} cy={17} r={2.5} />
    </>
  ),
  // Logonun çizgi hâli: askı, kol ve para (ADR-056).
  today: (
    <>
      <Path d="M4 4.5h16M11 4.5l3 8.05" />
      <Circle cx={15.3} cy={16} r={3.7} />
    </>
  ),
  chart: (
    <>
      <Path d="M4 4v16h16" />
      <Path d="M8 15l3.5-4.5 3 2.5L20 6" />
    </>
  ),
  group: (
    <>
      <Circle cx={9} cy={8} r={3.5} />
      <Path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5" />
      <Path d="M16 4.6a3.5 3.5 0 010 6.8M18 14.8c1.9.8 3.1 2.5 3.5 5.2" />
    </>
  ),
  goal: <Path d="M5.5 21V3.5M5.5 4.5h13l-3 4.25 3 4.25h-13" />,
  plus: <Path d="M12 5v14M5 12h14" />,
  info: (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M12 11v6M12 7.5v.5" />
    </>
  ),
  alert: (
    <>
      <Path d="M12 3l9.5 17h-19z" />
      <Path d="M12 10v4.5M12 17.5v.5" />
    </>
  ),
  check: (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M8 12.5l2.8 2.8L16.5 9.5" />
    </>
  ),
  refresh: <Path d="M20 12a8 8 0 11-2.4-5.7M20 3.5v4h-4" />,
  tick: <Path d="M5 12.5l4.5 4.5L19 7.5" />,
  clock: (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M12 7v5l3 2" />
    </>
  ),
  wallet: (
    <>
      <Rect x={3} y={6} width={18} height={13} rx={3} />
      <Path d="M16 12.5h2M3 9h18" />
    </>
  ),
  globe: (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" />
    </>
  ),
  eye: (
    <>
      <Path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <Circle cx={12} cy={12} r={3} />
    </>
  ),
  eyeOff: (
    <>
      <Path d="M4 4l16 16" />
      <Path d="M9.9 5.8A10 10 0 0112 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 01-2.6 3.4M6.6 7.2C4 9 2.5 12 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.2-1" />
    </>
  ),
  mail: (
    <>
      <Rect x={3} y={5.5} width={18} height={13} rx={2.5} />
      <Path d="M4 7.5l8 6 8-6" />
    </>
  ),
  logout: <Path d="M14 4h4a2 2 0 012 2v12a2 2 0 01-2 2h-4M10 16l-4-4 4-4M6 12h10" />,
  cash: (
    <>
      <Rect x={2.5} y={6} width={19} height={12} rx={2.5} />
      <Circle cx={12} cy={12} r={2.5} />
      <Path d="M6 9.5v.01M18 14.5v.01" />
    </>
  ),
  card: (
    <>
      <Rect x={2.5} y={5.5} width={19} height={13} rx={2.5} />
      <Path d="M2.5 10h19M6.5 14.5h4" />
    </>
  ),
  transfer: <Path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5" />,
  search: (
    <>
      <Circle cx={11} cy={11} r={6.5} />
      <Path d="M16 16l4.5 4.5" />
    </>
  ),
  list: <Path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  tag: (
    <>
      <Path d="M3 12V4.5A1.5 1.5 0 014.5 3H12l9 9-9 9z" />
      <Circle cx={8} cy={8} r={1.5} />
    </>
  ),
  calendar: (
    <>
      <Rect x={3} y={5} width={18} height={16} rx={2.5} />
      <Path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  share: <Path d="M12 15V3.5M7.5 8L12 3.5 16.5 8M5 12v6.5A1.5 1.5 0 006.5 20h11a1.5 1.5 0 001.5-1.5V12" />,
  edit: <Path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />,
  trash: <Path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  lock: (
    <>
      <Rect x={5} y={10.5} width={14} height={10} rx={2.5} />
      <Path d="M8 10.5V8a4 4 0 018 0v2.5M12 14.5v2" />
    </>
  ),
  bell: <Path d="M6 16.5V11a6 6 0 0112 0v5.5l1.5 1.5h-15zM10 20.5a2 2 0 004 0" />,
  doc: <Path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6" />,
  home: <Path d="M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-5.5h4V20" />,
  building: <Path d="M6 20.5V3.5h12v17M3.5 20.5h17M10 7.5h.01M14 7.5h.01M10 11.5h.01M14 11.5h.01M10.5 20.5V16h3v4.5" />,
  bank: <Path d="M3.5 9.5L12 4l8.5 5.5zM5.5 9.5V17M10 9.5V17M14 9.5V17M18.5 9.5V17M3.5 20h17" />,
  bolt: <Path d="M13 2.5L5 13.5h6l-1 8 8.5-11.5h-6z" />,
  drop: <Path d="M12 3c3.5 4.2 6 7.2 6 10.5a6 6 0 01-12 0C6 10.2 8.5 7.2 12 3z" />,
  flame: <Path d="M12 21a6 6 0 006-6c0-4-3.5-5.5-4-12-3 2-4 4.5-3.8 7C8.8 9.5 8.5 8.5 8.5 7.5 7 9.5 6 12 6 15a6 6 0 006 6z" />,
  wifi: <Path d="M2.5 9.5a14 14 0 0119 0M5.7 13a9.3 9.3 0 0112.6 0M8.9 16.4a4.7 4.7 0 016.2 0M12 19.8h.01" />,
  phone: (
    <>
      <Rect x={6.5} y={2.5} width={11} height={19} rx={2.5} />
      <Path d="M11 18.5h2" />
    </>
  ),
  repeat: <Path d="M4 11V9.5A3.5 3.5 0 017.5 6H20l-3-3M20 13v1.5a3.5 3.5 0 01-3.5 3.5H4l3 3" />,
  book: <Path d="M12 6.5C10 5 7 4.5 3.5 4.5v14c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2v-14C17 4.5 14 5 12 6.5zM12 6.5v14" />,
  basket: <Path d="M3 10h18l-2 9.5H5zM8 10l3-6M16 10l-3-6M9.5 13.5v3M14.5 13.5v3" />,
  health: <Path d="M12 20.5C6 16.5 3 13 3 9.3A4.8 4.8 0 0112 7a4.8 4.8 0 019 2.3c0 3.7-3 7.2-9 11.2zM8 12h2l1.5-2.5 1.5 4 1-1.5h2" />,
  bus: (
    <>
      <Rect x={4.5} y={4} width={15} height={13.5} rx={2.5} />
      <Path d="M4.5 11.5h15M7.5 17.5v2.5M16.5 17.5v2.5M8 14.5h.01M16 14.5h.01" />
    </>
  ),
  fuel: <Path d="M4.5 20.5V5A1.5 1.5 0 016 3.5h6A1.5 1.5 0 0113.5 5v15.5M3 20.5h12M7 7.5h4M13.5 12H15a1.5 1.5 0 011.5 1.5V16a1.75 1.75 0 003.5 0V9l-3-3" />,
  wrench: <Path d="M20 7.2a5 5 0 01-6.6 5.9L7 19.5a2.1 2.1 0 01-3-3l6.5-6.4A5 5 0 0116.5 3.7L13.7 6.5l3.7 3.7z" />,
  paw: (
    <>
      <Path d="M12 12c-2.8 0-5.5 3.2-5.5 5.6 0 1.7 1.3 2.4 2.7 2.4 1.1 0 1.8-.5 2.8-.5s1.7.5 2.8.5c1.4 0 2.7-.7 2.7-2.4C17.5 15.2 14.8 12 12 12z" />
      <Path d="M9 5.5v2M15 5.5v2M5 10v1.5M19 10v1.5" />
    </>
  ),
  dining: <Path d="M7 3v18M4 3v4.5a3 3 0 006 0V3M17 21v-7M17 14c-1.8 0-2.5-1.5-2.5-5S15.5 3 17 3z" />,
  coffee: <Path d="M4.5 9h12v6a4.5 4.5 0 01-4.5 4.5H9A4.5 4.5 0 014.5 15zM16.5 10.5h1.5a2.5 2.5 0 010 5h-1.5M8.5 3v2.5M12.5 3v2.5" />,
  fitness: <Path d="M7 7v10M3.5 9.5v5M17 7v10M20.5 9.5v5M7 12h10" />,
  ticket: <Path d="M3.5 6.5h17v3.3a2.3 2.3 0 000 4.4v3.3h-17v-3.3a2.3 2.3 0 000-4.4zM14.5 6.5v2M14.5 11v2M14.5 15.5v2" />,
  bag: <Path d="M5.5 8h13l1 12.5h-15zM8.5 10.5V7a3.5 3.5 0 017 0v3.5" />,
  shirt: <Path d="M8.5 3.5L3 7l2 4 2-1v10.5h10V10l2 1 2-4-5.5-3.5a3.5 3.5 0 01-7 0z" />,
  laptop: <Path d="M5 5.5h14V16H5zM2.5 19.5h19" />,
  suitcase: (
    <>
      <Rect x={3.5} y={7.5} width={17} height={12.5} rx={2.5} />
      <Path d="M9 7.5V4.5h6v3M8 11.5v4.5M16 11.5v4.5" />
    </>
  ),
  gift: <Path d="M4 8.5h16V12H4zM5.5 12v8.5h13V12M12 8.5v12M12 8.5C8 8.5 7 7 7.3 5.3 7.7 3 11 3.2 12 8.5zM12 8.5c4 0 5-1.5 4.7-3.2C16.3 3 13 3.2 12 8.5z" />,
  safe: (
    <>
      <Rect x={3.5} y={4} width={17} height={14.5} rx={2.5} />
      <Circle cx={12} cy={11.25} r={3.25} />
      <Path d="M12 8v1.5M7 18.5v2M17 18.5v2" />
    </>
  ),
  more: <Path d="M5.5 12h.01M12 12h.01M18.5 12h.01" />,
  backspace: <Path d="M9 5h11a1 1 0 011 1v12a1 1 0 01-1 1H9l-6-7zM12 9l6 6M18 9l-6 6" />,
} satisfies Record<string, ReactElement>;

export type IconName = keyof typeof ICONS;

/** Yön bildiren simgeler sağdan sola yerleşimde aynalanır (DESIGN_SYSTEM §11). */
const DIRECTIONAL: ReadonlySet<IconName> = new Set<IconName>(['back', 'forward', 'logout', 'transfer', 'backspace']);

interface Props {
  name: IconName;
  color: string;
  size?: number;
  strokeWidth?: number;
}

export function Icon({ name, color, size = 20, strokeWidth = 2 }: Props) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessible={false}
      style={I18nManager.isRTL && DIRECTIONAL.has(name) ? { transform: [{ scaleX: -1 }] } : undefined}
    >
      {ICONS[name]}
    </Svg>
  );
}
