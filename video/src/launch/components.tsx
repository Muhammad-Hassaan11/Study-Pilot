// Launch video building blocks (Phase 3). All motion is spring() or eased interpolate(), never linear.
import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { color, font, radius, springs, type } from './theme';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
const easeInOut = Easing.bezier(0.65, 0, 0.35, 1);

/* ---------- GlowBackground ---------- */
export const GlowBackground: React.FC<{ intensity?: number; x?: number; y?: number }> = ({ intensity = 1, x = 0.5, y = 0.45 }) => {
  const f = useCurrentFrame();
  const drift = Math.sin(f / 90) * 40, breathe = 1 + Math.sin(f / 60) * 0.04;
  return <AbsoluteFill style={{ background: color.bg, overflow: 'hidden' }}>
    <div style={{ position: 'absolute', width: 1500, height: 1100, left: `calc(${x * 100}% - 750px + ${drift}px)`, top: `calc(${y * 100}% - 550px)`, transform: `scale(${breathe})`, background: `radial-gradient(ellipse at center, ${color.glow} 0%, transparent 62%)`, opacity: 0.9 * intensity }} />
    <div style={{ position: 'absolute', width: 700, height: 500, left: `calc(${x * 100}% - 350px - ${drift}px)`, top: `calc(${y * 100}% - 250px)`, background: `radial-gradient(ellipse at center, ${color.accent}22 0%, transparent 65%)`, opacity: intensity }} />
    {/* subtle grain-free vignette */}
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.55) 100%)' }} />
  </AbsoluteFill>;
};

/* ---------- Camera ---------- */
// Keyframed scale/translate/tilt. Each key: frame + values; eased between keys.
export type CamKey = { at: number; scale?: number; x?: number; y?: number; rotate?: number };
export const Camera: React.FC<{ keys: CamKey[]; children: React.ReactNode; origin?: string }> = ({ keys, children, origin = '50% 50%' }) => {
  const f = useCurrentFrame();
  const at = keys.map((k) => k.at);
  const val = (p: keyof Omit<CamKey, 'at'>, d: number) => keys.length < 2 ? (keys[0]?.[p] ?? d) : interpolate(f, at, keys.map((k) => k[p] ?? d), { ...clamp, easing: easeInOut });
  return <AbsoluteFill style={{ transformOrigin: origin, transform: `translate(${val('x', 0)}px, ${val('y', 0)}px) scale(${val('scale', 1)}) rotate(${val('rotate', 0)}deg)` }}>{children}</AbsoluteFill>;
};

/* ---------- Cursor ---------- */
// Moves along a quadratic bezier arc between points with ease-out; on click it scales to 0.9 and leaves a ripple.
// For a click point, `at` is the click frame: the cursor arrives `pause` frames earlier (0.3 s) and rests.
export type CursorPoint = { at: number; x: number; y: number; click?: boolean };
export const CLICK_PAUSE = 15; // 0.5 s rest before every click (owner: longer pause)
export const Cursor: React.FC<{ path: CursorPoint[]; travel?: number; pause?: number }> = ({ path, travel = 32, pause = CLICK_PAUSE }) => {
  const f = useCurrentFrame();
  let x = path[0].x, y = path[0].y;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const arrive = b.click ? b.at - pause : b.at, t0 = arrive - travel;
    if (f >= t0) {
      const t = interpolate(f, [t0, arrive], [0, 1], { ...clamp, easing: easeOut });
      // control point lifts the arc perpendicular to the move
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y;
      const cx = mx - dy * 0.25, cy = my + dx * 0.25 - Math.hypot(dx, dy) * 0.12;
      x = (1 - t) ** 2 * a.x + 2 * (1 - t) * t * cx + t ** 2 * b.x;
      y = (1 - t) ** 2 * a.y + 2 * (1 - t) * t * cy + t ** 2 * b.y;
    }
  }
  const clicks = path.filter((p) => p.click);
  const press = clicks.reduce((m, c) => Math.max(m, interpolate(f, [c.at, c.at + 3, c.at + 9], [0, 1, 0], { ...clamp, easing: easeOut })), 0);
  const appear = interpolate(f, [path[0].at, path[0].at + 8], [0, 1], { ...clamp, easing: easeOut });
  return <AbsoluteFill style={{ pointerEvents: 'none' }}>
    {clicks.map((c, i) => {
      const k = f - c.at; if (k < 0 || k > 24) return null;
      const p = interpolate(k, [0, 24], [0, 1], { ...clamp, easing: easeOut });
      return <div key={i} style={{ position: 'absolute', left: c.x - 40, top: c.y - 40, width: 80, height: 80, borderRadius: 40, border: `3px solid ${color.accent}`, background: `${color.accent}33`, transform: `scale(${0.3 + p * 1.4})`, opacity: 1 - p }} />;
    })}
    <svg width="40" height="40" viewBox="0 0 24 24" style={{ position: 'absolute', left: x - 6, top: y - 4, opacity: appear, transform: `scale(${1 - press * 0.1})`, transformOrigin: '6px 4px', filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.45))' }}>
      <path d="M4 2 L4 20 L9 15 L12.5 22 L15.5 20.6 L12 13.8 L19 13.8 Z" fill="#fff" stroke="#07120D" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  </AbsoluteFill>;
};

