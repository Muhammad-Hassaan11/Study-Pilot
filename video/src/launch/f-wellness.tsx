// Chapter: Wellness + Daily Journal (v3, owner screenshots 2026-11-28).
// Log workout matches the real screen: muscle-group cards (horizontal), exercise list with check circles,
// bottom bar "N exercises · Just right" with chips and Save workout. Daily Journal matches the real home:
// Today's prompt, Today's mood, search + List/Calendar, Study/Wellness/Personal, timeline list, calendar.
// Journal text is dummy (not the owner's entries).
import React from 'react';
import { AppToast, Ico, PINNED_TABS, TabBar } from './app';
import { Abs, Bar, Btn, Card, Field, Film, Header, Layer, Tx, Typed, app, beat, ease, fade, interpolate, clamp, pt, useCurrentFrame, useIn, usePress, zooms } from './shell';
import { color } from './theme';

export const WELLNESS_DEMO = beat(60);
const T = {
  log: beat(3), toLog: beat(3) + 6, chest: beat(5), bench: beat(7), fly: beat(9), scroll: beat(10), triceps: beat(12), ovh: beat(14), close: beat(16), rope: beat(18),
  save: beat(21), back: beat(21) + 6, journal: beat(25), toJournal: beat(25) + 6, mood: beat(28), prompt: beat(31), toEditor: beat(31) + 6,
  title: beat(33), titleType: beat(33) + 6, body: beat(37), bodyType: beat(37) + 6, cat: beat(42), jsave: beat(45), toList: beat(45) + 6, calendar: beat(50), toCal: beat(50) + 4,
};
const TABS = PINNED_TABS;

