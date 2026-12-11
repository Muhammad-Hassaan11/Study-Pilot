import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, FONT, SERIF } from './theme';

export const ease = Easing.bezier(0.22, 1, 0.36, 1);
export const fadeUp = (frame: number, start: number, dur = 18) => ({
  opacity: interpolate(frame, [start, start + dur], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
  transform: `translateY(${interpolate(frame, [start, start + dur], [40, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease })}px)`,
});

// Kinetic headline: words rise in one after another.
export const Words: React.FC<{ text: string; start?: number; size?: number; color?: string; serif?: boolean; weight?: number; align?: 'left' | 'center' }> = ({ text, start = 0, size = 72, color = C.ink, serif, weight = 800, align = 'left' }) => {
  const f = useCurrentFrame();
  return <div style={{ display: 'flex', flexWrap: 'wrap', gap: `0 ${size * 0.26}px`, justifyContent: align === 'center' ? 'center' : 'flex-start', fontFamily: serif ? SERIF : FONT, fontSize: size, fontWeight: weight, color, lineHeight: 1.08, letterSpacing: serif ? 0 : -1.5 }}>
    {text.split(' ').map((w, i) => <span key={i} style={{ display: 'inline-block', ...fadeUp(f, start + i * 4, 16) }}>{w}</span>)}
  </div>;
};

// Phone with a "living screencast": the screenshot scrolls/zooms, and taps ripple where the walkthrough points.
export type Tap = { at: number; x: number; y: number }; // x,y in 0..1 of the screen
export const Phone: React.FC<{ src: string; width: number; start?: number; scroll?: [number, number]; zoom?: [number, number]; taps?: Tap[]; fit?: 'cover' | 'contain'; bg?: string; tilt?: number; dur?: number }> = ({ src, width, start = 0, scroll = [0, 0], zoom = [1, 1], taps = [], fit = 'cover', bg = '#000', tilt = 0, dur = 120 }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig();
  const h = width * 2.08, r = width * 0.13, bezel = width * 0.035;
  const t = interpolate(f, [start + 10, start + dur], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic) });
  const enter = spring({ frame: f - start, fps, config: { damping: 18, mass: 0.8 } });
  return <div style={{ width, height: h, borderRadius: r, background: '#0B0F0D', padding: bezel, boxShadow: '0 40px 80px rgba(0,0,0,0.35), 0 0 0 2px #2a302d inset', transform: `translateY(${(1 - enter) * 160}px) rotate(${tilt * (1 - enter * 0.6)}deg) scale(${0.92 + enter * 0.08})`, opacity: enter }}>
    <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: r - bezel, overflow: 'hidden', background: bg }}>
      <Img src={staticFile(src)} style={{ position: 'absolute', width: '100%', height: fit === 'cover' ? 'auto' : '100%', minHeight: '100%', objectFit: fit, transformOrigin: '50% 30%', transform: `translateY(${-interpolate(t, [0, 1], scroll)}%) scale(${interpolate(t, [0, 1], zoom)})` }} />
      {taps.map((p, i) => {
        const k = f - (start + p.at);
        if (k < 0 || k > 24) return null;
        const s = interpolate(k, [0, 24], [0.3, 2.2]), o = interpolate(k, [0, 6, 24], [0, 0.9, 0]);
        return <div key={i} style={{ position: 'absolute', left: `${p.x * 100}%`, top: `${p.y * 100}%`, width: 60, height: 60, marginLeft: -30, marginTop: -30, borderRadius: 30, border: `4px solid ${C.mint}`, background: 'rgba(111,220,140,0.25)', transform: `scale(${s})`, opacity: o }} />;
      })}
      <div style={{ position: 'absolute', top: 10, left: '50%', width: width * 0.28, height: 22, marginLeft: -width * 0.14, borderRadius: 12, background: '#000' }} />
    </div>
  </div>;
};

export const Pill: React.FC<{ children: React.ReactNode; start: number; dark?: boolean }> = ({ children, start, dark }) => {
  const f = useCurrentFrame();
  return <div style={{ ...fadeUp(f, start, 14), display: 'inline-flex', alignItems: 'center', gap: 10, padding: '12px 22px', borderRadius: 999, background: dark ? 'rgba(255,255,255,0.1)' : C.white, border: `1px solid ${dark ? 'rgba(255,255,255,0.18)' : '#D9E7DE'}`, color: dark ? C.white : C.ink, fontFamily: FONT, fontSize: 28, fontWeight: 600, boxShadow: dark ? 'none' : '0 8px 24px rgba(6,62,43,0.08)' }}>{children}</div>;
};

export const Logo: React.FC<{ size?: number; light?: boolean }> = ({ size = 56, light }) => <div style={{ display: 'flex', alignItems: 'center', gap: size * 0.3 }}>
  <div style={{ width: size, height: size, borderRadius: size * 0.24, background: C.mint, color: C.forest, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FONT, fontWeight: 900, fontSize: size * 0.5 }}>SP</div>
  <span style={{ fontFamily: FONT, fontWeight: 800, fontSize: size * 0.62, color: light ? C.white : C.forest, letterSpacing: -1 }}>Kaivo</span>
</div>;

// Soft moving background blobs (subtle motion everywhere).
export const Aurora: React.FC<{ dark?: boolean }> = ({ dark }) => {
  const f = useCurrentFrame();
  const a = Math.sin(f / 50) * 60, b = Math.cos(f / 70) * 80;
  return <AbsoluteFill style={{ background: dark ? C.night : C.ivory, overflow: 'hidden' }}>
    <div style={{ position: 'absolute', width: 900, height: 900, borderRadius: 900, left: -200 + a, top: -300 + b, background: dark ? 'radial-gradient(circle, rgba(47,164,90,0.35), transparent 65%)' : 'radial-gradient(circle, rgba(111,220,140,0.35), transparent 65%)' }} />
    <div style={{ position: 'absolute', width: 800, height: 800, borderRadius: 800, right: -260 - a, bottom: -320 - b, background: dark ? 'radial-gradient(circle, rgba(111,220,140,0.18), transparent 65%)' : 'radial-gradient(circle, rgba(6,62,43,0.10), transparent 65%)' }} />
  </AbsoluteFill>;
};

// Big count-up number.
export const Count: React.FC<{ to: number; start: number; suffix?: string; size?: number; color?: string }> = ({ to, start, suffix = '', size = 120, color = C.forest }) => {
  const f = useCurrentFrame();
  const v = Math.round(interpolate(f, [start, start + 30], [0, to], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease }));
  return <span style={{ fontFamily: FONT, fontWeight: 900, fontSize: size, color, letterSpacing: -3 }}>{v}{suffix}</span>;
};
