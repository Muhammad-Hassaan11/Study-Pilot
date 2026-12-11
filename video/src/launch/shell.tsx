// Shared shell for every Kaivo feature chapter (script v2): title card → demo (headline, numbered steps,
// phone with a real-app-style screen, slow cursor, zoom) → optional outro. Plus small app widgets.
import React from 'react';
import { AbsoluteFill, interpolate, Sequence, useCurrentFrame } from 'remotion';
import { Camera, Caption, Cursor, GlowBackground, PhoneFrame, TypeWriter, clamp, easeInOut, easeOut, usePress, type CamKey, type CursorPoint } from './components';
import { AppScreen, AppText as Tx, Card, KaivoMark, SCREEN_W, STATUS_H, app } from './app';
import { Steps, type StepCue } from './scenes-a';
import { color, font } from './theme';
import { beat } from './timeline';
import { useIn } from './ui';

export const INTRO = beat(4), OUTRO = beat(6);
export const CONTENT_H = 846; // app content height below the status bar
export const SHEET_BTN_Y = CONTENT_H - 42; // centre of a sheet's bottom button

const PW = 440, PX = 1290 - PW / 2, PY = 84, BZ = PW * 0.03, SX = PX + BZ, SY = PY + BZ, SW = PW - BZ * 2, K = SW / SCREEN_W;
/** App-screen point (412-wide layout, below the status bar) → composition point. */
export const pt = (sx: number, sy: number) => ({ x: SX + sx * K, y: SY + (sy + STATUS_H) * K });
/** Zoom 1.3x on an app-screen y between frames a and b. */
export const zoom = (a: number, b: number, focusY = 330): CamKey[] => {
  const y = Math.max(-200, Math.min(80, 330 - focusY));
  return [{ at: 0, scale: 1 }, { at: a, scale: 1 }, { at: a + 20, scale: 1.3, y }, { at: b, scale: 1.3, y }, { at: b + 20, scale: 1 }];
};
/** Several zoom windows in one camera track. */
export const zooms = (...w: [number, number, number][]): CamKey[] => {
  const keys: CamKey[] = [{ at: 0, scale: 1 }];
  for (const [a0, b, fy] of w) {
    const a = Math.max(a0, keys[keys.length - 1].at + 1); // windows must not overlap (interpolate needs increasing frames)
    if (b <= a + 20) continue;
    const y = Math.max(-200, Math.min(80, 330 - fy)); keys.push({ at: a, scale: 1 }, { at: a + 20, scale: 1.3, y }, { at: b, scale: 1.3, y }, { at: b + 20, scale: 1 });
  }
  return keys;
};

const Intro: React.FC<{ name: string; line: string }> = ({ name, line }) => {
  const f = useCurrentFrame(), s = useIn(4, 'bouncy');
  const out = interpolate(f, [INTRO - 12, INTRO], [1, 0], { ...clamp, easing: easeInOut });
  return <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 30, opacity: out, filter: `blur(${(1 - out) * 10}px)` }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 26, transform: `scale(${0.7 + s * 0.3})`, opacity: s }}>
      <KaivoMark size={110} glow={`${color.accent}55`} />
      <span style={{ fontFamily: app.display, fontWeight: 800, fontSize: 96, color: color.ink, letterSpacing: -3 }}>{name}</span>
    </div>
    <Caption text={line} start={14} size={52} />
  </AbsoluteFill>;
};

export const Outro: React.FC<{ line: string }> = ({ line }) => {
  const s = useIn(0, 'bouncy'), b = useIn(24);
  return <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 34 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 24, transform: `scale(${0.7 + s * 0.3})`, opacity: s }}>
      <KaivoMark size={100} glow={`${color.accent}66`} /><span style={{ fontFamily: app.display, fontWeight: 800, fontSize: 92, color: color.ink, letterSpacing: -3 }}>kaivo</span>
    </div>
    <Caption text={line} start={8} size={56} accentWord={-1} />
    <div style={{ display: 'flex', gap: 18, opacity: b }}>
      <div style={{ padding: '16px 30px', borderRadius: 999, border: `1.5px solid ${color.line}`, fontFamily: font.family, fontSize: 28, fontWeight: 600, color: color.muted }}>Coming soon</div>
      <div style={{ padding: '16px 30px', borderRadius: 999, background: color.accent, fontFamily: font.family, fontSize: 28, fontWeight: 800, color: color.accentInk }}>Join the waitlist</div>
    </div>
  </AbsoluteFill>;
};

export type FilmProps = { full?: boolean; demo: number; name: string; intro: string; tag: string; headline: string; accent: number; steps: StepCue[]; cam: CamKey[]; cursor: CursorPoint[]; outro: string; side?: React.ReactNode; children: React.ReactNode };
export const filmLen = (demo: number, full = true) => INTRO + demo + (full ? OUTRO : 0);

