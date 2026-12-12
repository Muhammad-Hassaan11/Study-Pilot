import { Platform } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useStudyTheme } from '@/theme/provider';
const decorative = Platform.OS === 'web' ? { 'aria-hidden': true as const } : { accessible: false };
export type IconName = 'camera'|'heart'|'flask'|'code'|'sigma'|'plus'|'eye'|'external'|'lock'|'smile'|'info'|'video'|'user-plus'|'sort'|'down'|'more-vertical'|'pdf'|'cloud-off'|'refresh'|'sparkle'|'mic'|'play'|'pause'|'send'|'cap'|'home'|'calendar'|'document'|'folder'|'upload'|'download'|'search'|'edit'|'chat'|'pin'|'book'|'briefcase'|'chart'|'people'|'settings'|'more'|'back'|'chevron'|'arrow'|'user'|'sun'|'moon'|'monitor'|'bell'|'clock'|'trash'|'shield'|'check'|'link'|'globe'|'logout'|'close'|'wallet'|'target'|'swap'|'file'|'task'|'help';
const paths: Record<IconName, string> = {
  heart: 'M12 20C5 15 3 12 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500C21 12 19 15 12 20z',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4V8zM12 9.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7z',
  flask: 'M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3M8 15h8',
  code: 'M8 8l-4 4 4 4M16 8l4 4-4 4M13.500 6l-3 12',
  sigma: 'M18 5H7l6 7-6 7h11',
  plus:'M12 4v16M4 12h16', eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  external:'M14 3h7v7M21 3l-11 11M10 5H3v16h16v-7',lock:'M7 10V6a5 5 0 0 1 10 0v4M5 10h14v12H5V10zm7 5v3',
  smile:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M8 14c2 3 6 3 8 0M8 8h.01M16 8h.01',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 11v6M12 7h.01',video:'M3 5h12v14H3V5zm12 5 6-4v12l-6-4',
  'user-plus':'M11 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0M2 20v-2a6 6 0 0 1 12 0v2M18 8v10M13 13h10',
  sort:'M3 5h10M3 11h7M3 17h4M18 3v18m-4-4 4 4 4-4',down:'M5 9l7 7 7-7','more-vertical':'M12 5h.01M12 12h.01M12 19h.01',
  pdf:'M5 2h9l5 5v15H5V2zm9 0v6h5M8 18c4-4 6-10 4-9-2 1 0 7 4 7 3 0 0-3-4-1-4 2-6 5-4 3',
  'cloud-off': 'M3 3l18 18M5 8a6 6 0 0 0 0 12h12M9 4a7 7 0 0 1 11 7 4 4 0 0 1 1 7',
  refresh: 'M20 7A9 9 0 0 0 4 6L2 9m0-6v6h6M4 17a9 9 0 0 0 16 1l2-3m0 6v-6h-6',
  sparkle: 'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7z',
  mic: 'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0V5zM5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8',
  play: 'M6 3l15 9-15 9V3z', pause: 'M7 4v16M17 4v16', send: 'M3 3l19 9-19 9 4-9-4-9zm4 9h15',
  cap: 'M2 8l10-5 10 5-10 5L2 8zm4 2v7c4 3 8 3 12 0v-7M22 8v7',
  home: 'M3 10l9-8 9 8v11h-6v-7H9v7H3V10z',
  calendar: 'M4 5h16v16H4V5zm0 5h16M8 2v6M16 2v6',
  document: 'M6 2h8l5 5v15H6V2zm8 0v6h5M9 12h7M9 16h5',
  folder: 'M3 5h7l2 3h9v12H3V5z',
  upload: 'M12 16V3m-5 5 5-5 5 5M4 14v7h16v-7',
  download: 'M12 3v13m-5-5 5 5 5-5M4 19v2h16v-2',
  search: 'M21 21l-5-5m2-5a7 7 0 1 1-14 0 7 7 0 0 1 14 0z',
  edit: 'M4 20h4L20 8l-4-4L4 16v4zm10-14 4 4',
  chat: 'M3 4h18v13H8l-5 4V4z',
  pin: 'M9 3h6l-1 6 4 4H6l4-4-1-6zm3 10v9',
  book: 'M12 5C8 2 4 3 2 4v16c3-2 7-2 10 0 3-2 7-2 10 0V4c-2-1-6-2-10 1v15',
  briefcase: 'M9 6V4h6v2M3 7h18v13H3V7zm0 5c5 3 13 3 18 0M10 12h4v3h-4v-3z',
  chart: 'M5 20V12M12 20V4M19 20V8',
  people: 'M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm8-7a3 3 0 0 1 0 6M2 22v-3a7 7 0 0 1 14 0v3H2zm16-8a6 6 0 0 1 4 5v3h-3',
  settings: 'M9 3l1-2h4l1 2 2 1 2-1 3 4-2 2v3l2 2-3 4-2-1-2 1-1 3h-4l-1-3-2-1-2 1-3-4 2-2V9L2 7l3-4 2 1 2-1zM16 11a4 4 0 1 1-8 0 4 4 0 0 1 8 0z',
  more: '', back: 'M15 4l-8 8 8 8', chevron: 'M9 5l7 7-7 7', arrow: 'M4 12h16M13 5l7 7-7 7',
  user: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM3 22v-3a9 9 0 0 1 18 0v3H3z',
  sun: 'M12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0z',
  moon: 'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12z',
  monitor: 'M2 3h20v14H2V3zm10 14v5M7 22h10',
  bell: 'M5 10a7 7 0 0 1 14 0c0 6 3 6 3 8H2c0-2 3-2 3-8zm4 11h6',
  clock: 'M12 6v6l4 3M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z',
  trash: 'M3 6h18M9 6V2h6v4M6 6l1 16h10l1-16M10 10v8M14 10v8',
  shield: 'M12 2l9 4v6c0 5-4 8-9 10-5-2-9-5-9-10V6l9-4zm-5 9l3 3 7-7',
  check: 'M4 12l5 5L20 5', link: 'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2', globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0zM2 12h20M12 2c6 6 6 14 0 20-6-6-6-14 0-20z',
  logout: 'M10 3H3v18h7M8 12h14M17 7l5 5-5 5', close: 'M5 5l14 14M19 5L5 19',
  wallet: 'M4 11a7 6 0 0 1 13-2h3v3l-2 2v3h-3v2h-3v-2H9v2H6v-3a6 6 0 0 1-2-5zM10 5h4M15 12h.01', target: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M18 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0', swap: 'M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4',
  file: 'M6 3h8l4 4v14H6V3zm8 0v4h4', task: 'M5 4h14v16H5V4zm4 5h6M9 13h6',
  help: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 16.8v.1',
};
export function Icon({ name, size=24, color, filled=false }: { name: IconName; size?: number; color?: string; filled?: boolean }) {
  const { colors } = useStudyTheme();
  const ink = color ?? colors.ink;
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? ink : 'none'} stroke={ink} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" {...decorative}>
    {name === 'more' ? [5,12,19].map(x => <Circle key={x} cx={x} cy="12" r="1.5" fill={ink}/>) : <Path d={paths[name]}/>}
  </Svg>;
}
export function GoogleMark() {
  return <Svg width={20} height={20} viewBox="0 0 24 24" {...decorative}><Path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.5-.2-2.2H12v4.2h5.4a4.7 4.7 0 0 1-2 3v2.5h3.2c1.9-1.8 3-4.4 3-7.5z"/><Path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.3l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.9-1.8-5.7-4.2H3v2.6A10 10 0 0 0 12 22z"/><Path fill="#FBBC05" d="M6.3 14a6 6 0 0 1 0-4V7.4H3a10 10 0 0 0 0 9.2L6.3 14z"/><Path fill="#EA4335" d="M12 5.8c1.5 0 2.8.5 3.8 1.5l2.8-2.8A9.5 9.5 0 0 0 12 2a10 10 0 0 0-9 5.4L6.3 10c.8-2.4 3.1-4.2 5.7-4.2z"/></Svg>;
}
export function Orbit({ bottom=false }: { bottom?: boolean }) {
  const { colors } = useStudyTheme();
  return <Svg pointerEvents="none" {...decorative} width={330} height={240} viewBox="0 0 330 240" style={{ position:'absolute', right: bottom ? -45 : -72, top: bottom ? undefined : -85, bottom: bottom ? -90 : undefined, opacity: .72, transform: bottom ? [{ rotate: '180deg' }] : [] }}>
    <Circle cx="255" cy="0" r="155" stroke={colors.ornament} strokeWidth=".7" fill="none"/>
    <Circle cx="235" cy="5" r="205" stroke={colors.ornament} strokeWidth=".7" fill="none"/>
    <Circle cx="95" cy="137" r="4" fill={colors.ornament}/><Circle cx="174" cy="186" r="5" fill={colors.ornament}/>
  </Svg>;
}
export function CapLogo({ size=43 }: { size?:number }) {
  // Kaivo mark (concept A · Moment K, approved 2026-11-27): the K's upper arm reaches the "right moment" dot.
  return <Svg width={size} height={size} viewBox="0 0 96 96" {...decorative}><Rect width="96" height="96" rx="26" fill="#063E2B"/><Path d="M32 24v48" stroke="#7BE59A" strokeWidth="10" strokeLinecap="round"/><Path d="M38 50L62 26M44 52L64 72" stroke="#F2EFE6" strokeWidth="10" strokeLinecap="round"/><Circle cx="68" cy="24" r="7" fill="#7BE59A"/></Svg>;
}
