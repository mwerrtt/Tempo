import type { ReactElement } from 'react';
import { I18nManager } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

/**
 * Gelgit simge seti. Yollar tasarım önizlemesindeki (`design/preview/app.js`)
 * 24×24 çizgi simgelerle aynıdır; renk her zaman çağıran bileşenden (token) gelir.
 */
const ICONS = {
  back: <Path d="M15 5l-7 7 7 7" />,
  forward: <Path d="M9 5l7 7-7 7" />,
  close: <Path d="M6 6l12 12M18 6L6 18" />,
  gear: (
    <>
      <Circle cx={12} cy={12} r={3} />
      <Path d="M12 2.5v3M12 18.5v3M21.5 12h-3M5.5 12h-3M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1M18.7 18.7l-2.1-2.1M7.4 7.4L5.3 5.3" />
    </>
  ),
  today: (
    <>
      <Path d="M3 15c2.5-2 4.5-2 7 0s4.5 2 7 0 3-1.5 4-1" />
      <Circle cx={16} cy={7} r={3} />
    </>
  ),
  chart: <Path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  group: (
    <>
      <Circle cx={9} cy={8} r={3.5} />
      <Path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5" />
      <Path d="M16 4.6a3.5 3.5 0 010 6.8M18 14.8c1.9.8 3.1 2.5 3.5 5.2" />
    </>
  ),
  goal: (
    <>
      <Path d="M6 3h12l-1.5 17a2 2 0 01-2 1.8h-5a2 2 0 01-2-1.8z" />
      <Path d="M6.8 12c2-1 3.3-1 5.2 0s3.2 1 5.2 0" />
    </>
  ),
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
