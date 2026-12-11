import React from 'react';
import { interpolate, useCurrentFrame, useVideoConfig, spring } from 'remotion';
import { C, FONT } from './theme';

// Animated in-app screen drawn in code, used where we have no screenshot yet.
// Rows slide in one by one, a progress value fills, a "tap" highlights a row: a living screencast.
export type Row = { icon: string; title: string; sub?: string; right?: string; accent?: string };
export const MockPhone: React.FC<{ title: string; hero?: { label: string; value: string; pct?: number }; rows: Row[]; width?: number; tapRow?: number; dark?: boolean }> = ({ title, hero, rows, width = 360, tapRow = -1, dark }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig();
  const enter = spring({ frame: f, fps, config: { damping: 18 } });
  const h = width * 2.08, bg = dark ? '#0F1A15' : '#F6F8F5', card = dark ? '#18251F' : C.white, ink = dark ? C.white : C.ink;
  const pct = interpolate(f, [20, 70], [0, hero?.pct ?? 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return <div style={{ width, height: h, borderRadius: width * 0.13, background: '#0B0F0D', padding: width * 0.035, boxShadow: '0 40px 80px rgba(0,0,0,0.35)', opacity: enter, transform: `translateY(${(1 - enter) * 140}px)` }}>
    <div style={{ width: '100%', height: '100%', borderRadius: width * 0.1, overflow: 'hidden', background: bg, padding: '52px 20px', display: 'flex', flexDirection: 'column', gap: 14, fontFamily: FONT }}>
      <div style={{ fontSize: 26, fontWeight: 800, color: ink }}>{title}</div>
      {hero && <div style={{ background: C.forest, borderRadius: 22, padding: 20, color: C.white }}>
        <div style={{ fontSize: 15, opacity: 0.8 }}>{hero.label}</div>
        <div style={{ fontSize: 40, fontWeight: 900 }}>{hero.value}</div>
        {hero.pct !== undefined && <div style={{ height: 10, borderRadius: 5, background: 'rgba(255,255,255,0.2)', marginTop: 10 }}><div style={{ height: 10, borderRadius: 5, width: `${pct}%`, background: C.mint }} /></div>}
      </div>}
      {rows.map((r, i) => {
        const s = spring({ frame: f - 14 - i * 7, fps, config: { damping: 16 } });
        const tap = i === tapRow ? interpolate(f, [80, 88, 100], [0, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) : 0;
        return <div key={i} style={{ opacity: s, transform: `translateX(${(1 - s) * 80}px) scale(${1 - tap * 0.03})`, background: card, borderRadius: 18, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12, boxShadow: `0 0 0 ${tap * 4}px ${C.mint}` }}>
          <div style={{ width: 40, height: 40, borderRadius: 12, background: r.accent ?? C.mintSoft, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>{r.icon}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 17, fontWeight: 700, color: ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.title}</div>
            {r.sub && <div style={{ fontSize: 13, color: dark ? '#9DB3A8' : C.muted }}>{r.sub}</div>}
          </div>
          {r.right && <div style={{ fontSize: 15, fontWeight: 800, color: C.forest2 }}>{r.right}</div>}
        </div>;
      })}
    </div>
  </div>;
};
