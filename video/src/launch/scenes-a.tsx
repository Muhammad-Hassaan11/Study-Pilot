// Batch A (v2, owner feedback 2026-11-27): screens rebuilt to match the real Kaivo app (light theme,
// DM Sans, real layouts) with dummy data; every click has a numbered step caption. Frames are scene-local.
import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { Camera, Caption, Cursor, GlowBackground, PhoneFrame, TypeWriter, clamp, easeInOut, easeOut } from './components';
import { AiInput, AppScreen, AppText as Tx, AppToast, BackBar, BrandBar, Card, ChatBubble, DarkButton, DraftItem, Ico, KaivoMark, Pill, SCREEN_W, STATUS_H, TabBar, app } from './app';
import { color, font } from './theme';
import { beat } from './timeline';
import { Chip, Thinking, useIn } from './ui';

const PROMPT = 'Prepare me for my Calculus mid';

/* ---------- numbered step caption (one at a time) ---------- */
export type StepCue = { at: number; text: string };
export const Steps: React.FC<{ cues: StepCue[] }> = ({ cues }) => {
  const f = useCurrentFrame();
  const i = cues.reduce((k, c, j) => (f >= c.at ? j : k), 0);
  const c = cues[i], s = useIn(c.at);
  return <div style={{ display: 'flex', alignItems: 'center', gap: 16, opacity: s, transform: `translateY(${(1 - s) * 18}px)` }}>
    <div style={{ width: 64, height: 64, borderRadius: 32, background: color.accent, color: color.accentInk, fontFamily: font.family, fontSize: 30, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{i + 1}</div>
    <div style={{ fontFamily: font.family, fontSize: 46, fontWeight: 700, color: color.ink, letterSpacing: -1 }}>{c.text}</div>
  </div>;
};

/* ---------- logo exactly like the app's ---------- */
const AppLogo: React.FC<{ size?: number }> = ({ size = 110 }) => <div style={{ display: 'flex', alignItems: 'center', gap: size * 0.26 }}>
  <KaivoMark size={size} glow={`${color.accent}55`} />
  <span style={{ fontFamily: app.display, fontSize: size * 0.66, fontWeight: 700, color: color.ink, letterSpacing: -2 }}>kaivo</span>
</div>;

/* ======================= Scene 1: Hook (0:00–0:07) ======================= */
const WEEK = [
  { day: 'MON', items: [['Calculus I', '8:30 AM · B-12'], ['Limits revision', '4:00 PM', 1]] },
  { day: 'TUE', items: [['Data Structures', '10:00 AM · Lab 3'], ['Practice set', '7:00 PM', 1]] },
  { day: 'WED', items: [['Digital Logic', '9:00 AM · Hall A'], ['Derivatives', '6:00 PM', 1]] },
  { day: 'THU', items: [['Pakistan Studies', '11:30 AM · B-12']] },
  { day: 'FRI', items: [['Technical Writing', '2:00 PM · Hall A'], ['Integrals', '5:00 PM', 1]] },
  { day: 'SAT', items: [['Past papers', '11:00 AM', 1]] },
  { day: 'SUN', items: [['Quick revision', '8:00 PM', 1]] },
] as const;
const HOOK = { y: 400, w: 1120, focus: beat(2), send: beat(6), cards: beat(7), caption: beat(10), exit: beat(12) };
const HS = 2.3; // input scale

const DayCol: React.FC<{ day: string; items: readonly (readonly (string | number)[])[] }> = ({ day, items }) => <div style={{ width: 214, background: app.surface, border: `1px solid ${app.border}`, borderRadius: 16, padding: 14, boxShadow: '0 24px 50px rgba(0,0,0,0.45)' }}>
  <Tx s={13} w={700} c={app.secondary} style={{ letterSpacing: 1.2 }}>{day}</Tx>
  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
    {items.map(([t, s, hot]) => <div key={String(t)} style={{ padding: '8px 10px', borderRadius: 10, background: hot ? app.mint : app.muted, borderLeft: `3px solid ${hot ? app.focus : app.border}` }}>
      <Tx s={15} w={600}>{t}</Tx><Tx s={12} c={app.secondary}>{s}</Tx>
    </div>)}
  </div>
</div>;

export const Hook: React.FC = () => {
  const f = useCurrentFrame();
  const out = interpolate(f, [HOOK.exit, beat(14)], [0, 1], { ...clamp, easing: easeInOut });
  const gap = 14, rowW = WEEK.length * 214 + (WEEK.length - 1) * gap, left0 = (1920 - rowW) / 2;
  const inputLeft = (1920 - HOOK.w) / 2, sendX = inputLeft + HOOK.w - 17 * HS, h = 44 * HS;
  return <AbsoluteFill>
    <GlowBackground y={0.4} />
    <AbsoluteFill style={{ opacity: 1 - out, filter: `blur(${out * 18}px)`, transform: `scale(${1 - out * 0.35})` }}>
      <Camera origin={`50% ${HOOK.y}px`} keys={[{ at: 0, scale: 1.3 }, { at: HOOK.send + 6, scale: 1.3 }, { at: HOOK.cards + 24, scale: 1 }]}>
        <div style={{ position: 'absolute', top: 150, width: '100%' }}><Caption text="One line. Whole week." start={HOOK.caption} size={100} accentWord={3} /></div>
        <div style={{ position: 'absolute', left: inputLeft, top: HOOK.y - h / 2 }}>
          <AiInput width={HOOK.w} scale={HS} focusAt={HOOK.focus} sendAt={HOOK.send}>
            {f < HOOK.focus + 4 ? <span style={{ color: app.secondary }}>Tell me what to plan...</span> : f < HOOK.send + 2 ? <TypeWriter text={PROMPT} start={HOOK.focus + 6} cps={26} style={{ color: app.ink }} /> : <span style={{ color: app.ink }}>{PROMPT}</span>}
          </AiInput>
        </div>
        {WEEK.map((d, i) => <Fan key={d.day} i={i} at={HOOK.cards + i * 3} x={left0 + i * (214 + gap)} y={HOOK.y + 90}><DayCol day={d.day} items={d.items} /></Fan>)}
        <Cursor path={[{ at: 6, x: 1500, y: 860 }, { at: HOOK.focus, x: 640, y: HOOK.y + 4, click: true }, { at: HOOK.send, x: sendX, y: HOOK.y + 2, click: true }, { at: HOOK.cards + 20, x: 1700, y: 980 }]} />
      </Camera>
    </AbsoluteFill>
  </AbsoluteFill>;
};

const Fan: React.FC<{ i: number; at: number; x: number; y: number; children: React.ReactNode }> = ({ i, at, x, y, children }) => {
  const s = useIn(at);
  return <div style={{ position: 'absolute', left: interpolate(s, [0, 1], [853, x]), top: interpolate(s, [0, 1], [HOOK.y - 40, y]), opacity: Math.min(1, s * 1.6), transform: `rotate(${(i - 3) * 6 * (1 - s)}deg) scale(${0.5 + s * 0.5})` }}>{children}</div>;
};

/* ================= Scene 2: Problem + Reveal (0:07–0:14) ================= */
const PAINS = [
  { text: 'Timetable on paper', icon: '📄', x: 360, y: 330, at: beat(0) + 4 },
  { text: 'Deadlines lost in group chats', icon: '💬', x: 980, y: 500, at: beat(2) },
  { text: 'Plans only in your head', icon: '🧠', x: 520, y: 680, at: beat(4) },
];
const REVEAL = { scatter: beat(6), logo: beat(7), caption: beat(9), glow: beat(12) };

export const Reveal: React.FC = () => {
  const f = useCurrentFrame();
  const logoIn = useIn(REVEAL.logo, 'bouncy');
  const glow = interpolate(f, [REVEAL.glow, beat(14)], [0, 1], { ...clamp, easing: easeInOut });
  const fromBlack = interpolate(f, [0, 10], [1, 0], { ...clamp, easing: easeOut });
  return <AbsoluteFill>
    <GlowBackground intensity={0.6 + logoIn * 0.6} />
    {PAINS.map((p, i) => <Pain key={p.text} {...p} i={i} />)}
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 44 }}>
      <div style={{ opacity: logoIn, transform: `scale(${0.6 + logoIn * 0.4 + interpolate(f, [REVEAL.logo, beat(14)], [0, 0.06], { ...clamp, easing: easeOut })})` }}><AppLogo /></div>
      <Caption text="Your life, on autopilot." start={REVEAL.caption} size={84} accentWord={3} />
    </AbsoluteFill>
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ width: 400, height: 400, borderRadius: 400, background: `radial-gradient(circle, ${color.accent}55 0%, ${color.glow} 45%, ${color.bg} 75%)`, transform: `scale(${glow * 7})`, opacity: glow }} />
    </AbsoluteFill>
    <AbsoluteFill style={{ background: '#000', opacity: fromBlack }} />
  </AbsoluteFill>;
};

