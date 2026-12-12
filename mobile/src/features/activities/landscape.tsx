// The painted view behind Activities until there is a route to show (owner, 2026-12-12). It is dusk in the dark theme.
import { StyleSheet } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

const DAY = { sky: '#D5E8EE', sun: '#FFC35C', far: '#A9CFBE', mid: '#6FB08F', near: '#237760', tree: '#164F40', path: '#F6EFD9' };
const NIGHT = { sky: '#12242E', sun: '#F3DCA6', far: '#24444A', mid: '#1F5448', near: '#17403A', tree: '#0C2A26', path: '#B4C5CE' };
export function Landscape({ dark }: { dark: boolean }) {
  const c = dark ? NIGHT : DAY;
  return <Svg viewBox="0 0 372 700" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill} width="100%" height="100%">
    <Rect x={-400} y={-300} width={1200} height={1400} fill={c.sky} />
    <Circle cx={284} cy={236} r={36} fill={c.sun} />
    <Path d="M-400 420L0 372L70 292L118 342L190 254L262 342L318 296L372 350L800 420V1100H-400z" fill={c.far} />
    <Path d="M-400 440Q-100 440 0 418Q90 352 186 398T372 386Q560 360 800 430V1100H-400z" fill={c.mid} />
    <Path d="M-400 520Q-100 520 0 486Q120 426 230 466T372 460Q560 440 800 520V1100H-400z" fill={c.near} />
    <Path d="M120 720Q60 610 180 560T216 470T184 396" stroke={c.path} strokeWidth={10} strokeLinecap="round" fill="none" />
    {[[36, 486, 1], [62, 498, 1.2], [318, 474, 1], [342, 486, 1.2], [290, 560, 1.5], [58, 590, 1.6]].map(([x, y, s]) => <Path key={x} d={`M${x} ${y}l${12 * s} ${-31 * s}l${12 * s} ${31 * s}z`} fill={c.tree} />)}
  </Svg>;
}
