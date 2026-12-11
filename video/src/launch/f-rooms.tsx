// Chapter: Project Rooms (script v2 §4): board, add task with owner, mark done, team reminders, library, chat + meeting.
// Note: the app's room "Report" is for reporting abuse, so it is not shown as a progress report.
import React from 'react';
import { AppToast, Ico, TabBar } from './app';
import { Abs, Av, Bar, Btn, Card, Chip, Field, Film, Header, Layer, Sheet, SheetBtn, Tabs, Tx, Typed, app, beat, ease, fade, interpolate, clamp, pt, useCurrentFrame, useIn, usePress, zooms } from './shell';

export const ROOMS_DEMO = beat(44);
const T = {
  open: beat(4), toRoom: beat(4) + 6, add: beat(7), field: beat(9), type: beat(9) + 6, owner: beat(12), save: beat(15),
  move: beat(18), remTab: beat(21), newRem: beat(23), remField: beat(25), remType: beat(25) + 6, remSave: beat(29),
  libTab: beat(31), chatTab: beat(35), react: beat(39),
};
const TAB_X = [61, 157, 254, 350], TAB_Y = 77;

const List: React.FC = () => <>
  <Header title="Project rooms" sub="Plan together. Everyone can contribute." />
  <Abs y={70}><Tx s={15} w={700} d>Your rooms</Tx></Abs>
  <Abs y={98}><Card style={{ padding: 14, transform: `scale(${usePress(T.open)})` }}>
    <div style={{ display: 'flex', justifyContent: 'space-between' }}><div><Tx s={15} w={700}>FYP · Campus Rideshare</Tx><Tx s={11} c={app.secondary}>Final Year Project · 4 members</Tx></div><Ico n="chev" s={18} /></div>
    <div style={{ display: 'flex', marginTop: 10, paddingLeft: 6 }}><Av i="AK" /><Av i="HA" tint={app.goldSoft} /><Av i="ZR" tint="#CFE1F2" /><Av i="BA" tint="#DED1EE" /></div>
    <Tx s={11} c={app.secondary} style={{ marginTop: 10 }}>2 of 5 tasks done</Tx><div style={{ marginTop: 4 }}><Bar pct={40} /></div>
  </Card></Abs>
  <Abs y={258}><Card style={{ padding: 14 }}><Tx s={14} w={700}>OOP Semester Project</Tx><Tx s={11} c={app.secondary}>3 members · due Dec 18</Tx></Card></Abs>
  <Abs y={346}><div style={{ display: 'flex', gap: 8 }}><div style={{ flex: 1 }}><Btn label="Join with invite" light /></div><div style={{ flex: 1 }}><Btn label="Create room" /></div></div></Abs>
</>;

