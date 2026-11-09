import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { AccessibilityInfo, Text, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { fonts } from '@/theme/tokens';
import type { CategoryIcon, GoalIcon } from '../model';
import { useHisaabColors } from './palette';

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => sub.remove();
  }, []);
  return reduced;
}

// Moves a number to its target over `ms` (instantly with reduced motion).
function useTween(target: number, reduced: boolean, ms = 400, startAt = target) {
  const [value, setValue] = useState(startAt);
  const from = useRef(startAt);
  useEffect(() => {
    if (reduced) { from.current = target; return; }
    const start = Date.now(), begin = from.current;
    let frame = 0;
    const step = () => {
      const t = Math.min(1, (Date.now() - start) / ms), eased = 1 - (1 - t) ** 3;
      const next = begin + (target - begin) * eased;
      from.current = next; setValue(next);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, reduced, ms]);
  return reduced ? target : value;
}

// A shared clock (about 30 fps) for the gullak's waves, bubbles and blinks. It runs only while
// the screen is focused and motion is allowed. `coinAge` is the time since the last coin drop.
function usePotClock(enabled: boolean, coin: number, coinOnMount: boolean) {
  const [frame, setFrame] = useState({ t: 0, coinAge: -1 });
  const coinRef = useRef(coin);
  const seen = useRef(coinOnMount ? coin - 1 : coin);
  const dropAt = useRef(-1);
  useEffect(() => { coinRef.current = coin; }, [coin]);
  useFocusEffect(useCallback(() => {
    if (!enabled) return;
    let raf = 0, last = 0;
    const step = () => {
      const now = Date.now();
      if (coinRef.current > seen.current) dropAt.current = now;
      seen.current = coinRef.current;
      if (now - last >= 32) { last = now; setFrame({ t: now, coinAge: dropAt.current < 0 ? -1 : now - dropAt.current }); }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [enabled]));
  return frame;
}

const POT_BODY = 'M78 50 C38 60 16 92 18 124 C20 160 46 184 72 188 L128 188 C154 184 180 160 182 124 C184 92 162 60 122 50 Z';
const POT_WAVE = 'M0,0 Q25,-7 50,0 T100,0 T150,0 T200,0 T250,0 T300,0 T350,0 T400,0 V220 H0 Z';
const MOUTH = { happy: 'M86 143 Q100 157 114 143', calm: 'M89 146 Q100 152 111 146', worried: 'M88 151 Q100 141 112 151' };
const BUBBLES = [{ x: 62, y: 170, r: 3, d: 0 }, { x: 132, y: 176, r: 2.2, d: 1400 }, { x: 104, y: 182, r: 2.6, d: 2600 }];
const phase = (t: number, period: number, delay = 0) => ((((t - delay) % period) + period) % period) / period;
export type PotMood = 'happy' | 'calm' | 'worried';

// The glass gullak (piggy bank). level = share of the cycle's money still free (0–1).
// The gold liquid waves inside, bubbles rise, the face blinks, and a coin drops in whenever `coin` goes up.
export function Gullak({ level, size = 172, mood = 'happy', coin = 0, coinOnMount = false, face = true, label }: {
  level: number; size?: number; mood?: PotMood; coin?: number; coinOnMount?: boolean; face?: boolean; label: string;
}) {
  const { h } = useHisaabColors(), p = h.pot;
  const reduced = useReducedMotion();
  const shown = useTween(Math.max(0, Math.min(1, level)), reduced, 1400, 0);
  const { t, coinAge } = usePotClock(!reduced, coin, coinOnMount);
  const clip = `pot${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  // The body spans y 52–188; the liquid fills it from the bottom.
  const ly = 188 - 136 * shown + (shown > 0.001 ? 0 : 12);
  const front = reduced ? 0 : -100 * phase(t, 3600), back = reduced ? -50 : -100 + 100 * phase(t, 5800);
  // Blink: the eyes squash for a moment every 5.5 s.
  const b = phase(t, 5500), eye = reduced ? 1 : b < 0.93 ? 1 : b < 0.96 ? 1 - (0.88 * (b - 0.93)) / 0.03 : 0.12 + (0.88 * (b - 0.96)) / 0.04;
  const sw = phase(t, 2400);
  // Coin: falls through the slot over 1 s, then squashes and fades.
  let coinEl: React.ReactNode = null;
  if (!reduced && coinAge >= 0 && coinAge < 1000) {
    const e = (coinAge / 1000) ** 1.6;
    const y = e < 0.7 ? -50 + (98 * e) / 0.7 : 48 + (8 * (e - 0.7)) / 0.3;
    const op = e < 0.15 ? e / 0.15 : e < 0.7 ? 1 : 1 - (e - 0.7) / 0.3;
    const sx = e < 0.7 ? 1 : 1 - (0.8 * (e - 0.7)) / 0.3;
    coinEl = <G opacity={op}>
      <Ellipse cx="100" cy={20 + y} rx={11 * sx} ry="11" fill={p.coin} stroke={p.coinEdge} strokeWidth="2.5" />
      <Ellipse cx="100" cy={20 + y} rx={6.5 * sx} ry="6.5" fill="none" stroke={p.coinEdge} strokeWidth="1.6" />
    </G>;
  }
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: size, height: size * 1.02, alignSelf: 'center' }}>
      <Svg width="100%" height="100%" viewBox="0 0 200 204">
        <Defs><ClipPath id={clip}><Path d={POT_BODY} /></ClipPath></Defs>
        <Ellipse cx="100" cy="196" rx="62" ry="5" fill={p.line} opacity="0.07" />
        <Path d={POT_BODY} fill={p.glass} />
        <G clipPath={`url(#${clip})`}>
          <G transform={`translate(0 ${ly})`}>
            <G transform={`translate(${back - 38} -7)`} opacity="0.42"><Path d={POT_WAVE} fill={p.liquid} /></G>
            <G transform={`translate(${front} 0)`}><Path d={POT_WAVE} fill={p.liquid} /></G>
          </G>
          {!reduced && BUBBLES.map(({ x, y, r, d }) => {
            const q = phase(t, 4600, d), op = q < 0.2 ? (0.9 * q) / 0.2 : 0.9 * (1 - (q - 0.2) / 0.8);
            return <Circle key={x} cx={x} cy={y - 80 * q * q} r={r} fill={p.bubble} opacity={op} />;
          })}
        </G>
        <Path d={POT_BODY} fill="none" stroke={p.line} strokeWidth="4.5" strokeLinejoin="round" />
        <Path d="M44 106 Q48 84 66 70" fill="none" stroke={p.shineColor} strokeWidth="5.5" strokeLinecap="round" opacity={p.shine} />
        <Rect x="80" y="40" width="40" height="14" rx="6" fill={p.neck} stroke={p.line} strokeWidth="4.5" />
        <Ellipse cx="100" cy="34" rx="11" ry="8" fill={p.neck} stroke={p.line} strokeWidth="4.5" />
        <Rect x="86" y="76" width="28" height="6.5" rx="3.25" fill={p.line} />
        {coinEl}
        {face && <G>
          {mood === 'happy' && <>
            <Ellipse cx="66" cy="141" rx="8" ry="4.5" fill={p.blush} opacity="0.38" />
            <Ellipse cx="134" cy="141" rx="8" ry="4.5" fill={p.blush} opacity="0.38" />
          </>}
          <Ellipse cx="80" cy="127" rx="5" ry={6 * eye} fill={p.line} />
          <Ellipse cx="120" cy="127" rx="5" ry={6 * eye} fill={p.line} />
          <Path d={MOUTH[mood]} fill="none" stroke={p.line} strokeWidth="4.2" strokeLinecap="round" />
          {mood === 'worried' && <G transform={`translate(0 ${reduced ? 4 : 16 * sw * sw})`} opacity={reduced ? 1 : sw < 0.3 ? sw / 0.3 : 1 - (sw - 0.3) / 0.7}>
            <Path d="M150 96 q5 8 0 11 q-5 -3 0 -11z" fill={p.sweat} />
          </G>}
        </G>}
      </Svg>
    </View>
  );
}

// Round illustrated category icons (Canteen, Transport, Books, Load, Outings, Fees, Other).
export function CategoryBadge({ icon, name, size = 44 }: { icon: CategoryIcon; name: string; size?: number }) {
  const { h } = useHisaabColors();
  const [bg, fg] = h.cat[icon] ?? h.cat.letter;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      {icon === 'letter'
        ? <Text style={{ fontFamily: fonts.display, fontSize: size * 0.42, color: fg }}>{name.trim()[0]?.toUpperCase() ?? '?'}</Text>
        : <Svg width={size * 0.6} height={size * 0.6} viewBox="0 0 24 24" fill="none" stroke={fg} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">{GLYPHS[icon](fg)}</Svg>}
    </View>
  );
}

const GLYPHS: Record<Exclude<CategoryIcon, 'letter'>, (fg: string) => React.ReactNode> = {
  burger: fg => <><Path d="M4 11a8 6 0 0 1 16 0z" fill={fg} opacity={0.25} /><Path d="M4 11a8 6 0 0 1 16 0z" /><Path d="M3 14h18" strokeWidth={2.4} /><Path d="M4 17h16v1a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" /><Path d="M9 8h.01M13 7h.01" /></>,
  rickshaw: fg => <><Path d="M3 15V8a3 3 0 0 1 3-3h7l4 5h3v5" /><Path d="M3 10h9V5" /><Path d="M3 15h18" /><Circle cx="7" cy="17.5" r="2.2" fill={fg} opacity={0.3} /><Circle cx="7" cy="17.5" r="2.2" /><Circle cx="17" cy="17.5" r="2.2" fill={fg} opacity={0.3} /><Circle cx="17" cy="17.5" r="2.2" /></>,
  books: fg => <><Rect x="4" y="15" width="16" height="4" rx="1" fill={fg} opacity={0.25} /><Rect x="4" y="15" width="16" height="4" rx="1" /><Rect x="6" y="10" width="13" height="5" rx="1" /><Rect x="5" y="5" width="12" height="5" rx="1" fill={fg} opacity={0.25} /><Rect x="5" y="5" width="12" height="5" rx="1" /></>,
  phone: fg => <><Rect x="7" y="3" width="10" height="18" rx="2.5" fill={fg} opacity={0.2} /><Rect x="7" y="3" width="10" height="18" rx="2.5" /><Path d="M11 18h2" /></>,
  popcorn: fg => <><Path d="M6 10l2 11h8l2-11z" fill={fg} opacity={0.25} /><Path d="M6 10l2 11h8l2-11zM10 10l.5 11M14 10l-.5 11" /><Path d="M6 10a2.5 2.5 0 0 1 2-4 3 3 0 0 1 4-2 3 3 0 0 1 4 2 2.5 2.5 0 0 1 2 4" /></>,
  cap: fg => <><Path d="M2 9l10-5 10 5-10 5z" fill={fg} opacity={0.3} /><Path d="M2 9l10-5 10 5-10 5z" /><Path d="M6 11v5c4 3 8 3 12 0v-5M22 9v6" /></>,
  dots: fg => <><Circle cx="6" cy="12" r="1.6" fill={fg} /><Circle cx="12" cy="12" r="1.6" fill={fg} /><Circle cx="18" cy="12" r="1.6" fill={fg} /></>,
};

const GOAL_EMOJI: Record<GoalIcon, string> = { piggy: '', laptop: '💻', phone: '📱', bike: '🚲', plane: '✈️', gift: '🎁', book: '📚', star: '⭐' };

export function GoalBadge({ icon, size = 48 }: { icon: GoalIcon; size?: number }) {
  const { h, colors } = useHisaabColors();
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, borderRadius: size / 3, backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' }}>
      {icon === 'piggy'
        ? <Svg width={size * 0.78} height={size * 0.78} viewBox="0 0 40 32"><Ellipse cx="19" cy="17" rx="14" ry="11" fill={h.liquidBottom} /><Ellipse cx="33" cy="18" rx="4" ry="3.5" fill={h.liquidTop} /><Path d="M24 8l3-5 2 6z" fill={h.liquidBottom} /><Rect x="15" y="6" width="7" height="2" rx="1" fill={h.coin} /><Rect x="9" y="25" width="4" height="5" rx="2" fill={h.liquidBottom} /><Rect x="23" y="25" width="4" height="5" rx="2" fill={h.liquidBottom} /><Circle cx="27" cy="14" r="1.2" fill={h.face} /></Svg>
        : <Text style={{ fontSize: size * 0.5 }}>{GOAL_EMOJI[icon]}</Text>}
    </View>
  );
}

// Semicircle gauge: share of the cycle's money spent.
export function Gauge({ pct, label }: { pct: number; label: string }) {
  const { h } = useHisaabColors();
  const reduced = useReducedMotion();
  const shown = useTween(Math.max(0, Math.min(1, pct / 100)), reduced);
  const length = Math.PI * 90;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: '100%', aspectRatio: 2.05, maxWidth: 300, alignSelf: 'center' }}>
      <Svg width="100%" height="100%" viewBox="0 0 220 115">
        <Defs><LinearGradient id="gauge" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor={h.gaugeStart} /><Stop offset="0.55" stopColor={h.gaugeMid} /><Stop offset="1" stopColor={h.gaugeEnd} /></LinearGradient></Defs>
        <Path d="M20 105 A90 90 0 0 1 200 105" fill="none" stroke={h.gaugeTrack} strokeWidth="20" strokeLinecap="round" />
        {shown > 0.003 && <Path d="M20 105 A90 90 0 0 1 200 105" fill="none" stroke="url(#gauge)" strokeWidth="20" strokeLinecap="round" strokeDasharray={`${length * shown} ${length}`} />}
      </Svg>
    </View>
  );
}

