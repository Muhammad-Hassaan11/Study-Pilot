import React from 'react';
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing } from 'remotion';
import { C, FONT } from './theme';

// Real app screens (captured from the owner's account, 2026-11-26) with an animated mouse cursor:
// for each step the cursor glides to the target, clicks (ripple), and the next real screen fades in.
// type: dummy text typed into a field at (x,y) after the click. cards: dummy items that slide in at `at` (0..1 of height).
export type Card = { title: string; sub?: string; right?: string };
export type Step = { img: string; x?: number; y?: number; say: string; type?: string; cards?: Card[]; at?: number; toast?: string };
export const STEP = 72; // frames per step

const Cursor: React.FC<{ press: number }> = ({ press }) => <svg width="44" height="44" viewBox="0 0 24 24" style={{ transform: `scale(${1 - press * 0.15})`, filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.35))' }}>
  <path d="M4 2 L4 20 L9 15 L12.5 22 L15.5 20.6 L12 13.8 L19 13.8 Z" fill="#fff" stroke="#0E1A14" strokeWidth="1.4" strokeLinejoin="round" />
</svg>;

export const Walk: React.FC<{ steps: Step[]; width?: number }> = ({ steps, width = 380 }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig();
  const h = width * (880 / 412), bezel = 12, inner = width - bezel * 2, innerH = h - bezel * 2;
  const enter = spring({ frame: f, fps, config: { damping: 18 } });
  const i = Math.min(steps.length - 1, Math.floor(f / STEP)), k = f - i * STEP;
  const cur = steps[i], prev = steps[Math.max(0, i - 1)];
  const tx = cur.x ?? 0.5, ty = Math.min(0.97, cur.y ?? 0.5);
  const px = i ? Math.min(0.97, prev.x ?? 0.5) : 0.85, py = i ? Math.min(0.97, prev.y ?? 0.5) : 0.95;
  const m = interpolate(k, [6, 30], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic) });
  const cx = interpolate(m, [0, 1], [px, tx]) * inner, cy = interpolate(m, [0, 1], [py, ty]) * innerH;
  const hasClick = cur.x !== undefined;
  const press = hasClick ? interpolate(k, [32, 36, 42], [0, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) : 0;
  const rip = k - 34;
  const fadeIn = interpolate(k, [0, 8], [i ? 0 : 1, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const cap = interpolate(k, [2, 12], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return <div style={{ position: 'relative', opacity: enter, transform: `translateY(${(1 - enter) * 140}px)` }}>
    <div style={{ width, height: h, borderRadius: width * 0.12, background: '#0B0F0D', padding: bezel, boxShadow: '0 40px 80px rgba(0,0,0,0.35)' }}>
      <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: width * 0.1, overflow: 'hidden', background: '#F6F7F2' }}>
        {i > 0 && <Img src={staticFile('real/' + prev.img)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />}
        <Img src={staticFile('real/' + cur.img)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: fadeIn }} />
        {hasClick && rip > 0 && rip < 22 && <div style={{ position: 'absolute', left: tx * inner - 30, top: ty * innerH - 30, width: 60, height: 60, borderRadius: 30, border: `4px solid ${C.mint}`, background: 'rgba(111,220,140,0.3)', transform: `scale(${interpolate(rip, [0, 22], [0.3, 2])})`, opacity: interpolate(rip, [0, 22], [1, 0]) }} />}
        {cur.type && k > 36 && <div style={{ position: 'absolute', left: inner * 0.06, right: inner * 0.06, top: ty * innerH - 18, height: 36, borderRadius: 8, background: '#fff', border: `2px solid ${C.forest2}`, display: 'flex', alignItems: 'center', padding: '0 10px', fontFamily: FONT, fontSize: 15, color: C.ink }}>
          {cur.type.slice(0, Math.max(0, Math.floor((k - 38) * 0.9)))}<span style={{ opacity: Math.floor(k / 6) % 2 ? 1 : 0 }}>|</span>
        </div>}
        {cur.cards && <div style={{ position: 'absolute', left: inner * 0.05, right: inner * 0.05, top: (cur.at ?? 0.3) * innerH, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {cur.cards.map((c, j) => { const s = spring({ frame: k - 10 - j * 6, fps, config: { damping: 15 } });
            return <div key={j} style={{ opacity: s, transform: `translateY(${(1 - s) * 30}px)`, background: '#fff', borderRadius: 12, padding: '10px 12px', boxShadow: '0 6px 16px rgba(6,62,43,0.15)', borderLeft: `4px solid ${C.mint}`, display: 'flex', alignItems: 'center', fontFamily: FONT }}>
              <div style={{ flex: 1 }}><div style={{ fontSize: 15, fontWeight: 700, color: C.ink }}>{c.title}</div>{c.sub && <div style={{ fontSize: 12, color: C.muted }}>{c.sub}</div>}</div>
              {c.right && <div style={{ fontSize: 14, fontWeight: 800, color: C.forest2 }}>{c.right}</div>}
            </div>; })}
        </div>}
        {cur.toast && k > 14 && <div style={{ position: 'absolute', left: '50%', top: innerH * 0.06, transform: `translateX(-50%) translateY(${interpolate(k, [14, 22], [-20, 0], { extrapolateRight: 'clamp' })}px)`, background: C.forest, color: '#fff', borderRadius: 999, padding: '8px 16px', fontFamily: FONT, fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap' }}>✓ {cur.toast}</div>}
        {hasClick && <div style={{ position: 'absolute', left: cx - 6, top: cy - 4 }}><Cursor press={press} /></div>}
      </div>
    </div>
    {/* step caption */}
    <div style={{ position: 'absolute', left: -40, right: -40, bottom: -36, display: 'flex', justifyContent: 'center', opacity: cap, transform: `translateY(${(1 - cap) * 16}px)` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, background: C.forest, color: C.white, borderRadius: 999, padding: '12px 22px 12px 12px', fontFamily: FONT, fontSize: 24, fontWeight: 700, boxShadow: '0 12px 30px rgba(0,0,0,0.25)' }}>
        <span style={{ width: 36, height: 36, borderRadius: 18, background: C.mint, color: C.forest, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900 }}>{i + 1}</span>
        {cur.say}
      </div>
    </div>
  </div>;
};
