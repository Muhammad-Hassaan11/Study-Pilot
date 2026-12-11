// Rebuilt Kaivo UI pieces (dummy data only). Each piece is its own layer so it can animate alone.
import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { clamp, easeOut, usePress } from './components';
import { color, font, radius, springs, type } from './theme';

const base: React.CSSProperties = { fontFamily: font.family, color: color.ink };

/** Spring-in helper: returns 0..1 from `at`. */
export const useIn = (at: number, cfg: keyof typeof springs = 'snappy') => {
  const f = useCurrentFrame(), { fps } = useVideoConfig();
  return spring({ frame: f - at, fps, config: springs[cfg] });
};

export const Logo: React.FC<{ size?: number }> = ({ size = 96 }) => <div style={{ display: 'flex', alignItems: 'center', gap: size * 0.28 }}>
  <div style={{ width: size, height: size, borderRadius: size * 0.26, background: `linear-gradient(145deg, ${color.accent}, #3CC26B)`, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 0 ${size * 0.6}px ${color.accent}55` }}>
    {/* graduation cap glyph */}
    <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24" fill="none" stroke={color.accentInk} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"><path d="M2 9l10-5 10 5-10 5z" /><path d="M6 11v5c3 2.5 9 2.5 12 0v-5" /></svg>
  </div>
  <span style={{ ...base, fontSize: size * 0.7, fontWeight: 800, letterSpacing: -size * 0.03 }}>Kaivo</span>
</div>;

/** Big input bar (hook) or in-phone input. `focusAt` lights the border. */
export const InputBar: React.FC<{ width: number; height?: number; focusAt?: number; sendAt?: number; children?: React.ReactNode; fontSize?: number }> = ({ width, height = 96, focusAt = 1e9, sendAt = 1e9, children, fontSize = 34 }) => {
  const f = useCurrentFrame();
  const focus = interpolate(f, [focusAt, focusAt + 8], [0, 1], { ...clamp, easing: easeOut });
  const press = usePress(sendAt);
  const sent = f >= sendAt;
  return <div style={{ width, height, borderRadius: height / 2, background: color.surface2, border: `1.5px solid ${focus ? color.accent : color.line}`, boxShadow: `0 0 ${focus * 40}px ${color.accent}33, 0 24px 50px rgba(0,0,0,0.45)`, display: 'flex', alignItems: 'center', padding: `0 ${height * 0.14}px 0 ${height * 0.4}px`, gap: 16 }}>
    <div style={{ ...base, flex: 1, fontSize, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden' }}>{children}</div>
    <div style={{ width: height * 0.72, height: height * 0.72, borderRadius: height, background: sent ? color.accent : `${color.accent}cc`, transform: `scale(${press})`, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: sent ? `0 0 30px ${color.accent}88` : 'none' }}>
      <svg width={height * 0.32} height={height * 0.32} viewBox="0 0 24 24" fill="none" stroke={color.accentInk} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
    </div>
  </div>;
};

/** One day of the generated week (hook fan-out). */
export const DayCard: React.FC<{ day: string; items: { t: string; s: string; hot?: boolean }[]; w?: number }> = ({ day, items, w = 220 }) => <div style={{ ...base, width: w, background: color.surface, border: `1px solid ${color.line}`, borderRadius: radius.lg, padding: 18, boxShadow: '0 30px 60px rgba(0,0,0,0.5)' }}>
  <div style={{ ...type.small, color: color.muted, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase' }}>{day}</div>
  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
    {items.map((it) => <div key={it.t} style={{ borderRadius: 12, padding: '10px 12px', background: it.hot ? `${color.accent}1f` : color.surface2, borderLeft: `3px solid ${it.hot ? color.accent : color.line}` }}>
      <div style={{ fontSize: 17, fontWeight: 700 }}>{it.t}</div>
      <div style={{ fontSize: 14, color: color.muted, marginTop: 2 }}>{it.s}</div>
    </div>)}
  </div>
</div>;

export const Chip: React.FC<{ children: React.ReactNode; size?: number; style?: React.CSSProperties }> = ({ children, size = 30, style }) => <div style={{ ...base, display: 'inline-flex', alignItems: 'center', gap: 12, padding: `${size * 0.5}px ${size * 0.9}px`, borderRadius: radius.pill, background: color.surface, border: `1px solid ${color.line}`, fontSize: size, fontWeight: 600, boxShadow: '0 20px 40px rgba(0,0,0,0.45)', whiteSpace: 'nowrap', ...style }}>{children}</div>;

/* ---- In-phone pieces (phone inner width ≈ 395 px) ---- */
export const AppHeader: React.FC<{ title: string; sub?: string }> = ({ title, sub }) => <div style={{ ...base, padding: '54px 22px 10px', display: 'flex', alignItems: 'center', gap: 12 }}>
  <div style={{ width: 38, height: 38, borderRadius: 12, background: `${color.accent}22`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: color.accent, fontWeight: 800 }}>✦</div>
  <div><div style={{ fontSize: 20, fontWeight: 800 }}>{title}</div>{sub && <div style={{ fontSize: 13, color: color.muted }}>{sub}</div>}</div>
</div>;

export const Bubble: React.FC<{ children: React.ReactNode; me?: boolean; at: number }> = ({ children, me, at }) => {
  const s = useIn(at);
  return <div style={{ ...base, alignSelf: me ? 'flex-end' : 'flex-start', maxWidth: '82%', padding: '12px 16px', borderRadius: 18, borderBottomRightRadius: me ? 6 : 18, borderBottomLeftRadius: me ? 18 : 6, background: me ? color.accent : color.surface2, color: me ? color.accentInk : color.ink, fontSize: 16, fontWeight: 600, opacity: s, transform: `translateY(${(1 - s) * 16}px) scale(${0.9 + s * 0.1})`, transformOrigin: me ? 'right bottom' : 'left bottom' }}>{children}</div>;
};

/** "Reading your timetable…" with three pulsing dots (eased). */
export const Thinking: React.FC<{ at: number; until: number; label: string }> = ({ at, until, label }) => {
  const f = useCurrentFrame();
  const vis = interpolate(f, [at, at + 6, until - 6, until], [0, 1, 1, 0], { ...clamp, easing: easeOut });
  if (vis <= 0) return null;
  return <div style={{ ...base, display: 'flex', alignItems: 'center', gap: 10, opacity: vis, fontSize: 14, color: color.muted }}>
    {[0, 1, 2].map((i) => { const p = (Math.sin((f - at) / 4 - i * 0.9) + 1) / 2; return <div key={i} style={{ width: 8, height: 8, borderRadius: 4, background: color.accent, opacity: 0.3 + p * 0.7, transform: `translateY(${-p * 4}px)` }} />; })}
    {label}
  </div>;
};

export const PlanCard: React.FC<{ at: number; day: string; title: string; sub: string; tag?: string }> = ({ at, day, title, sub, tag = 'Study block' }) => {
  const s = useIn(at);
  return <div style={{ ...base, display: 'flex', gap: 12, alignItems: 'center', padding: 14, borderRadius: 16, background: color.surface, border: `1px solid ${color.line}`, opacity: s, transform: `translateX(${(1 - s) * 60}px)` }}>
    <div style={{ width: 52, textAlign: 'center' }}><div style={{ fontSize: 12, color: color.muted, fontWeight: 700 }}>{day.split(' ')[0]}</div><div style={{ fontSize: 15, fontWeight: 800, color: color.accent }}>{day.split(' ').slice(1).join(' ')}</div></div>
    <div style={{ width: 1, alignSelf: 'stretch', background: color.line }} />
    <div style={{ flex: 1 }}><div style={{ fontSize: 16, fontWeight: 700 }}>{title}</div><div style={{ fontSize: 13, color: color.muted, marginTop: 2 }}>{tag} · {sub}</div></div>
  </div>;
};

export const PrimaryButton: React.FC<{ label: string; at: number; clickAt: number; done?: string }> = ({ label, at, clickAt, done }) => {
  const s = useIn(at), press = usePress(clickAt), f = useCurrentFrame();
  const ok = f >= clickAt + 4;
  return <div style={{ ...base, opacity: s, transform: `translateY(${(1 - s) * 20}px) scale(${press})`, height: 52, borderRadius: 26, background: color.accent, color: color.accentInk, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, fontWeight: 800, boxShadow: ok ? `0 0 40px ${color.accent}88` : `0 0 20px ${color.accent}33` }}>{ok && done ? `✓ ${done}` : label}</div>;
};

export const Toast: React.FC<{ at: number; text: string }> = ({ at, text }) => {
  const s = useIn(at, 'bouncy');
  return <div style={{ ...base, position: 'absolute', top: 58, left: '50%', transform: `translateX(-50%) translateY(${(1 - s) * -40}px)`, opacity: s, padding: '10px 18px', borderRadius: 999, background: color.accent, color: color.accentInk, fontSize: 15, fontWeight: 800, whiteSpace: 'nowrap', boxShadow: `0 10px 30px ${color.accent}55` }}>✓ {text}</div>;
};

export const Avatar: React.FC<{ initials: string; size?: number; tint?: string }> = ({ initials, size = 34, tint = color.accent }) => <div style={{ ...base, width: size, height: size, borderRadius: size / 2, background: `${tint}26`, border: `1.5px solid ${tint}66`, color: tint, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size * 0.38, fontWeight: 800 }}>{initials}</div>;
