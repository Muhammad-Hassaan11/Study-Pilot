// Faithful rebuild of the real Kaivo app UI (light theme), from mobile/src/theme/tokens.ts and the
// real screens. Screens are laid out at the phone's native 412 x 880 and scaled into the PhoneFrame.
// Dummy data only: initials avatars, no real names or photos.
import React from 'react';
import { loadFont as loadDM } from '@remotion/google-fonts/DMSans';
import { loadFont as loadJakarta } from '@remotion/google-fonts/PlusJakartaSans';
import { interpolate, useCurrentFrame } from 'remotion';
import { clamp, easeOut, usePress } from './components';
import { useIn } from './ui';

const dm = loadDM('normal', { weights: ['400', '500', '600', '700'], subsets: ['latin'] });
const jk = loadJakarta('normal', { weights: ['700', '800'], subsets: ['latin'] });

// mobile/src/theme/tokens.ts (light)
export const app = {
  bg: '#FAFAF4', surface: '#FDFDF9', ink: '#091C30', secondary: '#52677A', border: '#D8E1E1',
  mint: '#DCF3E2', mintStrong: '#ADDDBE', accent: '#103747', onAccent: '#E1F8E7', muted: '#EFF2ED',
  focus: '#237760', gold: '#FFC35C', goldSoft: '#FFF1D6', danger: '#BB272E', send: '#A8B4B8',
  body: dm.fontFamily, display: jk.fontFamily,
} as const;
export const SCREEN_W = 412, SCREEN_H = 880;

/* ---------- icons (stroke, 24 grid, like the app's icon set) ---------- */
const P: Record<string, string> = {
  back: 'M15 5l-7 7 7 7', dots: '', book: 'M3 5.5C5.5 4 8.5 4 12 6c3.5-2 6.5-2 9-.5V19c-2.5-1.5-5.5-1.5-9 .5-3.5-2-6.5-2-9-.5z M12 6v13.5',
  check: 'M4 12l5 5L20 6', cap: 'M2 9l10-5 10 5-10 5z M6 11v5c3 2.5 9 2.5 12 0v-5', bell: 'M6 16V11a6 6 0 1 1 12 0v5l2 2H4z M10 20a2 2 0 0 0 4 0',
  cal: 'M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4', doc: 'M6 3h9l4 4v14H6z M14 3v5h5 M9 13h6 M9 17h6', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 2',
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z M5 11a7 7 0 0 0 14 0 M12 18v3',
  send: 'M4 12l16-8-6 16-2-7z', piggy: 'M5 11a7 6 0 0 1 13-2h2v4h-2a7 6 0 0 1-3 4v3h-3v-2h-3v2H6v-3a6 6 0 0 1-1-6z M15 9h.01', pin: 'M9 3h6 M10 3v6l-3 4h10l-3-4V3 M12 13v8',
  chart: 'M6 20V12 M12 20V6 M18 20v-9', target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z M12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2z', swap: 'M4 8h14l-3-3 M20 16H6l3 3', pdf: 'M6 3h9l4 4v14H6z M14 3v5h5 M9 16c2-4 4-6 3-8s-3 1 0 4 4 4 3 5',
  play: 'M8 5v14l11-7z', flag: 'M5 21V4 M5 4h12l-3 4 3 4H5', camera: 'M4 8h4l2-3h4l2 3h4v11H4z M12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z', share: 'M12 3v12 M7 8l5-5 5 5 M5 14v6h14v-6', users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M2 21a7 7 0 0 1 14 0 M17 11a3 3 0 1 0 0-6 M18 14a5 5 0 0 1 4 7', star: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z', link: 'M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1 M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1', heart: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z', lock: 'M6 11h12v10H6z M8 11V7a4 4 0 0 1 8 0v4', speaker: 'M4 10v4h4l5 4V6l-5 4z M16 9a4 4 0 0 1 0 6 M19 6a8 8 0 0 1 0 12', undo: 'M9 7L4 12l5 5 M4 12h11a5 5 0 0 1 0 10h-2', edit: 'M4 20h4L19 9l-4-4L4 16z', plus: 'M12 5v14 M5 12h14', chev: 'M9 6l6 6-6 6', arrow: 'M5 12h14 M13 6l6 6-6 6', sparkle: 'M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z',
};
export const Ico: React.FC<{ n: keyof typeof P | string; s?: number; c?: string; fill?: boolean; w?: number }> = ({ n, s = 20, c = app.ink, fill, w = 1.7 }) => n === 'dots'
  ? <svg width={s} height={s} viewBox="0 0 24 24">{[5, 12, 19].map((x) => <circle key={x} cx={x} cy="12" r="2" fill={c} />)}</svg>
  : <svg width={s} height={s} viewBox="0 0 24 24" fill={fill ? c : 'none'} stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round">{P[n].split(' M').map((d, i) => <path key={i} d={(i ? 'M' : '') + d} />)}</svg>;