const Pain: React.FC<{ text: string; icon: string; x: number; y: number; at: number; i: number }> = ({ text, icon, x, y, at, i }) => {
  const f = useCurrentFrame(), s = useIn(at);
  const sc = interpolate(f, [REVEAL.scatter, REVEAL.scatter + 14], [0, 1], { ...clamp, easing: easeInOut });
  const dir = [[-1, -0.6], [1, 0], [-0.6, 1]][i];
  return <div style={{ position: 'absolute', left: x + dir[0] * sc * 500, top: y + dir[1] * sc * 300 + Math.sin((f + i * 20) / 30) * 6, opacity: s * (1 - sc), filter: `blur(${sc * 14}px)`, transform: `scale(${0.8 + s * 0.2}) rotate(${(i - 1) * 2}deg)` }}>
    <Chip size={34}><span>{icon}</span>{text}</Chip>
  </div>;
};

/* ================= Scene 3: AI Planner (0:14–0:29, 30 beats) ================= */
const PW = 440, PX = 1290 - PW / 2, PY = 84, BZ = PW * 0.03, SX = PX + BZ, SY = PY + BZ, SW = PW - BZ * 2, K = SW / SCREEN_W;
const pt = (sx: number, sy: number) => ({ x: SX + sx * K, y: SY + (sy + STATUS_H) * K }); // app screen → composition
const A = { tabAI: beat(3), toAI: beat(3) + 6, focus: beat(6), send: beat(10), think: beat(10) + 8, reply: beat(14), zoomIn: beat(13), button: beat(18), add: beat(20), zoomOut: beat(21), back: beat(23), exit: beat(28) };
const INPUT_Y = 728, BTN_Y = 498;