// Dusk sky with stars and a crescent moon, for the evening report header.
export function DuskSky() {
  const { h } = useHisaabColors();
  const stars: [number, number, number][] = [[30, 30, 1.4], [70, 18, 1], [120, 40, 1.2], [180, 22, 1], [240, 55, 1.4], [300, 30, 1], [340, 60, 1.2], [210, 90, 0.9], [60, 80, 1], [150, 75, 0.8]];
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 260" preserveAspectRatio="xMidYMid slice" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
      <Defs><LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={h.dusk[0]} /><Stop offset="0.6" stopColor={h.dusk[1]} /><Stop offset="1" stopColor={h.dusk[2]} /></LinearGradient></Defs>
      <Rect x="0" y="0" width="360" height="260" fill="url(#sky)" />
      {stars.map(([x, y, r]) => <Circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={h.star} opacity={0.85} />)}
      <Path d="M300 100 m0 -26 a26 26 0 1 0 0 52 a20 26 0 1 1 0 -52z" fill={h.moon} />
    </Svg>
  );
}

// Zig-zag paper edge for the receipt.
export function PaperEdge({ flip = false, color }: { flip?: boolean; color: string }) {
  const teeth = 24, w = 240 / teeth;
  const d = `M0 ${flip ? 0 : 8} ` + Array.from({ length: teeth }, (_, i) => `L${i * w + w / 2} ${flip ? 8 : 0} L${(i + 1) * w} ${flip ? 0 : 8}`).join(' ') + (flip ? ' L240 0 Z' : ' L240 8 L0 8 Z');
  return <Svg width="100%" height={8} viewBox="0 0 240 8" preserveAspectRatio="none"><Path d={d} fill={color} /></Svg>;
}

export function DashedLine({ color }: { color: string }) {
  return <Svg width="100%" height={2}><Line x1="0" y1="1" x2="100%" y2="1" stroke={color} strokeWidth={1.5} strokeDasharray="5 4" /></Svg>;
}