export const Film: React.FC<FilmProps> = ({ full = true, demo, name, intro, outro, ...rest }) => <AbsoluteFill>
  <GlowBackground x={0.6} />
  <Sequence durationInFrames={INTRO}><Intro name={name} line={intro} /></Sequence>
  <Sequence from={INTRO} durationInFrames={demo}><Demo demo={demo} {...rest} /></Sequence>
  {full && <Sequence from={INTRO + demo}><Outro line={outro} /></Sequence>}
</AbsoluteFill>;

const Demo: React.FC<Omit<FilmProps, 'name' | 'intro' | 'outro' | 'full'>> = ({ demo, tag, headline, accent, steps, cam, cursor, side, children }) => {
  const f = useCurrentFrame();
  const tilt = interpolate(f, [0, 36], [-12, 0], { ...clamp, easing: easeOut });
  const out = interpolate(f, [demo - 14, demo], [0, 1], { ...clamp, easing: easeInOut });
  const tagIn = useIn(6);
  return <AbsoluteFill style={{ opacity: 1 - out, transform: `scale(${1 - out * 0.08})` }}>
    <div style={{ position: 'absolute', left: 130, top: 270, width: 740 }}>
      <div style={{ fontFamily: font.family, fontSize: 28, fontWeight: 800, letterSpacing: 5, color: color.accent, marginBottom: 20, opacity: tagIn }}>{tag}</div>
      <Caption text={headline} start={6} size={84} align="left" accentWord={accent} />
      <div style={{ marginTop: 64 }}><Steps cues={steps} /></div>
      {side}
    </div>
    <Camera origin="1290px 330px" keys={cam}>
      <div style={{ position: 'absolute', left: PX, top: PY }}>
        <PhoneFrame width={PW} tiltY={tilt}><AppScreen innerW={SW}>{children}</AppScreen></PhoneFrame>
      </div>
      <Cursor path={cursor} />
    </Camera>
  </AbsoluteFill>;
};

/* ---------------- widgets ---------------- */
export const rs = (n: number) => 'Rs ' + Math.round(n).toLocaleString('en-US');
export const ease = (f: number, a: number, b: number, from: number, to: number) => interpolate(f, [a, b], [from, to], { ...clamp, easing: easeOut });
/** 0→1 at a; with b: back to 0 after b. */
export const fade = (f: number, a: number, b?: number) => b === undefined ? ease(f, a, a + 10, 0, 1) : interpolate(f, [a, a + 10, b, b + 10], [0, 1, 1, 0], { ...clamp, easing: easeInOut });
export const Layer: React.FC<{ o: number; children: React.ReactNode }> = ({ o, children }) => o <= 0.001 ? null : <div style={{ position: 'absolute', inset: 0, opacity: o, background: app.bg }}>{children}</div>;
export const Abs: React.FC<{ x?: number; y: number; w?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ x = 16, y, w = SCREEN_W - 32, children, style }) => <div style={{ position: 'absolute', left: x, top: y, width: w, ...style }}>{children}</div>;
export const Av: React.FC<{ i: string; s?: number; tint?: string }> = ({ i, s = 26, tint = app.mint }) => <div style={{ width: s, height: s, borderRadius: s / 2, background: tint, border: `2px solid ${app.bg}`, display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: -6, flexShrink: 0 }}><Tx s={s * 0.38} w={700}>{i}</Tx></div>;