/* ---------- TypeWriter ---------- */
// Characters appear at `cps` chars/second from `start`, eased so typing settles at the end; blinking caret.
export const TypeWriter: React.FC<{ text: string; start?: number; cps?: number; style?: React.CSSProperties; caret?: boolean }> = ({ text, start = 0, cps = 22, style, caret = true }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig();
  const end = start + (text.length / cps) * fps;
  const n = Math.round(interpolate(f, [start, end], [0, text.length], { ...clamp, easing: Easing.out(Easing.quad) }));
  const blink = f > end ? Math.round((Math.sin(f / 4) + 1) / 2) : 1;
  return <span style={{ fontFamily: font.family, ...style }}>{text.slice(0, n)}{caret && <span style={{ opacity: blink, color: color.accent, marginLeft: 2 }}>|</span>}</span>;
};

/* ---------- FloatingCard ---------- */
export const FloatingCard: React.FC<{ start?: number; children: React.ReactNode; width?: number; float?: boolean; style?: React.CSSProperties; delay?: number }> = ({ start = 0, children, width, float = true, style, delay = 0 }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig();
  const s = spring({ frame: f - start - delay, fps, config: springs.snappy });
  const bob = float ? Math.sin((f - start) / 40) * 6 : 0;
  return <div style={{ width, opacity: s, transform: `translateY(${(1 - s) * 40 + bob}px) scale(${0.94 + s * 0.06})`, background: color.surface, border: `1px solid ${color.line}`, borderRadius: radius.lg, padding: 24, boxShadow: `0 30px 60px rgba(0,0,0,0.45), 0 0 0 1px rgba(255,255,255,0.02) inset, 0 0 40px ${color.accent}10`, fontFamily: font.family, color: color.ink, ...style }}>{children}</div>;
};

/* ---------- PhoneFrame ---------- */
// Dark floating phone with 3D tilt (degrees) that springs in.
export const PhoneFrame: React.FC<{ width?: number; tiltX?: number; tiltY?: number; start?: number; children: React.ReactNode }> = ({ width = 420, tiltX = 0, tiltY = 0, start = 0, children }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig();
  const s = spring({ frame: f - start, fps, config: springs.soft, durationInFrames: 30 });
  const h = width * 2.1, bezel = width * 0.03, r = width * 0.14;
  return <div style={{ perspective: 2000 }}>
    <div style={{ width, height: h, borderRadius: r, padding: bezel, background: `linear-gradient(160deg, #1A231E, ${color.frame})`, boxShadow: `0 60px 120px rgba(0,0,0,0.6), 0 0 0 1.5px #26332C inset, 0 0 80px ${color.accent}14`, transform: `translateY(${(1 - s) * 80}px) rotateX(${tiltX}deg) rotateY(${tiltY}deg)`, opacity: s, transformStyle: 'preserve-3d' }}>
      <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: r - bezel, overflow: 'hidden', background: color.bg }}>
        {children}
        <div style={{ position: 'absolute', top: 12, left: '50%', width: width * 0.26, height: 24, marginLeft: -width * 0.13, borderRadius: 14, background: '#000' }} />
      </div>
    </div>
  </div>;
};

/* ---------- Caption ---------- */
// Word-by-word blur-in. One line, max 6 words by convention.
export const Caption: React.FC<{ text: string; start?: number; size?: number; stagger?: number; accentWord?: number; align?: 'left' | 'center' }> = ({ text, start = 0, size = type.title.fontSize, stagger = 4, accentWord = -1, align = 'center' }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig();
  return <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: align === 'center' ? 'center' : 'flex-start', gap: `0 ${size * 0.25}px`, fontFamily: font.family, fontSize: size, fontWeight: 700, letterSpacing: -size * 0.035, lineHeight: 1.05 }}>
    {text.split(' ').map((w, i) => {
      const s = spring({ frame: f - start - i * stagger, fps, config: springs.soft, durationInFrames: 20 });
      return <span key={i} style={{ display: 'inline-block', color: i === accentWord ? color.accent : color.ink, opacity: s, filter: `blur(${(1 - s) * 12}px)`, transform: `translateY(${(1 - s) * 18}px)` }}>{w}</span>;
    })}
  </div>;
};

/* ---------- ImageSequence ---------- */
// Plays N frames (e.g. 24 wardrobe angles) from `from` to `to` index with easing over `duration` frames.
export const ImageSequence: React.FC<{ files: string[]; start?: number; duration: number; from?: number; to?: number; style?: React.CSSProperties; easing?: (t: number) => number }> = ({ files, start = 0, duration, from = 0, to, style, easing = easeInOut }) => {
  const f = useCurrentFrame();
  const end = to ?? files.length - 1;
  const pos = interpolate(f, [start, start + duration], [from, end], { ...clamp, easing });
  const idx = ((Math.round(pos) % files.length) + files.length) % files.length;
  return <Img src={staticFile(files[idx])} style={{ objectFit: 'contain', ...style }} />;
};

/** Press reaction for any clicked element: 1 → 0.94 → 1 around the click frame. */
export const usePress = (clickAt: number) => {
  const f = useCurrentFrame();
  return interpolate(f, [clickAt - 1, clickAt + 3, clickAt + 12], [1, 0.94, 1], { ...clamp, easing: easeOut });
};
export { easeOut, easeInOut, clamp };