const T: React.FC<{ s?: number; w?: number; c?: string; d?: boolean; style?: React.CSSProperties; children: React.ReactNode }> = ({ s = 14, w = 400, c = app.ink, d, style, children }) =>
  <div style={{ fontFamily: d ? app.display : app.body, fontSize: s, fontWeight: w, color: c, lineHeight: 1.35, ...style }}>{children}</div>;
export { T as AppText };

/* ---------- shell ---------- */
/** Scales a 412x880 app screen into the phone's inner box. */
// The phone has a status bar (time + notch) above the app; app content starts STATUS_H lower.
export const STATUS_H = 34;
export const AppScreen: React.FC<{ innerW: number; children: React.ReactNode }> = ({ innerW, children }) =>
  <div style={{ width: SCREEN_W, height: SCREEN_H, transform: `scale(${innerW / SCREEN_W})`, transformOrigin: '0 0', background: app.bg, position: 'relative', overflow: 'hidden', fontFamily: app.body }}>
    <div style={{ height: STATUS_H, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 26px 0' }}><T s={12} w={600}>9:41</T><T s={11} w={600}>5G ▮▮▮ 82%</T></div>
    <div style={{ position: 'absolute', top: STATUS_H, left: 0, width: SCREEN_W, height: SCREEN_H - STATUS_H, overflow: 'hidden' }}>{children}</div>
  </div>;

export const BrandBar: React.FC<{ initials: string }> = ({ initials }) => <div style={{ display: 'flex', alignItems: 'center', padding: '14px 18px 6px', gap: 10 }}>
  <KaivoMark size={34} />
  <T s={18} w={700} d style={{ flex: 1 }}>Kaivo</T>
  <div style={{ position: 'relative' }}><Ico n="bell" s={22} /><div style={{ position: 'absolute', top: 0, right: 0, width: 7, height: 7, borderRadius: 4, background: app.danger }} /></div>
  <div style={{ width: 30, height: 30, borderRadius: 15, background: app.mint, display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: 8 }}><T s={11} w={500}>{initials}</T></div>
</div>;

export const BackBar: React.FC<{ title: string; sub?: string }> = ({ title, sub }) => <div style={{ display: 'flex', alignItems: 'center', padding: '10px 14px 4px', gap: 12 }}>
  <Ico n="back" s={22} />
  <div style={{ flex: 1 }}><T s={17} w={700} d>{title}</T>{sub && <T s={11} c={app.focus}>{sub}</T>}</div>
  <Ico n="dots" s={20} />
</div>;

const TABS: readonly (readonly [string, string])[] = [['Overview', 'home'], ['My Courses', 'book'], ['AI', 'sparkle'], ['Focus', 'clock'], ['More', 'dots']];
// The real app lets students pin their own tabs (e.g. Hisaab, Activities); pass `tabs` to match a screenshot.
export const PINNED_TABS = [['Overview', 'home'], ['Hisaab', 'piggy'], ['AI', 'sparkle'], ['Activities', 'pin'], ['More', 'dots']] as const;
export const TabBar: React.FC<{ active: string; tabs?: readonly (readonly [string, string])[] }> = ({ active, tabs = TABS }) => <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 62, borderTop: `1px solid ${app.border}`, background: app.bg, display: 'flex' }}>
  {tabs.map(([name, icon]) => <div key={name} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3, background: active === name ? app.mint : 'transparent', borderRadius: 10, margin: '3px 2px' }}>
    {name === 'AI' ? <div style={{ width: 40, height: 40, borderRadius: 20, background: app.gold, marginTop: -26, border: `3px solid ${app.bg}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Ico n="sparkle" s={20} c={app.accent} fill /></div> : <Ico n={icon} s={19} fill={active === name && name === 'Overview'} />}
    <T s={8} w={active === name ? 600 : 400}>{name}</T>
  </div>)}
</div>;

export const Card: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => <div style={{ background: app.surface, border: `1px solid ${app.border}`, borderRadius: 12, padding: 12, ...style }}>{children}</div>;

export const Pill: React.FC<{ icon?: string; label: string; on?: boolean }> = ({ icon, label, on }) => <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 10px', borderRadius: 999, border: `1px solid ${app.border}`, background: on ? app.mint : app.surface }}>
  {icon && <Ico n={icon} s={13} />}<T s={10} w={500}>{label}</T>
</div>;

/* ---------- AI chat input (exactly like the real one) ---------- */
export const AiInput: React.FC<{ width: number; focusAt?: number; sendAt?: number; children?: React.ReactNode; scale?: number }> = ({ width, focusAt = 1e9, sendAt = 1e9, children, scale = 1 }) => {
  const f = useCurrentFrame();
  const focus = interpolate(f, [focusAt, focusAt + 8], [0, 1], { ...clamp, easing: easeOut });
  const typing = f >= focusAt + 6 && f < sendAt + 4;
  const press = usePress(sendAt);
  const h = 44 * scale;
  return <div style={{ display: 'flex', alignItems: 'center', gap: 8 * scale, width }}>
    <div style={{ flex: 1, height: h, borderRadius: 12 * scale, background: app.surface, border: `${1.2 * scale}px solid ${focus ? app.focus : app.border}`, boxShadow: `0 0 0 ${focus * 3 * scale}px ${app.mint}`, display: 'flex', alignItems: 'center', padding: `0 ${12 * scale}px`, overflow: 'hidden', whiteSpace: 'nowrap' }}>
      <div style={{ fontFamily: app.body, fontSize: 13 * scale, color: app.ink }}>{children}</div>
    </div>
    <div style={{ width: 34 * scale, height: 34 * scale, borderRadius: 17 * scale, background: app.gold, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Ico n="mic" s={17 * scale} /></div>
    <div style={{ width: 34 * scale, height: 34 * scale, borderRadius: 17 * scale, background: typing ? app.accent : app.send, transform: `scale(${press})`, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: f >= sendAt ? `0 0 0 ${interpolate(f, [sendAt, sendAt + 12], [0, 8 * scale], { ...clamp, easing: easeOut })}px ${app.mint}` : 'none' }}><Ico n="send" s={16 * scale} c="#fff" /></div>
  </div>;
};

/* ---------- app pieces used by scenes (each its own layer) ---------- */
export const ChatBubble: React.FC<{ at: number; me?: boolean; children: React.ReactNode }> = ({ at, me, children }) => {
  const s = useIn(at);
  return <div style={{ alignSelf: me ? 'flex-end' : 'flex-start', maxWidth: '82%', padding: '9px 12px', borderRadius: 14, borderBottomRightRadius: me ? 4 : 14, borderBottomLeftRadius: me ? 14 : 4, background: me ? app.accent : app.surface, border: me ? 'none' : `1px solid ${app.border}`, opacity: s, transform: `translateY(${(1 - s) * 12}px)` }}>
    <T s={12.5} w={500} c={me ? '#fff' : app.ink}>{children}</T>
  </div>;
};

export const DraftItem: React.FC<{ at: number; kind: string; title: string; when: string }> = ({ at, kind, title, when }) => {
  const s = useIn(at);
  return <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 10px', borderRadius: 12, background: app.surface, border: `1px solid ${app.border}`, opacity: s, transform: `translateX(${(1 - s) * 40}px)` }}>
    <div style={{ width: 30, height: 30, borderRadius: 9, background: app.mint, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Ico n={kind === 'Reminder' ? 'bell' : 'book'} s={15} /></div>
    <div style={{ flex: 1 }}><T s={12.5} w={600}>{title}</T><T s={10.5} c={app.secondary}>{kind} · {when}</T></div>
    <Ico n="check" s={16} c={app.focus} w={2.2} />
  </div>;
};

export const DarkButton: React.FC<{ at: number; clickAt: number; label: string; done: string }> = ({ at, clickAt, label, done }) => {
  const s = useIn(at), press = usePress(clickAt), f = useCurrentFrame();
  return <div style={{ height: 42, borderRadius: 10, background: app.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: s, transform: `translateY(${(1 - s) * 14}px) scale(${press})` }}>
    <T s={13} w={600} c="#fff">{f >= clickAt + 4 ? `✓  ${done}` : label}</T>
  </div>;
};

export const AppToast: React.FC<{ at: number; text: string }> = ({ at, text }) => {
  const s = useIn(at, 'bouncy');
  return <div style={{ position: 'absolute', top: 56, left: '50%', transform: `translateX(-50%) translateY(${(1 - s) * -30}px)`, opacity: s, padding: '8px 14px', borderRadius: 999, background: app.accent, whiteSpace: 'nowrap', zIndex: 5 }}><T s={12} w={600} c={app.onAccent}>✓ {text}</T></div>;
};

/** Kaivo mark (concept A · Moment K), same SVG as mobile/src/components/icon.tsx CapLogo. */
export const KaivoMark: React.FC<{ size?: number; glow?: string }> = ({ size = 34, glow }) => <svg width={size} height={size} viewBox="0 0 96 96" style={{ filter: glow ? `drop-shadow(0 0 ${size * 0.4}px ${glow})` : undefined }}>
  <rect width="96" height="96" rx="26" fill="#063E2B" />
  <path d="M32 24v48" stroke="#7BE59A" strokeWidth="10" strokeLinecap="round" />
  <path d="M38 50L62 26M44 52L64 72" stroke="#F2EFE6" strokeWidth="10" strokeLinecap="round" />
  <circle cx="68" cy="24" r="7" fill="#7BE59A" />
</svg>;