export const AiPlanner: React.FC = () => {
  const f = useCurrentFrame();
  const tilt = interpolate(f, [0, 36], [-12, 0], { ...clamp, easing: easeOut });
  const exit = interpolate(f, [A.exit, beat(30)], [0, 1], { ...clamp, easing: easeInOut });
  const ai = interpolate(f, [A.toAI, A.toAI + 10, A.back, A.back + 12], [0, 1, 1, 0], { ...clamp, easing: easeInOut });
  const fromGlow = interpolate(f, [0, 14], [1, 0], { ...clamp, easing: easeOut });
  return <AbsoluteFill>
    <GlowBackground x={0.66} />
    <AbsoluteFill style={{ transform: `translateX(${-exit * 1500}px)` }}>
      <div style={{ position: 'absolute', left: 130, top: 300, width: 760 }}>
        <div style={{ fontFamily: font.family, fontSize: 28, fontWeight: 800, letterSpacing: 5, color: color.accent, marginBottom: 20, opacity: useIn(beat(1)) }}>KAIVO AI</div>
        <Caption text="Plans around your classes." start={beat(1)} size={84} align="left" accentWord={3} />
        <div style={{ marginTop: 70 }}>
          <Steps cues={[
            { at: beat(1), text: 'Tap AI' },
            { at: A.tabAI + 12, text: 'Type your goal' },
            { at: A.send - 6, text: 'Send it' },
            { at: A.button - 6, text: 'Review, tap Add' },
            { at: A.back, text: "Done. It's in your week" },
          ]} />
        </div>
      </div>
      <Camera origin="1290px 330px" keys={[{ at: 0, scale: 1 }, { at: A.zoomIn, scale: 1 }, { at: A.reply + 12, scale: 1.25, y: 40 }, { at: A.zoomOut, scale: 1.25, y: 40 }, { at: A.back, scale: 1 }]}>
        <div style={{ position: 'absolute', left: PX, top: PY }}>
          <PhoneFrame width={PW} tiltY={tilt}>
            <AppScreen innerW={SW}>
              <div style={{ position: 'absolute', inset: 0, opacity: 1 - ai }}><OverviewScreen added={f >= A.back} /></div>
              <div style={{ position: 'absolute', inset: 0, opacity: ai }}><AiScreen /></div>
            </AppScreen>
          </PhoneFrame>
        </div>
        <Cursor path={[
          { at: 14, ...pt(330, 700) },
          { at: A.tabAI, ...pt(206, 800), click: true },
          { at: A.focus, ...pt(110, INPUT_Y), click: true },
          { at: A.send, ...pt(388, INPUT_Y), click: true },
          { at: A.reply + 40, ...pt(330, 330) },
          { at: A.add, ...pt(206, BTN_Y), click: true },
          { at: A.back + 30, ...pt(380, 560) },
        ]} />
      </Camera>
    </AbsoluteFill>
    <AbsoluteFill style={{ background: `radial-gradient(circle, ${color.accent}55, ${color.glow} 55%, ${color.bg})`, opacity: fromGlow }} />
  </AbsoluteFill>;
};