/** Dark (or light) app button with press + optional "done" state. */
export const Btn: React.FC<{ label: string; clickAt?: number; done?: string; light?: boolean; h?: number; r?: number; s?: number }> = ({ label, clickAt = 1e9, done, light, h = 44, r = 12, s = 13.5 }) => {
  const f = useCurrentFrame(), p = usePress(clickAt), ok = done && f >= clickAt + 4;
  return <div style={{ height: h, borderRadius: r, background: ok ? app.focus : light ? app.surface : app.accent, border: light ? `1px solid ${app.border}` : 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${p})`, boxShadow: f >= clickAt && f < clickAt + 16 ? `0 0 0 6px ${app.mint}` : 'none' }}>
    <Tx s={s} w={600} c={light ? app.ink : '#fff'}>{ok ? `✓  ${done}` : label}</Tx>
  </div>;
};
/** Small pill/chip that can be pressed and selected. */
export const Chip: React.FC<{ label: string; on?: boolean; pressAt?: number; s?: number; style?: React.CSSProperties }> = ({ label, on, pressAt = 1e9, s = 12, style }) =>
  <div style={{ padding: '7px 12px', borderRadius: 999, border: `1.5px solid ${on ? app.focus : app.border}`, background: on ? app.mint : app.surface, transform: `scale(${usePress(pressAt)})`, whiteSpace: 'nowrap', ...style }}><Tx s={s} w={600}>{on ? '✓ ' : ''}{label}</Tx></div>;

/** Bottom sheet that springs up at `at` and closes after `until`. */
export const Sheet: React.FC<{ at: number; until?: number; h: number; children: React.ReactNode }> = ({ at, until = 1e9, h, children }) => {
  const f = useCurrentFrame(), s = useIn(at, 'soft'), c = ease(f, until, until + 14, 0, 1);
  if (f < at) return null;
  const k = s * (1 - c);
  return <><div style={{ position: 'absolute', inset: 0, zIndex: 20, background: `rgba(9,28,48,${0.35 * k})` }} />
    <div style={{ position: 'absolute', zIndex: 21, left: 0, right: 0, bottom: 0, height: h, background: app.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, transform: `translateY(${(1 - k) * h}px)`, boxShadow: '0 -10px 30px rgba(0,0,0,0.15)', padding: '10px 16px' }}>
      <div style={{ width: 40, height: 4, borderRadius: 2, background: app.border, margin: '0 auto 12px' }} />{children}
    </div></>;
};
export const SheetBtn: React.FC<{ label: string; clickAt: number; done?: string }> = (p) => <div style={{ position: 'absolute', left: 16, right: 16, bottom: 20 }}><Btn {...p} /></div>;
export const Bar: React.FC<{ pct: number; color?: string; h?: number }> = ({ pct, color: c = app.focus, h = 8 }) => <div style={{ height: h, borderRadius: h, background: app.muted }}><div style={{ width: `${Math.max(0, Math.min(100, pct))}%`, height: h, borderRadius: h, background: c }} /></div>;
export const Field: React.FC<{ focusAt: number; children: React.ReactNode; h?: number; label?: string }> = ({ focusAt, children, h = 44, label }) => {
  const f = useCurrentFrame(), on = ease(f, focusAt, focusAt + 8, 0, 1);
  return <div>{label && <Tx s={11.5} c={app.secondary} style={{ marginBottom: 4 }}>{label}</Tx>}
    <div style={{ minHeight: h, borderRadius: 12, background: app.surface, border: `1.2px solid ${on ? app.focus : app.border}`, boxShadow: `0 0 0 ${on * 3}px ${app.mint}`, display: 'flex', alignItems: h > 50 ? 'flex-start' : 'center', padding: h > 50 ? '12px' : '0 12px', fontFamily: app.body, fontSize: 13.5, color: app.ink }}>{children}</div></div>;
};
/** Placeholder until `at`, then typewriter text (stays typed). */
export const Typed: React.FC<{ text: string; at: number; ph: string; cps?: number }> = ({ text, at, ph, cps = 18 }) => {
  const f = useCurrentFrame();
  return f < at ? <span style={{ color: app.secondary }}>{ph}</span> : <TypeWriter text={text} start={at} cps={cps} caret={f < at + (text.length / cps) * 30 + 20} style={{ fontSize: 13.5, color: app.ink }} />;
};
/** Header like the real app: back arrow, big centered or left title, optional subtitle. */
export const Header: React.FC<{ title: string; sub?: string; center?: boolean; right?: React.ReactNode }> = ({ title, sub, center, right }) => <div style={{ padding: '12px 16px 6px', position: 'relative', textAlign: center ? 'center' : 'left' }}>
  <div style={{ position: 'absolute', left: 14, top: 16 }}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={app.ink} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg></div>
  <div style={{ paddingLeft: center ? 0 : 34 }}><Tx s={center ? 24 : 21} w={800} d>{title}</Tx>{sub && <Tx s={12} c={app.secondary}>{sub}</Tx>}</div>
  {right && <div style={{ position: 'absolute', right: 14, top: 14 }}>{right}</div>}
</div>;
/** Tabs row; `active` label highlighted; `pressAt` map for click reactions. */
export const Tabs: React.FC<{ items: string[]; active: string; press?: Record<string, number> }> = ({ items, active, press = {} }) =>
  <div style={{ display: 'flex', gap: 6 }}>{items.map((t) => <TabItem key={t} t={t} on={t === active} at={press[t] ?? 1e9} />)}</div>;
const TabItem: React.FC<{ t: string; on: boolean; at: number }> = ({ t, on, at }) => <div style={{ flex: 1, padding: '8px 0', textAlign: 'center', borderRadius: 10, border: `1px solid ${app.border}`, background: on ? app.mint : app.surface, transform: `scale(${usePress(at)})` }}><Tx s={11} w={600}>{t}</Tx></div>;
export const Toggle: React.FC<{ on: boolean }> = ({ on }) => <div style={{ width: 38, height: 22, borderRadius: 11, background: on ? app.focus : app.border, position: 'relative' }}><div style={{ position: 'absolute', top: 3, left: on ? 19 : 3, width: 16, height: 16, borderRadius: 8, background: '#fff' }} /></div>;
export { Tx, Card, app, beat, useIn, usePress, interpolate, clamp, easeOut, easeInOut, useCurrentFrame };
export type { StepCue, CursorPoint, CamKey };