/* ---------------- Wellness overview ---------------- */
const Wellness: React.FC = () => {
  const f = useCurrentFrame(), done = f >= T.back;
  const ring = ease(f, T.back + 4, T.back + 28, 1 / 3, 2 / 3);
  return <>
    <Header title="Wellness" sub="Small moments count." />
    <Abs y={66}><div style={{ background: app.accent, borderRadius: 16, padding: 14, display: 'flex', alignItems: 'center', gap: 14 }}>
      <svg width="62" height="62" viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="7" /><circle cx="32" cy="32" r="26" fill="none" stroke={color.accent} strokeWidth="7" strokeLinecap="round" strokeDasharray={`${ring * 163} 163`} transform="rotate(-90 32 32)" /><text x="32" y="37" textAnchor="middle" fontFamily={app.body} fontWeight="700" fontSize="15" fill="#fff">{done ? 2 : 1}/3</text></svg>
      <div><Tx s={10.5} w={600} c={app.mintStrong} style={{ letterSpacing: 1.2 }}>WEEKLY GOAL</Tx><Tx s={16} w={700} d c="#fff">{done ? 2 : 1} of 3 active days</Tx><Tx s={11} c="#cfe3da">{done ? 'One more to hit your goal 💪' : 'A short session counts too'}</Tx></div>
    </div></Abs>
    <Abs y={164}><div style={{ display: 'flex', justifyContent: 'space-between' }}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => { const on = i === 1 || (i === 3 && done);
      return <div key={i} style={{ textAlign: 'center' }}><Tx s={10} c={app.secondary}>{d}</Tx><div style={{ width: 32, height: 32, borderRadius: 16, marginTop: 3, background: on ? app.focus : app.surface, border: `1.5px solid ${i === 3 ? app.focus : app.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: i === 3 ? `scale(${1 + interpolate(f, [T.back + 4, T.back + 10, T.back + 22], [0, 0.25, 0], clamp)})` : 'none' }}>{on && <Ico n="check" s={14} c="#fff" w={2.4} />}</div></div>; })}</div></Abs>
    <Abs y={236}><Card style={{ padding: 12 }}><Tx s={14} w={700}>How are you feeling?</Tx>
      <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>{[['😄', 'Great'], ['🙂', 'Good'], ['😐', 'Okay'], ['😔', 'Low'], ['😴', 'Tired']].map(([e, l]) => <div key={l} style={{ flex: 1, padding: '8px 0', textAlign: 'center', borderRadius: 12, background: l === 'Good' ? app.mint : app.surface, border: `1.5px solid ${l === 'Good' ? app.focus : app.border}` }}><div style={{ fontSize: 20 }}>{e}</div><Tx s={9.5} w={l === 'Good' ? 700 : 500}>{l}</Tx></div>)}</div>
      <Tx s={12} style={{ marginTop: 8 }}>📝 Slept well, ready for the gym</Tx></Card></Abs>
    <Abs y={398}><Card style={{ padding: 12, display: 'flex', alignItems: 'center', gap: 10 }}>
      <Tx s={22}>🏋️</Tx><div style={{ flex: 1 }}><Tx s={14} w={700}>{done ? 'Chest + Triceps' : 'Workout'}</Tx><Tx s={11} c={app.secondary}>{done ? '5 exercises · Just right · today' : 'Nothing logged today'}</Tx></div>
      <div style={{ width: 120 }}>{done ? <Btn label="Repeat last" light h={36} s={12} /> : <Btn label="Log workout" clickAt={T.log} h={36} s={12} />}</div></Card></Abs>
    <Abs y={470}><div style={{ display: 'flex', gap: 8 }}>
      <Card style={{ flex: 1, padding: 12 }}><Tx s={12} w={700}>🍽 Daily calories</Tx><Tx s={11} c={app.secondary}>1,450 of 2,200</Tx><div style={{ marginTop: 6 }}><Bar pct={66} /></div></Card>
      <Card style={{ flex: 1, padding: 12 }}><Tx s={12} w={700}>⏰ Workout reminder</Tx><Tx s={11} c={app.secondary}>Daily at 6:30 PM</Tx></Card></div></Abs>
    <Abs y={616}><Card style={{ padding: 14, display: 'flex', alignItems: 'center', gap: 10, background: app.mint, transform: `scale(${usePress(T.journal)})` }}><Tx s={20}>📓</Tx><Tx s={13.5} w={700} style={{ flex: 1 }}>Reflect in Daily Journal</Tx><Ico n="chev" s={18} /></Card></Abs>
  </>;
};

/* ---------------- Log workout (real layout) ---------------- */
const GROUPS = [['🏋', 'Chest'], ['🧍', 'Back'], ['🤸', 'Shoulders'], ['🏃', 'Legs'], ['💪', 'Biceps'], ['💪', 'Triceps'], ['🫃', 'Core'], ['🔥', 'Full body']] as const;
const CARD_W = 70, CARD_G = 8, SCROLL = 160;
const groupX = (i: number, scroll: number) => 16 + i * (CARD_W + CARD_G) + CARD_W / 2 - scroll;
const LIST: Record<string, string[]> = {
  Chest: ['Bench press', 'Incline press', 'Chest fly', 'Push-ups', 'Cable crossover', 'Dumbbell pullover'],
  Triceps: ['Triceps pushdown', 'Overhead extension', 'Skull crushers', 'Close-grip bench press', 'Bench dips', 'Rope pushdown'],
};
const ROW_Y = (i: number) => 298 + i * 46; // row centre
const PICKS: [string, number][] = [['Bench press', T.bench], ['Chest fly', T.fly], ['Overhead extension', T.ovh], ['Close-grip bench press', T.close], ['Rope pushdown', T.rope]];

const LogWorkout: React.FC = () => {
  const f = useCurrentFrame();
  const scroll = ease(f, T.scroll, T.triceps - 10, 0, SCROLL);
  const group = f >= T.triceps + 2 ? 'Triceps' : f >= T.chest + 2 ? 'Chest' : '';
  const picked = PICKS.filter(([, at]) => f >= at + 2).map(([n]) => n);
  const n = picked.length;
  return <>
    <div style={{ padding: '10px 16px 0', display: 'flex', alignItems: 'flex-start', gap: 12 }}><Tx s={22} style={{ marginTop: 4 }}>‹</Tx><div style={{ flex: 1 }}><Tx s={26} w={800} d>Log workout</Tx><Tx s={12.5} c={app.secondary}>Tap what you did today.</Tx></div><Tx s={14} w={500} style={{ marginTop: 10 }}>Cancel</Tx></div>
    <Abs y={78}><Field focusAt={1e9} h={44}><span style={{ color: app.secondary }}>🔍&nbsp;&nbsp;Search or add an exercise</span></Field></Abs>
    <Abs y={134}><Tx s={15} w={700} d>Muscle group</Tx></Abs>
    <div style={{ position: 'absolute', left: 0, right: 0, top: 158, height: 70, overflow: 'hidden' }}>
      <div style={{ display: 'flex', gap: CARD_G, paddingLeft: 16, transform: `translateX(${-scroll}px)` }}>{GROUPS.map(([e, g]) => <GroupCard key={g} e={e} g={g} on={g === group} at={g === 'Chest' ? T.chest : g === 'Triceps' ? T.triceps : 1e9} />)}</div>
    </div>
    <Abs y={236}><div style={{ borderRadius: 16, border: `1px solid ${app.border}`, background: app.surface, padding: '12px 10px', height: 380, overflow: 'hidden', opacity: group ? 1 : 0.4 }}>
      <Tx s={16} w={700} d style={{ paddingLeft: 6 }}>{group || 'Pick a muscle group'}</Tx>
      <div style={{ marginTop: 8 }}>{(LIST[group] ?? LIST.Chest).map((x) => <ExRow key={group + x} n={x} on={picked.includes(x)} at={PICKS.find(([p]) => p === x)?.[1] ?? 1e9} />)}</div>
    </div></Abs>
    <Abs y={630}><div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <div style={{ flex: 1, minWidth: 0 }}><Tx s={12.5}>{n} exercise{n === 1 ? '' : 's'} · Just right</Tx>
        <div style={{ display: 'flex', gap: 6, marginTop: 6, overflow: 'hidden' }}>{picked.slice(-3).map((p) => <div key={p} style={{ padding: '5px 10px', borderRadius: 999, background: app.mint, whiteSpace: 'nowrap' }}><Tx s={11}>{p.split(' ')[0]} ✕</Tx></div>)}</div></div>
      <div style={{ width: 132, height: 48, borderRadius: 16, background: n ? app.accent : '#9AAAB0', display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${usePress(T.save)})` }}><Tx s={14} w={700} c="#fff">{f >= T.save + 4 ? '✓ Saved' : 'Save workout'}</Tx></div>
    </div></Abs>
    <TabBar active="More" tabs={TABS} />
  </>;
};
const GroupCard: React.FC<{ e: string; g: string; on: boolean; at: number }> = ({ e, g, on, at }) =>
  <div style={{ width: CARD_W, height: 64, flexShrink: 0, borderRadius: 14, border: `1.5px solid ${on ? app.accent : app.border}`, background: on ? app.mint : app.surface, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3, transform: `scale(${usePress(at)})` }}>
    <div style={{ fontSize: 20 }}>{e}</div><Tx s={10.5} w={on ? 700 : 500}>{g}</Tx></div>;
const ExRow: React.FC<{ n: string; on: boolean; at: number }> = ({ n, on, at }) =>
  <div style={{ height: 40, marginBottom: 6, borderRadius: 10, padding: '0 12px', display: 'flex', alignItems: 'center', background: on ? app.mint : 'transparent', borderBottom: on ? 'none' : `1px solid ${app.border}`, transform: `scale(${usePress(at)})` }}>
    <Tx s={14} style={{ flex: 1 }}>{n}</Tx>
    <div style={{ width: 24, height: 24, borderRadius: 12, border: `2px solid ${on ? app.accent : app.secondary}`, background: on ? app.accent : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{on && <Ico n="check" s={13} c="#fff" w={2.6} />}</div>
  </div>;

/* ---------------- Daily Journal (real layout) ---------------- */
const MOODS = ['😄', '🙂', '😐', '🙁', '😴'];
const MOOD_X = [188, 230, 272, 314, 356], MOOD_Y = 186;
const JHeader: React.FC = () => <div style={{ padding: '10px 16px 0', display: 'flex', alignItems: 'flex-start', gap: 12 }}><Tx s={22} style={{ marginTop: 4 }}>‹</Tx><div style={{ flex: 1 }}><Tx s={26} w={800} d>Daily Journal</Tx><Tx s={12.5} c={app.secondary}>Your day, in your words.</Tx></div><Tx s={12.5} c={app.secondary} style={{ marginTop: 10 }}>🔒 Private</Tx></div>;
const CatChips: React.FC<{ on?: string; at?: number }> = ({ on, at = 1e9 }) => <div style={{ display: 'flex', gap: 8 }}>{[['🎓', 'Study'], ['💪', 'Wellness'], ['❤️', 'Personal']].map(([e, c]) => <CatChip key={c} e={e} c={c} on={c === on} at={c === 'Wellness' ? at : 1e9} />)}</div>;
const CatChip: React.FC<{ e: string; c: string; on: boolean; at: number }> = ({ e, c, on, at }) => <div style={{ padding: '8px 14px', borderRadius: 999, border: `1.5px solid ${on ? app.accent : app.border}`, background: on ? app.mint : app.surface, transform: `scale(${usePress(at)})` }}><Tx s={12.5} w={on ? 700 : 500}>{e} {c}</Tx></div>;

const JournalHome: React.FC = () => {
  const f = useCurrentFrame();
  const mood = f >= T.mood + 2, saved = f >= T.toList, cal = f >= T.toCal;
  const s = useIn(T.toList + 8), promptP = usePress(T.prompt), calP = usePress(T.calendar);
  return <>
    <JHeader />
    <Abs y={78}><div style={{ padding: 12, borderRadius: 16, background: app.goldSoft, border: `1px solid ${app.gold}`, display: 'flex', alignItems: 'center', gap: 12, transform: `scale(${promptP})` }}>
      <div style={{ width: 44, height: 44, borderRadius: 22, background: app.accent, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Ico n="edit" s={20} c="#fff" /></div>
      <div style={{ flex: 1 }}><Tx s={11} c={app.secondary}>Today's prompt</Tx><Tx s={13} w={700}>{saved ? 'Entry written for today ✓' : 'What do you want to remember about today?'}</Tx><Tx s={11} c={app.secondary}>{saved ? 'Tap to keep writing' : "Tap to write today's entry"}</Tx></div><Tx s={16}>›</Tx></div></Abs>
    <Abs y={MOOD_Y - 20}><div style={{ display: 'flex', alignItems: 'center' }}><Tx s={13.5} w={600} style={{ flex: 1 }}>Today's mood</Tx></div></Abs>
    {MOODS.map((m, i) => <MoodCircle key={m} m={m} x={MOOD_X[i]} on={mood && i === 0} at={i === 0 ? T.mood : 1e9} />)}
    <Abs y={218}><div style={{ display: 'flex', gap: 8 }}>
      <div style={{ flex: 1, height: 40, borderRadius: 20, border: `1px solid ${app.border}`, background: app.surface, display: 'flex', alignItems: 'center', padding: '0 14px' }}><Tx s={13} c={app.secondary}>🔍  Search journal…</Tx></div>
      <div style={{ display: 'flex', borderRadius: 20, background: app.muted, padding: 3 }}>{['List', 'Calendar'].map((t) => { const on = (t === 'Calendar') === cal;
        return <div key={t} style={{ padding: '8px 14px', borderRadius: 17, background: on ? app.accent : 'transparent', transform: t === 'Calendar' ? `scale(${calP})` : 'none' }}><Tx s={12.5} w={600} c={on ? '#fff' : app.ink}>{t}</Tx></div>; })}</div>
    </div></Abs>
    <Abs y={270}><CatChips /></Abs>
    <div style={{ position: 'absolute', top: 320, left: 16, right: 16, opacity: 1 - fade(f, T.toCal) }}>
      <TimelineMonth label="November" />
      {saved && <div style={{ opacity: s, transform: `translateY(${(1 - s) * 18}px)` }}><Entry icon="💪" tint="#FFF1D6" date="Thu 27 Nov" mood="😄" title="Chest and triceps day" text="Five exercises, felt strong. Library after, 2 hours of Calculus." tags="# Gym · 1 min read" glow={interpolate(f, [T.toList + 8, T.toList + 40], [1, 0.2], clamp)} /></div>}
      <Entry icon="🎓" tint="#DCF3E2" date="Tue 25 Nov" mood="🙂" title="Project demo went well" text="Our FYP demo worked on the first try." tags="🎓 Software engineering · # Study" />
      {!saved && <Entry icon="❤️" tint="#EDE3F7" date="Sun 23 Nov" mood="😐" title="Family dinner" text="Long day, but good to be home." tags="# Personal" />}
    </div>
    {f >= T.toCal && <div style={{ position: 'absolute', top: 320, left: 16, right: 16, opacity: fade(f, T.toCal) }}><Calendar /></div>}
    <div style={{ position: 'absolute', right: 18, bottom: 78, width: 52, height: 52, borderRadius: 26, background: app.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 18px rgba(0,0,0,0.2)', zIndex: 3 }}><Ico n="plus" s={24} c="#fff" w={2.2} /></div>
    <TabBar active="More" tabs={TABS} />
  </>;
};
const MoodCircle: React.FC<{ m: string; x: number; on: boolean; at: number }> = ({ m, x, on, at }) => <div style={{ position: 'absolute', left: x - 19, top: MOOD_Y - 19, width: 38, height: 38, borderRadius: 19, border: `1.5px solid ${on ? app.accent : app.border}`, background: on ? app.mint : app.surface, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, transform: `scale(${usePress(at) * (on ? 1.08 : 1)})` }}>{m}</div>;
const TimelineMonth: React.FC<{ label: string }> = ({ label }) => <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}><div style={{ width: 12, height: 12, borderRadius: 6, border: `2px solid ${app.border}` }} /><Tx s={13} w={600} c={app.secondary}>{label}</Tx><div style={{ flex: 1, height: 1, background: app.border }} /></div>;
const Entry: React.FC<{ icon: string; tint: string; date: string; mood: string; title: string; text: string; tags: string; glow?: number }> = ({ icon, tint, date, mood, title, text, tags, glow = 0 }) =>
  <div style={{ display: 'flex', gap: 10, marginBottom: 10 }}>
    <div style={{ width: 32, display: 'flex', flexDirection: 'column', alignItems: 'center' }}><div style={{ width: 30, height: 30, borderRadius: 15, background: tint, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}>{icon}</div><div style={{ flex: 1, width: 2, background: app.mintStrong }} /></div>
    <div style={{ flex: 1, padding: 12, borderRadius: 16, border: `1px solid ${glow ? app.focus : app.border}`, background: app.surface, boxShadow: `0 0 0 ${glow * 4}px ${app.mint}` }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}><Tx s={11.5} c={app.secondary}>{date}</Tx><Tx s={14}>{mood}  <span style={{ color: app.secondary }}>⋮</span></Tx></div>
      <Tx s={15} w={700} d style={{ marginTop: 2 }}>{title}</Tx><Tx s={12} c={app.secondary}>{text}</Tx><Tx s={10.5} c={app.secondary} style={{ marginTop: 4 }}>{tags}</Tx></div>
  </div>;
const Calendar: React.FC = () => {
  const f = useCurrentFrame(), emo: Record<number, string> = { 2: '😄', 9: '🙂', 16: '😐', 23: '😐', 25: '🙂', 27: '😄' };
  const glow = interpolate(f, [T.toCal + 10, T.toCal + 20, T.toCal + 50], [0, 1, 0.4], clamp);
  return <div style={{ borderRadius: 16, border: `1px solid ${app.border}`, background: app.surface, padding: 12 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between' }}><Tx s={16}>‹</Tx><Tx s={15} w={700} d>November 2026</Tx><Tx s={16}>›</Tx></div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', marginTop: 8, rowGap: 6 }}>
      {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <Tx key={i} s={10.5} c={app.secondary} style={{ textAlign: 'center' }}>{d}</Tx>)}
      {Array.from({ length: 6 }, (_, i) => <div key={'e' + i} />)}
      {Array.from({ length: 30 }, (_, i) => i + 1).map((d) => <div key={d} style={{ height: 38, borderRadius: 10, textAlign: 'center', background: emo[d] ? app.mint : 'transparent', border: d === 27 ? `2px solid ${app.gold}` : 'none', boxShadow: d === 27 ? `0 0 0 ${glow * 4}px ${app.goldSoft}` : 'none' }}><Tx s={11} c={app.secondary}>{d}</Tx><div style={{ fontSize: 12, lineHeight: '14px' }}>{emo[d] ?? ''}</div></div>)}
    </div></div>;
};

const Editor: React.FC = () => {
  const f = useCurrentFrame();
  return <>
    <JHeader />
    <Abs y={76}><div style={{ display: 'flex', justifyContent: 'space-between' }}><Tx s={12} w={600} c={app.focus}>THURSDAY, 27 NOVEMBER</Tx><Tx s={13}>😄 Great</Tx></div></Abs>
    <Abs y={104}><Tx s={11.5} c={app.secondary}>What do you want to remember about today?</Tx></Abs>
    <Abs y={126}><Field focusAt={T.title}><b><Typed text="Chest and triceps day" at={T.titleType} ph="Title (optional)" cps={20} /></b></Field></Abs>
    <Abs y={182}><Field focusAt={T.body} h={180}><Typed text="Five exercises, felt strong. Library after, 2 hours of Calculus. Sleeping early tonight." at={T.bodyType} ph="Start anywhere. This page is yours." cps={24} /></Field></Abs>
    <Abs y={378}><Tx s={12} w={600} style={{ marginBottom: 6 }}>Category</Tx><CatChips on={f >= T.cat + 2 ? 'Wellness' : undefined} at={T.cat} /></Abs>
    <Abs y={448}><div style={{ display: 'flex', gap: 8 }}><div style={{ padding: '6px 12px', borderRadius: 999, background: app.muted }}><Tx s={11.5}># Gym</Tx></div><div style={{ padding: '6px 12px', borderRadius: 999, border: `1px dashed ${app.border}` }}><Tx s={11.5} c={app.secondary}>+ Tag</Tx></div></div></Abs>
    <Abs y={496}><div style={{ display: 'flex', gap: 14 }}><Tx s={12} c={app.secondary}>↶ Undo</Tx><Tx s={12} c={app.secondary}>↷ Redo</Tx><Tx s={12} c={app.secondary}>Draft saved</Tx></div></Abs>
    <Abs y={720}><Btn label="Save entry" clickAt={T.jsave} done="Saved" h={48} /></Abs>
  </>;
};

const Screen: React.FC = () => {
  const f = useCurrentFrame();
  return <>
    <Wellness />
    <TabBar active="More" tabs={TABS} />
    <Layer o={fade(f, T.toLog, T.back)}><LogWorkout /></Layer>
    <Layer o={fade(f, T.toJournal)}><JournalHome /></Layer>
    <Layer o={fade(f, T.toEditor, T.toList)}><Editor /></Layer>
    {f >= T.back && f < T.journal && <AppToast at={T.back} text="Workout saved · 2 of 3 days" />}
    {f >= T.mood + 4 && f < T.prompt && <AppToast at={T.mood + 4} text="Mood saved for today" />}
    {f >= T.toList && f < T.calendar && <AppToast at={T.toList} text="Entry saved · only you can see it" />}
  </>;
};

export const WellnessFilm: React.FC<{ full?: boolean }> = ({ full = true }) => <Film full={full} demo={WELLNESS_DEMO} name="Wellness" intro="Small moments count." tag="WELLNESS + JOURNAL" headline="Feel good, study better." accent={1}
  steps={[
    { at: 6, text: 'Log a workout' }, { at: T.chest - 8, text: 'Pick a muscle group' }, { at: T.bench - 6, text: 'Tap what you did' }, { at: T.save - 8, text: 'Save workout' },
    { at: T.back, text: 'Your week fills up' }, { at: T.journal - 8, text: 'Open your Daily Journal' }, { at: T.mood - 6, text: "Today's mood" },
    { at: T.prompt - 8, text: "Answer today's prompt" }, { at: T.cat - 8, text: 'Pick a category, save' }, { at: T.toList, text: 'Your timeline' }, { at: T.calendar - 6, text: 'Or see your month' },
  ]}
  cam={zooms([T.bench - 4, T.rope + 14, 420], [T.title - 4, T.cat + 10, 260])}
  cursor={[
    { at: 6, ...pt(330, 560) }, { at: T.log, ...pt(324, 428), click: true }, { at: T.chest, ...pt(groupX(0, 0), 191), click: true },
    { at: T.bench, ...pt(330, ROW_Y(0)), click: true }, { at: T.fly, ...pt(330, ROW_Y(2)), click: true }, { at: T.scroll + 4, ...pt(300, 191) },
    { at: T.triceps, ...pt(groupX(5, SCROLL), 191), click: true }, { at: T.ovh, ...pt(330, ROW_Y(1)), click: true }, { at: T.close, ...pt(330, ROW_Y(3)), click: true },
    { at: T.rope, ...pt(330, ROW_Y(5)), click: true }, { at: T.save, ...pt(330, 654), click: true }, { at: T.journal, ...pt(206, 643), click: true },
    { at: T.mood, ...pt(MOOD_X[0], MOOD_Y), click: true }, { at: T.prompt, ...pt(206, 112), click: true }, { at: T.title, ...pt(206, 148), click: true },
    { at: T.body, ...pt(206, 230), click: true }, { at: T.cat, ...pt(167, 417), click: true }, { at: T.jsave, ...pt(206, 744), click: true },
    { at: T.calendar, ...pt(356, 238), click: true }, { at: T.calendar + 40, ...pt(330, 700) },
  ]}
  outro="Look after yourself, too.">
  <Screen />
</Film>;