type Task = { t: string; who: string; s: 'To do' | 'Doing' | 'Done'; due: string };
const StatusChip: React.FC<{ s: string; at?: number }> = ({ s, at = 1e9 }) => <div style={{ padding: '4px 10px', borderRadius: 999, background: s === 'Done' ? app.focus : s === 'Doing' ? app.goldSoft : app.muted, border: s === 'Doing' ? `1px solid ${app.gold}` : 'none', transform: `scale(${usePress(at)})` }}><Tx s={10} w={700} c={s === 'Done' ? '#fff' : app.ink}>{s === 'Done' ? '✓ Done' : s}</Tx></div>;
const TaskRow: React.FC<{ t: Task; isNew: boolean; first: boolean; moved: boolean }> = ({ t, isNew, first, moved }) => {
  const f = useCurrentFrame(), s = useIn(isNew ? T.save + 4 : -100);
  const g = isNew ? interpolate(f, [T.save + 4, T.save + 40], [1, 0.2], clamp) : first && moved ? interpolate(f, [T.move + 4, T.move + 40], [1, 0.2], clamp) : 0;
  return <Card style={{ padding: 10, display: 'flex', alignItems: 'center', gap: 10, opacity: s, transform: `translateY(${(1 - s) * 16}px)`, boxShadow: `0 0 0 ${g * 5}px ${app.mintStrong}` }}>
    <Av i={t.who} s={30} /><div style={{ flex: 1 }}><Tx s={13} w={600} style={{ textDecoration: t.s === 'Done' ? 'line-through' : 'none' }}>{t.t}</Tx><Tx s={10.5} c={app.secondary}>{t.due}</Tx></div>
    <StatusChip s={t.s} at={first ? T.move : 1e9} />
  </Card>;
};
const Board: React.FC = () => {
  const f = useCurrentFrame();
  const moved = f >= T.move + 4, added = f >= T.save + 4;
  const tasks: Task[] = [
    { t: 'Login screens', who: 'AK', s: moved ? 'Done' : 'Doing', due: 'Ayesha · due Wed' },
    { t: 'API routes', who: 'HA', s: 'Doing', due: 'Hamza · due Fri' },
    { t: 'Map screen', who: 'ZR', s: 'To do', due: 'Zainab · due Sat' },
    { t: 'Proposal document', who: 'HA', s: 'Done', due: 'Hamza · done Mon' },
    ...(added ? [{ t: 'Ride matching logic', who: 'BA', s: 'To do' as const, due: 'Bilal · due Fri' }] : []),
  ];
  const n = (s: string) => tasks.filter((t) => t.s === s).length;
  return <>
    <Abs y={106}><div style={{ padding: 12, borderRadius: 12, background: app.goldSoft, border: `1px solid ${app.gold}`, display: 'flex', justifyContent: 'space-between' }}><Tx s={12.5} w={600}>📅 Final submission · Dec 20</Tx><Tx s={11} w={700} c="#A86A00">23 days left</Tx></div></Abs>
    <Abs y={160}><div style={{ display: 'flex', gap: 6 }}>{(['To do', 'Doing', 'Done'] as const).map((s) => <Card key={s} style={{ flex: 1, padding: 8, textAlign: 'center', background: s === 'Done' && moved ? app.mint : app.surface }}><Tx s={11.5} w={600}>{s} · {n(s)}</Tx></Card>)}</div></Abs>
    <Abs y={210}><div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>{tasks.map((t, i) => <TaskRow key={t.t} t={t} isNew={i === 4} first={i === 0} moved={moved} />)}</div></Abs>
    <Abs y={600}><Tx s={11} c={app.secondary}>Everyone can edit shared tasks.</Tx></Abs>
    <Abs y={730}><Btn label="＋ Add task" clickAt={T.add} /></Abs>
    <Sheet at={T.add + 4} until={T.save + 2} h={330}>
      <Tx s={17} w={700} d>New task</Tx>
      <div style={{ marginTop: 10 }}><Field focusAt={T.field}><Typed text="Ride matching logic" at={T.type} ph="What needs doing?" /></Field></div>
      <Tx s={12} w={600} style={{ marginTop: 14 }}>Owner</Tx>
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>{['Ayesha', 'Hamza', 'Zainab', 'Bilal'].map((p) => <Chip key={p} label={p} on={p === 'Bilal' && f >= T.owner} pressAt={p === 'Bilal' ? T.owner : 1e9} />)}</div>
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}><Chip label="To do" on /><Chip label="Due Fri, 5 PM" /></div>
      <SheetBtn label="Add task" clickAt={T.save} done="Added" />
    </Sheet>
  </>;
};

const Reminders: React.FC = () => {
  const f = useCurrentFrame(), added = f >= T.remSave + 4, s = useIn(T.remSave + 4);
  return <>
    <Abs y={106}><Tx s={15} w={700} d>Team reminders</Tx><Tx s={11} c={app.secondary}>Everyone in the room gets them.</Tx></Abs>
    <Abs y={156}><div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {added && <Card style={{ padding: 12, opacity: s, transform: `translateY(${(1 - s) * 16}px)`, boxShadow: `0 0 0 ${interpolate(f, [T.remSave + 4, T.remSave + 40], [5, 1], clamp)}px ${app.mintStrong}` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}><Tx s={14} w={700}>🎤 Proposal demo</Tx><Tx s={10} w={700} c={app.focus}>Upcoming</Tx></div>
        <Tx s={11} c={app.secondary}>Thu, Dec 12 · 10:00 AM · linked to "Proposal document"</Tx></Card>}
      <Card style={{ padding: 12 }}><div style={{ display: 'flex', justifyContent: 'space-between' }}><Tx s={14} w={700}>📝 Draft review</Tx><Tx s={10} w={700} c={app.secondary}>Mon</Tx></div><Tx s={11} c={app.secondary}>Mon, Dec 1 · 5:00 PM · Meeting</Tx></Card>
      <Card style={{ padding: 12 }}><div style={{ display: 'flex', justifyContent: 'space-between' }}><Tx s={14} w={700}>📦 Final submission</Tx><Tx s={10} w={700} c="#A86A00">Deadline</Tx></div><Tx s={11} c={app.secondary}>Sat, Dec 20 · 11:59 PM</Tx></Card>
    </div></Abs>
    <Abs y={730}><Btn label="+ Reminder" clickAt={T.newRem} /></Abs>
    <Sheet at={T.newRem + 4} until={T.remSave + 2} h={350}>
      <Tx s={17} w={700} d>New reminder</Tx>
      <div style={{ marginTop: 10 }}><Field focusAt={T.remField}><Typed text="Proposal demo" at={T.remType} ph="What is it?" /></Field></div>
      <Tx s={12} w={600} style={{ marginTop: 12 }}>Type</Tx>
      <div style={{ display: 'flex', gap: 8, marginTop: 6 }}><Chip label="Deadline" /><Chip label="Meeting" on /><Chip label="Review" /></div>
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}><Chip label="📅 Thu, Dec 12" /><Chip label="⏰ 10:00 AM" /></div>
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}><Chip label="🔗 Proposal document" /></div>
      <SheetBtn label="Save reminder" clickAt={T.remSave} done="Saved" />
    </Sheet>
  </>;
};

