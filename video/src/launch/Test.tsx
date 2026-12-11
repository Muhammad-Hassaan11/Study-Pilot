// TestComposition: every design-system component in its own 3-second (6-beat) slot.
import React from 'react';
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame, Easing } from 'remotion';
import { Camera, Caption, Cursor, FloatingCard, GlowBackground, PhoneFrame, TypeWriter } from './components';
import { color, font, type } from './theme';
import { BEAT, BPM, beat } from './timeline';

export const SLOT = beat(6); // 90 frames

const Label: React.FC<{ n: number; name: string }> = ({ n, name }) => <div style={{ position: 'absolute', top: 40, left: 56, fontFamily: font.family, color: color.muted, ...type.ui }}>
  <span style={{ color: color.accent }}>{String(n).padStart(2, '0')}</span>  {name}
</div>;

// Beat meter: a dot that flashes on every beat (checks BPM sync).
const BeatMeter: React.FC = () => {
  const f = useCurrentFrame();
  const k = f % BEAT, p = interpolate(k, [0, BEAT - 1], [1, 0], { easing: Easing.out(Easing.cubic) });
  return <div style={{ position: 'absolute', right: 56, top: 44, display: 'flex', alignItems: 'center', gap: 12, fontFamily: font.family, color: color.muted, ...type.small }}>
    {BPM} BPM · beat {Math.floor(f / BEAT) + 1}
    <div style={{ width: 16, height: 16, borderRadius: 8, background: color.accent, opacity: 0.25 + p * 0.75, transform: `scale(${1 + p * 0.5})` }} />
  </div>;
};

const Center: React.FC<{ children: React.ReactNode }> = ({ children }) => <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>{children}</AbsoluteFill>;

const slots: { name: string; el: React.ReactNode }[] = [
  { name: 'GlowBackground', el: <GlowBackground /> },
  { name: 'Caption (word blur-in)', el: <><GlowBackground /><Center><Caption text="Your student life, on autopilot." start={6} accentWord={4} /></Center></> },
  { name: 'TypeWriter', el: <><GlowBackground /><Center><div style={{ width: 900, padding: '28px 32px', borderRadius: 20, background: color.surface2, border: `1px solid ${color.line}` }}><TypeWriter text="Prepare me for my Calculus mid" start={8} style={{ ...type.body, color: color.ink }} /></div></Center></> },
  { name: 'FloatingCard', el: <><GlowBackground /><Center><div style={{ display: 'flex', gap: 28 }}>
    {['Mon 4–5 PM · Limits', 'Wed 6–7 PM · Derivatives', 'Sat 11 AM · Past papers'].map((t, i) => <FloatingCard key={t} start={beat(1)} delay={i * 5} width={380}>
      <div style={{ ...type.small, color: color.accent }}>Study block</div><div style={{ ...type.ui, marginTop: 8 }}>{t}</div>
    </FloatingCard>)}
  </div></Center></> },
  { name: 'PhoneFrame (3D tilt)', el: <><GlowBackground /><Center><PhoneFrame tiltY={-14} tiltX={6}><div style={{ padding: 60, fontFamily: font.family, color: color.ink, ...type.ui }}>Kaivo AI</div></PhoneFrame></Center></> },
  { name: 'Cursor (bezier arc + click)', el: <><GlowBackground /><Center><div style={{ padding: '22px 44px', borderRadius: 999, background: color.accent, color: color.accentInk, fontFamily: font.family, ...type.ui }}>Add all to planner</div></Center>
    <Cursor path={[{ at: 6, x: 400, y: 850 }, { at: beat(2), x: 960, y: 540, click: true }, { at: beat(4), x: 1400, y: 300 }, { at: beat(5), x: 960, y: 540, click: true }]} /></> },
  { name: 'Camera (zoom + pan + tilt)', el: <><GlowBackground /><Camera keys={[{ at: 0, scale: 1 }, { at: beat(2), scale: 1.5, x: -200, y: 60 }, { at: beat(4), scale: 1.2, x: 150, rotate: -2 }, { at: beat(6), scale: 1 }]}>
    <Center><FloatingCard width={700} float={false}><Caption text="Camera moves on beats" size={48} align="left" /></FloatingCard></Center></Camera></> },
];

export const TEST_DURATION = slots.length * SLOT;

export const TestComposition: React.FC = () => <AbsoluteFill style={{ background: color.bg }}>
  {slots.map((s, i) => <Sequence key={s.name} from={i * SLOT} durationInFrames={SLOT}>
    {s.el}<Label n={i + 1} name={s.name} />
  </Sequence>)}
  <BeatMeter />
</AbsoluteFill>;