const AiScreen: React.FC = () => {
  const f = useCurrentFrame();
  const intro = interpolate(f, [A.send, A.send + 8], [1, 0], { ...clamp, easing: easeOut });
  return <>
    <BackBar title="Kaivo AI" sub="Your study assistant" />
    <div style={{ padding: '4px 16px' }}>
      <Tx s={12} w={600}>Tell me what to plan.</Tx>
      <div style={{ display: 'flex', gap: 6, marginTop: 10 }}><Pill icon="book" label="Classes" /><Pill icon="check" label="Tasks" /><Pill icon="cap" label="Exams" /><Pill icon="bell" label="Reminders" /></div>
    </div>
    <div style={{ position: 'absolute', top: 118, left: 16, right: 16, opacity: intro }}>
      <Card style={{ padding: 16 }}>
        <Tx s={16} w={700} d>Make a little plan.</Tx>
        <Tx s={12} c={app.secondary} style={{ marginTop: 6 }}>Add classes, tasks, exams and reminders in your own words. Clear instructions save automatically.</Tx>
      </Card>
    </div>
    <div style={{ position: 'absolute', top: 118, left: 16, right: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
      {f >= A.send && <ChatBubble me at={A.send + 2}>{PROMPT}</ChatBubble>}
      {f >= A.think && f < A.reply + 4 && <Thinking at={A.think} until={A.reply + 4} label="Reading your timetable and deadlines…" />}
      {f >= A.reply && <ChatBubble at={A.reply}>Your Calculus I mid is Wed, Dec 10 at 9:00 AM. I fit 3 study blocks around your classes and added a reminder:</ChatBubble>}
      {f >= A.reply + 6 && <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <DraftItem at={A.reply + 6} kind="Study block" title="Limits revision" when="Mon 4:00 PM · 1 hr" />
        <DraftItem at={A.reply + 6 + beat(1)} kind="Study block" title="Derivatives practice" when="Wed 6:00 PM · 1 hr" />
        <DraftItem at={A.reply + 6 + beat(2)} kind="Study block" title="Past papers" when="Sat 11:00 AM · 2 hr" />
        <DraftItem at={A.reply + 6 + beat(3)} kind="Reminder" title="Mid in 3 days" when="Sun 8:00 PM" />
      </div>}
    </div>
    {f >= A.button && <div style={{ position: 'absolute', left: 16, right: 16, top: BTN_Y - 21 }}><DarkButton at={A.button} clickAt={A.add} label="Add 4 items to planner" done="Added to planner" /></div>}
    {f >= A.add + 4 && <AppToast at={A.add + 4} text="4 items added · reminders on" />}
    <div style={{ position: 'absolute', left: 12, right: 12, top: INPUT_Y - 22 }}>
      <AiInput width={388} focusAt={A.focus} sendAt={A.send}>
        {f < A.focus + 4 || f >= A.send ? <span style={{ color: app.secondary }}>Tell me what to plan...</span> : <TypeWriter text={PROMPT} start={A.focus + 6} cps={26} style={{ color: app.ink, fontSize: 13 }} />}
      </AiInput>
      <Tx s={9} c={app.secondary} style={{ marginTop: 4 }}>Type or speak naturally</Tx>
    </div>
    <TabBar active="AI" />
  </>;
};

const ROWS = [
  { t: 'Limits revision', s: 'Mon · 4:00 PM · Study block', n: 1 },
  { t: 'Derivatives practice', s: 'Wed · 6:00 PM · Study block', n: 2 },
  { t: 'Calculus I · Mid-term', s: 'Wed, Dec 10 · 9:00 AM · Exam', n: 0 },
  { t: 'Past papers', s: 'Sat · 11:00 AM · Study block', n: 3 },
];

const OverviewScreen: React.FC<{ added: boolean }> = ({ added }) => <>
  <BrandBar initials="HA" />
  <div style={{ padding: '8px 18px 0' }}>
    <Tx s={9} w={600} c={app.focus} style={{ letterSpacing: 1.4 }}>THURSDAY, NOVEMBER 27</Tx>
    <Tx s={21} w={700} d style={{ marginTop: 2 }}>Good evening, Hamza</Tx>
    <Tx s={10.5} c={app.secondary}>1 class and 1 deadline left today</Tx>
  </div>
  <div style={{ display: 'flex', gap: 6, padding: '10px 18px' }}>
    {[['cal', '2', 'Classes today'], ['doc', added ? '4' : '1', 'Due this week'], ['clock', '0/25m', 'Focus today']].map(([i, n, l]) => <Card key={l} style={{ flex: 1, padding: 8, display: 'flex', gap: 6, alignItems: 'center' }}>
      <div style={{ width: 26, height: 26, borderRadius: 7, background: app.mint, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Ico n={i} s={14} /></div>
      <div><Tx s={13} w={700}>{n}</Tx><Tx s={8.5} c={app.secondary}>{l}</Tx></div>
    </Card>)}
  </div>
  <div style={{ margin: '0 18px', borderRadius: 14, background: app.accent, padding: 14 }}>
    <Tx s={8.5} w={600} c={app.mintStrong} style={{ letterSpacing: 1.4 }}>NEXT CLASS</Tx>
    <Tx s={17} w={700} d c="#fff" style={{ marginTop: 4 }}>MATH-101 Calculus I</Tx>
    <Tx s={10.5} c="#cfe3da">8:30 AM – 10:00 AM · Room B-12</Tx>
    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}><div style={{ background: app.mint, borderRadius: 999, padding: '6px 12px' }}><Tx s={11} w={600}>View class →</Tx></div></div>
  </div>
  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '16px 18px 6px' }}><Tx s={14} w={700} d>This week</Tx><Tx s={10} c={app.secondary}>See all ›</Tx></div>
  <div style={{ margin: '0 18px', display: 'flex', flexDirection: 'column', gap: 6 }}>
    {ROWS.filter((r) => added || r.n === 0).map((r) => <WeekRow key={r.t} {...r} />)}
  </div>
  <TabBar active="Overview" />
</>;

const WeekRow: React.FC<{ t: string; s: string; n: number }> = ({ t, s, n }) => {
  const f = useCurrentFrame();
  const appear = A.back + 10 + (n - 1) * beat(1);
  const k = useIn(n ? appear : -100);
  const glow = n ? interpolate(f, [appear, appear + 10, appear + 40], [0, 1, 0.3], { ...clamp, easing: easeOut }) : 0;
  return <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 10px', borderRadius: 12, background: n ? app.mint : app.surface, border: `1px solid ${n ? app.mintStrong : app.border}`, boxShadow: `0 0 0 ${glow * 4}px ${app.mintStrong}`, opacity: k, transform: `translateX(${(1 - k) * 30}px)` }}>
    <div style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, background: n ? app.focus : app.gold }} />
    <div style={{ flex: 1 }}><Tx s={12.5} w={600}>{t}</Tx><Tx s={10} c={app.secondary}>{s}</Tx></div>
    {n > 0 && <div style={{ background: app.accent, borderRadius: 999, padding: '2px 8px' }}><Tx s={9} w={700} c="#fff">NEW</Tx></div>}
  </div>;
};