const Library: React.FC = () => <>
  <Abs y={106}><Tx s={15} w={700} d>Library</Tx><Tx s={11} c={app.secondary}>Links, files and pinned messages in one place.</Tx></Abs>
  <Abs y={156}><div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
    {[['link', 'Figma designs', 'Link · figma.com/campus-rideshare', 'Final UI, v3'], ['pdf', 'Proposal_v2.pdf', 'File · 1.2 MB', 'Approved by supervisor'], ['link', 'Maps API docs', 'Link · developers.google.com', 'For the map screen']].map(([i, t, s, n], k) => <LibRow key={t} icon={i} t={t} s={s} n={n} k={k} />)}
    <Card style={{ padding: 12, background: app.goldSoft, borderColor: app.gold }}><Tx s={10.5} w={700} c="#A86A00">📌 PINNED FROM CHAT · ZAINAB</Tx><Tx s={12.5} style={{ marginTop: 4 }}>"Use the green palette from the brand doc for every screen."</Tx></Card>
  </div></Abs>
</>;
const LibRow: React.FC<{ icon: string; t: string; s: string; n: string; k: number }> = ({ icon, t, s, n, k }) => {
  const a = useIn(T.libTab + 8 + k * 5);
  return <Card style={{ padding: 12, display: 'flex', gap: 10, alignItems: 'center', opacity: a, transform: `translateX(${(1 - a) * 24}px)` }}>
    <div style={{ width: 36, height: 36, borderRadius: 10, background: app.mint, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Ico n={icon} s={18} /></div>
    <div style={{ flex: 1 }}><Tx s={13} w={700}>{t}</Tx><Tx s={10.5} c={app.secondary}>{s}</Tx><Tx s={10.5} c={app.focus}>{n}</Tx></div></Card>;
};

const Chat: React.FC = () => {
  const f = useCurrentFrame(), reacted = f >= T.react + 4;
  return <>
    <Abs y={106}><div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <Msg i="ZR" n="Zainab" m="Pushed the map screen, check kar lo 🙌" />
      <div style={{ position: 'relative' }}><Msg i="HA" n="Hamza" m="Looks great! API routes ready by Friday." />
        <div style={{ position: 'absolute', left: 44, bottom: -12, padding: '2px 8px', borderRadius: 999, background: app.surface, border: `1px solid ${reacted ? app.focus : app.border}`, transform: `scale(${usePress(T.react)})` }}><Tx s={11}>👍 {reacted ? 3 : 2}</Tx></div></div>
      <div style={{ height: 6 }} />
      <Card style={{ padding: 12, borderColor: app.mintStrong, background: app.mint }}>
        <Tx s={10.5} w={700} c={app.focus}>📅 PROJECT MEETING</Tx><Tx s={15} w={800} d style={{ marginTop: 2 }}>Sprint check-in</Tx><Tx s={11.5} c={app.secondary}>Thu, Dec 4 · 6:00 PM · Library room 2</Tx>
        <div style={{ display: 'flex', alignItems: 'center', marginTop: 8, paddingLeft: 6 }}><Av i="AK" s={22} /><Av i="ZR" s={22} tint="#CFE1F2" /><Av i="BA" s={22} tint="#DED1EE" /><Tx s={11} c={app.secondary} style={{ marginLeft: 8 }}>3 going</Tx></div>
      </Card>
      <Msg i="BA" n="Bilal" m="I'll take ride matching 👍" />
    </div></Abs>
    <Abs y={740}><div style={{ height: 42, borderRadius: 12, border: `1px solid ${app.border}`, background: app.surface, display: 'flex', alignItems: 'center', padding: '0 12px', gap: 10 }}><Tx s={18} c={app.secondary}>＋</Tx><Tx s={13} c={app.secondary} style={{ flex: 1 }}>Message the team…</Tx><Tx s={16}>😊</Tx></div></Abs>
  </>;
};
const Msg: React.FC<{ i: string; n: string; m: string }> = ({ i, n, m }) => <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}><Av i={i} s={30} /><div style={{ maxWidth: '80%', padding: '8px 12px', borderRadius: 14, borderBottomLeftRadius: 4, background: app.surface, border: `1px solid ${app.border}` }}><Tx s={10} w={700} c={app.focus}>{n}</Tx><Tx s={12.5}>{m}</Tx></div></div>;

const Room: React.FC = () => {
  const f = useCurrentFrame();
  const tab = f >= T.chatTab ? 'Chat' : f >= T.libTab ? 'Library' : f >= T.remTab ? 'Reminders' : 'Board';
  return <>
    <Layer o={1 - fade(f, T.remTab + 2)}><Board /></Layer>
    <Layer o={fade(f, T.remTab + 2, T.libTab)}><Reminders /></Layer>
    <Layer o={fade(f, T.libTab + 2, T.chatTab)}><Library /></Layer>
    <Layer o={fade(f, T.chatTab + 2)}><Chat /></Layer>
    <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 98, background: app.bg }} />
    <Header title="FYP · Campus Rideshare" sub="Final Year Project · 4 members" right={<div style={{ display: 'flex', paddingLeft: 6 }}><Av i="AK" s={24} /><Av i="HA" s={24} tint={app.goldSoft} /><Av i="ZR" s={24} tint="#CFE1F2" /></div>} />
    <Abs y={60}><Tabs items={['Board', 'Library', 'Reminders', 'Chat']} active={tab} press={{ Reminders: T.remTab, Library: T.libTab, Chat: T.chatTab }} /></Abs>
  </>;
};

