// Chapter: Kaivo AI (script v2 §2): text plan → saved items with Undo / Open item → voice instruction
// ("Speak your instruction" → "Stop and send" → Voice message + Check transcript) → Spoken replies → Undo → Overview.
// Never claims Urdu, deleting items, or messaging people (the AI does not do these).
import React from 'react';
import { AiInput, AppToast, BackBar, BrandBar, Ico, Pill, TabBar } from './app';
import { Abs, Card, Film, Layer, Toggle, Tx, Typed, app, beat, ease, fade, interpolate, clamp, pt, useCurrentFrame, useIn, usePress, zooms } from './shell';
import { color, font } from './theme';
import { Thinking } from './ui';

export const AI_DEMO = beat(44);
const T = {
  tabAI: beat(3), toAI: beat(3) + 6, focus: beat(5), type: beat(5) + 6, send: beat(9), think: beat(9) + 6, reply: beat(11),
  mic: beat(15), stop: beat(19), voice: beat(19) + 4, voiceReply: beat(21), speak: beat(24), undo: beat(28), home: beat(31), toHome: beat(31) + 6, side: beat(35),
};
const PROMPT = 'Prepare me for my Calculus mid';
const INPUT_Y = 728;

const Saved: React.FC<{ at: number; icon: string; title: string; when: string; undoAt?: number }> = ({ at, icon, title, when, undoAt = 1e9 }) => {
  const f = useCurrentFrame(), s = useIn(at), undone = f >= undoAt + 4, p = usePress(undoAt);
  return <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 10px', borderRadius: 12, background: undone ? app.muted : app.surface, border: `1px solid ${app.border}`, opacity: s * (undone ? 0.6 : 1), transform: `translateX(${(1 - s) * 40}px)` }}>
    <div style={{ width: 30, height: 30, borderRadius: 9, background: app.mint, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Ico n={icon} s={15} /></div>
    <div style={{ flex: 1 }}><Tx s={12.5} w={600} style={{ textDecoration: undone ? 'line-through' : 'none' }}>{title}</Tx><Tx s={10.5} c={app.secondary}>{when}</Tx></div>
    {undone ? <Tx s={10.5} w={700} c={app.secondary}>Undone</Tx> : <div style={{ display: 'flex', gap: 10 }}><Tx s={10.5} w={700} c={app.accent} style={{ transform: `scale(${p})` }}>Undo</Tx><Tx s={10.5} w={700} c={app.focus}>Open item</Tx></div>}
  </div>;
};
const Bubble: React.FC<{ at: number; me?: boolean; children: React.ReactNode }> = ({ at, me, children }) => {
  const s = useIn(at);
  return <div style={{ alignSelf: me ? 'flex-end' : 'flex-start', maxWidth: '84%', padding: '9px 12px', borderRadius: 14, borderBottomRightRadius: me ? 4 : 14, borderBottomLeftRadius: me ? 14 : 4, background: me ? app.accent : app.surface, border: me ? 'none' : `1px solid ${app.border}`, opacity: s, transform: `translateY(${(1 - s) * 12}px)` }}><Tx s={12.5} w={500} c={me ? '#fff' : app.ink}>{children}</Tx></div>;
};

const Wave: React.FC<{ at: number }> = ({ at }) => {
  const f = useCurrentFrame();
  return <div style={{ display: 'flex', alignItems: 'center', gap: 3, height: 40 }}>{Array.from({ length: 28 }, (_, i) => <div key={i} style={{ width: 4, borderRadius: 2, background: app.focus, height: 6 + Math.abs(Math.sin((f - at) / 4 + i * 0.7)) * 28 * Math.min(1, (f - at) / 10) }} />)}</div>;
};

const AiScreen: React.FC = () => {
  const f = useCurrentFrame();
  const intro = interpolate(f, [T.send, T.send + 8], [1, 0], clamp);
  const scroll = ease(f, T.voice, T.voice + 20, 0, -150);
  const rec = fade(f, T.mic + 4, T.stop);
  const speaking = f >= T.speak + 4;
  const voiceIn = useIn(T.voice), stopP = usePress(T.stop), speakP = usePress(T.speak), micP = usePress(T.mic);
  return <>
    <BackBar title="Kaivo AI" sub="Your study assistant" />
    <div style={{ padding: '4px 16px' }}><Tx s={12} w={600}>Tell me what to plan.</Tx>
      <div style={{ display: 'flex', gap: 6, marginTop: 8 }}><Pill icon="book" label="Classes" /><Pill icon="check" label="Tasks" /><Pill icon="cap" label="Exams" /><Pill icon="bell" label="Reminders" /></div></div>
    <Abs y={98}><div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 2px', borderBottom: `1px solid ${app.border}` }}>
      <Tx s={11.5} c={app.secondary}>{speaking ? '🔊 Spoken replies on' : 'Spoken replies'}</Tx><div style={{ transform: `scale(${speakP})` }}><Toggle on={speaking} /></div></div></Abs>
    <div style={{ position: 'absolute', top: 136, left: 16, right: 16, bottom: 130, overflow: 'hidden' }}>
      <div style={{ opacity: intro, position: 'absolute', inset: 0 }}><Card style={{ padding: 14 }}><Tx s={15} w={700} d>Make a little plan.</Tx><Tx s={12} c={app.secondary} style={{ marginTop: 4 }}>Add classes, tasks, exams and reminders in your own words. Speak or type.</Tx></Card></div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, transform: `translateY(${scroll}px)` }}>
        {f >= T.send && <Bubble me at={T.send + 2}>{PROMPT}</Bubble>}
        {f >= T.think && f < T.reply + 4 && <Thinking at={T.think} until={T.reply + 4} label="Reading your timetable and deadlines…" />}
        {f >= T.reply && <Bubble at={T.reply}>Your Calculus I mid is Wed, Dec 10. I added 3 study blocks around your classes and a reminder:</Bubble>}
        {f >= T.reply + 4 && <><Saved at={T.reply + 4} icon="book" title="Limits revision" when="Study block · Mon 4:00 PM" />
          <Saved at={T.reply + 10} icon="book" title="Derivatives practice" when="Study block · Wed 6:00 PM" />
          <Saved at={T.reply + 16} icon="bell" title="Mid in 3 days" when="Reminder · Sun 8:00 PM" undoAt={T.undo} /></>}
        {f >= T.voice && <div style={{ alignSelf: 'flex-end', maxWidth: '84%', padding: '9px 12px', borderRadius: 14, borderBottomRightRadius: 4, background: app.accent, opacity: voiceIn }}>
          <Tx s={10.5} w={700} c={app.mintStrong}>🎤 Voice message · 0:04</Tx><Tx s={12.5} c="#fff">Add a weekly class, Data Structures, Tuesday 10 AM, Lab 3</Tx><Tx s={10.5} w={700} c={app.gold} style={{ marginTop: 3 }}>Check transcript</Tx></div>}
        {f >= T.voiceReply && <><Bubble at={T.voiceReply}>{speaking ? '🔊 ' : ''}Done. Data Structures is now every Tuesday at 10:00 AM in Lab 3.</Bubble>
          <Saved at={T.voiceReply + 6} icon="cal" title="Data Structures" when="Weekly class · Tue 10:00 AM · Lab 3" /></>}
      </div>
    </div>
    {speaking && f < T.home && <div style={{ position: 'absolute', right: 20, top: 140, width: 44, height: 44, borderRadius: 22, background: app.mint, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${1 + Math.abs(Math.sin((f - T.speak) / 5)) * 0.15})`, zIndex: 4 }}><Ico n="speaker" s={22} /></div>}
    {rec > 0 && <div style={{ position: 'absolute', left: 0, right: 0, bottom: 62, height: 210, background: app.bg, borderTop: `1px solid ${app.border}`, opacity: rec, zIndex: 5, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
      <Tx s={14} w={700}>Speak your instruction</Tx><Wave at={T.mic + 4} /><Tx s={11} c={app.danger}>● Recording 0:0{Math.min(4, Math.floor((f - T.mic) / 30))}</Tx>
      <div style={{ padding: '10px 22px', borderRadius: 999, background: app.accent, transform: `scale(${stopP})` }}><Tx s={13} w={700} c="#fff">■  Stop and send</Tx></div>
      <Tx s={10.5} c={app.secondary}>Use text instead</Tx></div>}
    <div style={{ position: 'absolute', left: 12, right: 12, top: INPUT_Y - 22 }}>
      <AiInput width={388} focusAt={T.focus} sendAt={T.send}>{f >= T.send ? <span style={{ color: app.secondary }}>Tell me what to plan...</span> : <Typed text={PROMPT} at={T.type} ph="Tell me what to plan..." cps={20} />}</AiInput>
      <Tx s={9} c={app.secondary} style={{ marginTop: 4 }}>Type or speak naturally</Tx>
    </div>
    <div style={{ position: 'absolute', left: 341 - 17 + 0, top: INPUT_Y - 17, width: 34, height: 34, borderRadius: 17, transform: `scale(${micP})`, pointerEvents: 'none' }} />
    <TabBar active="AI" />
  </>;
};

const Overview: React.FC<{ added: boolean }> = ({ added }) => <>
  <BrandBar initials="HA" />
  <div style={{ padding: '8px 18px 0' }}><Tx s={9} w={600} c={app.focus} style={{ letterSpacing: 1.4 }}>THURSDAY, NOVEMBER 27</Tx><Tx s={21} w={700} d style={{ marginTop: 2 }}>Good evening, Hamza</Tx><Tx s={10.5} c={app.secondary}>1 class and 1 deadline left today</Tx></div>
  <div style={{ margin: '14px 18px 0', borderRadius: 14, background: app.accent, padding: 14 }}><Tx s={8.5} w={600} c={app.mintStrong} style={{ letterSpacing: 1.4 }}>NEXT CLASS</Tx><Tx s={17} w={700} d c="#fff" style={{ marginTop: 4 }}>MATH-101 Calculus I</Tx><Tx s={10.5} c="#cfe3da">Fri 8:30 AM · Room B-12</Tx></div>
  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '16px 18px 6px' }}><Tx s={14} w={700} d>This week</Tx><Tx s={10} c={app.secondary}>See all ›</Tx></div>
  <div style={{ margin: '0 18px', display: 'flex', flexDirection: 'column', gap: 6 }}>
    {[['Limits revision', 'Mon · 4:00 PM · Study block', 1], ['Data Structures', 'Tue · 10:00 AM · Lab 3 · weekly', 2], ['Calculus I · Mid-term', 'Wed, Dec 10 · 9:00 AM · Exam', 0], ['Derivatives practice', 'Wed · 6:00 PM · Study block', 3]].map(([t, s, n]) => <Row key={String(t)} t={String(t)} s={String(s)} n={Number(n)} added={added} />)}
  </div>
  <TabBar active="Overview" />
</>;
const Row: React.FC<{ t: string; s: string; n: number; added: boolean }> = ({ t, s, n, added }) => {
  const f = useCurrentFrame(), at = T.toHome + 8 + (n - 1) * 6, k = useIn(n ? at : -100);
  if (n && !added) return null;
  return <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 10px', borderRadius: 12, background: n ? app.mint : app.surface, border: `1px solid ${n ? app.mintStrong : app.border}`, opacity: k, boxShadow: `0 0 0 ${n ? interpolate(f, [at, at + 10, at + 40], [0, 4, 1], clamp) : 0}px ${app.mintStrong}` }}>
    <div style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, background: n ? app.focus : app.gold }} /><div style={{ flex: 1 }}><Tx s={12.5} w={600}>{t}</Tx><Tx s={10} c={app.secondary}>{s}</Tx></div>
    {n > 0 && <div style={{ background: app.accent, borderRadius: 999, padding: '2px 8px' }}><Tx s={9} w={700} c="#fff">NEW</Tx></div>}
  </div>;
};

const Screen: React.FC = () => {
  const f = useCurrentFrame();
  const ai = interpolate(f, [T.toAI, T.toAI + 10, T.toHome, T.toHome + 12], [0, 1, 1, 0], clamp);
  return <>
    <Overview added={f >= T.toHome} />
    <Layer o={ai}><AiScreen /></Layer>
    {f >= T.undo + 4 && f < T.home && <AppToast at={T.undo + 4} text="Undone · nothing else changed" />}
  </>;
};

const OTHER_AI = ['📷  Timetable from a photo', '📄  CV "Improve with AI"', '🎯  Job match + interview prep', '👕  Wardrobe stylist'];
const Side: React.FC = () => {
  const f = useCurrentFrame(), titleIn = useIn(T.side);
  if (f < T.side) return null;
  return <div style={{ marginTop: 36 }}><div style={{ fontFamily: font.family, fontSize: 22, fontWeight: 700, color: color.muted, letterSpacing: 2, marginBottom: 10, opacity: titleIn }}>MORE AI IN KAIVO</div>
    {OTHER_AI.map((t, i) => <SideRow key={t} t={t} at={T.side + 4 + i * 5} />)}</div>;
};
const SideRow: React.FC<{ t: string; at: number }> = ({ t, at }) => { const s = useIn(at); return <div style={{ fontFamily: font.family, fontSize: 30, fontWeight: 600, color: color.ink, marginTop: 8, opacity: s, transform: `translateX(${(1 - s) * -30}px)` }}>{t}</div>; };

export const AiFilm: React.FC<{ full?: boolean }> = ({ full = true }) => <Film full={full} demo={AI_DEMO} name="Kaivo AI" intro="Plans around your real classes." tag="KAIVO AI" headline="Type it, or just say it." accent={4}
  steps={[
    { at: 6, text: 'Tap AI' }, { at: T.focus - 6, text: 'Type your goal' }, { at: T.reply, text: 'It adds tasks, exams, reminders' },
    { at: T.mic - 8, text: 'Or just say it' }, { at: T.speak - 8, text: 'It can reply out loud' }, { at: T.undo - 8, text: 'Undo anything' }, { at: T.toHome, text: "Done. It's in your week" },
  ]}
  side={<Side />}
  cam={zooms([T.reply + 4, T.mic - 24, 330], [T.mic + 6, T.voiceReply + 14, 560])}
  cursor={[
    { at: 6, ...pt(330, 640) }, { at: T.tabAI, ...pt(206, 800), click: true }, { at: T.focus, ...pt(110, INPUT_Y), click: true }, { at: T.send, ...pt(383, INPUT_Y), click: true },
    { at: T.mic, ...pt(341, INPUT_Y), click: true }, { at: T.stop, ...pt(206, 718), click: true }, { at: T.speak, ...pt(375, 115), click: true },
    { at: T.undo, ...pt(307, 231), click: true }, { at: T.home, ...pt(45, 815), click: true }, { at: T.home + 40, ...pt(380, 560) },
  ]}
  outro="Your study assistant, by voice or text.">
  <Screen />
</Film>;