const Screen: React.FC = () => {
  const f = useCurrentFrame();
  return <>
    <List />
    <Layer o={fade(f, T.toRoom)}><Room /></Layer>
    {f >= T.move + 4 && f < T.remTab && <AppToast at={T.move + 4} text="Moved to Done · team notified" />}
    {f >= T.remSave + 4 && f < T.libTab && <AppToast at={T.remSave + 4} text="Reminder set for all 4 members" />}
    <TabBar active="More" />
  </>;
};

export const RoomsFilm: React.FC<{ full?: boolean }> = ({ full = true }) => <Film full={full} demo={ROOMS_DEMO} name="Project Rooms" intro="Group projects, without the chaos." tag="PROJECT ROOMS" headline="Everyone knows their part." accent={3}
  steps={[
    { at: 6, text: 'Open your room' }, { at: T.add - 10, text: 'Add a task, pick an owner' }, { at: T.move - 10, text: 'Everyone can update' },
    { at: T.remTab - 8, text: 'Set team reminders' }, { at: T.libTab - 8, text: 'Keep files and links together' }, { at: T.chatTab - 8, text: 'Chat and plan meetings' },
  ]}
  cam={zooms([T.field - 6, T.save - 10, 600], [T.remField - 6, T.remSave - 10, 580])}
  cursor={[
    { at: 6, ...pt(330, 640) }, { at: T.open, ...pt(200, 140), click: true }, { at: T.add, ...pt(206, 752), click: true },
    { at: T.field, ...pt(200, 597), click: true }, { at: T.owner, ...pt(280, 672), click: true }, { at: T.save, ...pt(206, 804), click: true },
    { at: T.move, ...pt(342, 236), click: true }, { at: T.remTab, ...pt(TAB_X[2], TAB_Y), click: true }, { at: T.newRem, ...pt(206, 752), click: true },
    { at: T.remField, ...pt(200, 576), click: true }, { at: T.remSave, ...pt(206, 804), click: true }, { at: T.libTab, ...pt(TAB_X[1], TAB_Y), click: true },
    { at: T.chatTab, ...pt(TAB_X[3], TAB_Y), click: true }, { at: T.react, ...pt(85, 212), click: true }, { at: T.react + 40, ...pt(330, 600) },
  ]}
  outro="Projects that actually finish.">
  <Screen />
</Film>;
