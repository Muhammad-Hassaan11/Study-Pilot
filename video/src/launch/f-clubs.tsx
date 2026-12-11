// Chapter: Clubs (v3, owner screenshots 2026-11-28). Purpose shown on the left: one interest, one home; owners and
// admins run it; members showcase work, enter weekly challenges, meet at events and chat. "New post" matches the real
// screen (Photo/Video/Tip, Take/Choose photo, Title, Caption, weekly-challenge toggle, Share with the club).
// Club name and posts are dummy (DevCircle), images are illustrations.
import React from 'react';
import { AppToast, Ico, PINNED_TABS, TabBar } from './app';
import { Abs, Av, Bar, Btn, Card, Field, Film, Header, Layer, Tabs, Toggle, Tx, Typed, app, beat, ease, fade, interpolate, clamp, pt, useCurrentFrame, useIn, usePress, zooms } from './shell';
import { color, font } from './theme';

export const CLUBS_DEMO = beat(60);
const T = {
  create: beat(4), toCreate: beat(4) + 6, name: beat(6), nameType: beat(6) + 6, make: beat(10), toClub: beat(10) + 6,
  invite: beat(13), copy: beat(15), members: beat(17), menu: beat(19), admin: beat(21),
  showcase: beat(23), post: beat(25), toPost: beat(25) + 6, choose: beat(28), title: beat(30), titleType: beat(30) + 6, caption: beat(34), captionType: beat(34) + 6,
  toggle: beat(38), share: beat(40), toShow: beat(40) + 6, events: beat(44), going: beat(46), chat: beat(49), vote: beat(52),
};
const TAB_X = [52, 129, 206, 283, 360], TAB_Y = 267;

/* illustrations (no real photos) */
const AppShot: React.FC<{ h?: number }> = ({ h = 130 }) => <svg width="100%" height={h} viewBox="0 0 300 130" preserveAspectRatio="xMidYMid slice" style={{ display: 'block', borderRadius: 12 }}>
  <rect width="300" height="130" fill="#0F2A22" /><rect x="110" y="10" width="80" height="140" rx="12" fill="#FAFAF4" />
  <rect x="118" y="26" width="64" height="10" rx="3" fill="#103747" /><rect x="118" y="42" width="40" height="6" rx="3" fill="#ADDDBE" />
  <rect x="118" y="56" width="64" height="20" rx="5" fill="#DCF3E2" /><rect x="118" y="80" width="64" height="20" rx="5" fill="#DCF3E2" /><rect x="118" y="104" width="64" height="20" rx="5" fill="#103747" />
  <text x="20" y="40" fill="#7BE59A" fontFamily="monospace" fontSize="11">const buddy =</text><text x="20" y="56" fill="#9FC9B2" fontFamily="monospace" fontSize="11">  ai.plan(week)</text><text x="205" y="70" fill="#7BE59A" fontFamily="monospace" fontSize="11">✓ ship</text>
</svg>;
const CodeArt: React.FC<{ h?: number; tone?: string }> = ({ h = 84, tone = '#1B3A5C' }) => <svg width="100%" height={h} viewBox="0 0 150 84" preserveAspectRatio="xMidYMid slice" style={{ display: 'block', borderRadius: 10 }}><rect width="150" height="84" fill={tone} />{[14, 28, 42, 56, 70].map((y, i) => <rect key={y} x={10 + (i % 3) * 8} y={y} width={60 + (i * 17) % 60} height="6" rx="3" fill={i % 2 ? '#7BE59A' : '#9DB8D6'} opacity="0.8" />)}</svg>;

const WHY = ['One interest, one home', 'Owners and admins run it', 'Show work, win challenges', 'Meet up at events'];
const Why: React.FC = () => {
  const f = useCurrentFrame(), a = useIn(14);
  return <div style={{ marginTop: 34, opacity: a }}>
    <div style={{ fontFamily: font.family, fontSize: 22, fontWeight: 700, color: color.muted, letterSpacing: 2, marginBottom: 6 }}>WHY CLUBS?</div>
    {WHY.map((w, i) => <WhyRow key={w} w={w} at={18 + i * 6} hot={[f < T.members, f >= T.members && f < T.showcase, f >= T.showcase && f < T.events, f >= T.events][i]} />)}
  </div>;
};
const WhyRow: React.FC<{ w: string; at: number; hot: boolean }> = ({ w, at, hot }) => { const s = useIn(at); return <div style={{ fontFamily: font.family, fontSize: 28, fontWeight: 600, color: hot ? color.accent : color.ink, opacity: s * (hot ? 1 : 0.6), marginTop: 6, transform: `translateX(${(1 - s) * -20}px)` }}>{hot ? '● ' : '○ '}{w}</div>; };

const List: React.FC = () => <>
  <Header title="Clubs" sub="Your hobbies, together." right={<div style={{ padding: '7px 12px', borderRadius: 999, background: app.accent, transform: `scale(${usePress(T.create)})` }}><Tx s={11.5} w={600} c="#fff">+ Create club</Tx></div>} />
  <Abs y={70}><Field focusAt={1e9} h={40}><span style={{ color: app.secondary }}>🔍  Search clubs</span></Field></Abs>
  <Abs y={128}><Tx s={15} w={700} d>Your clubs</Tx></Abs>
  <Abs y={156}><div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
    {[['🎸', 'Music Society', '64 members · Open mic Friday', app.goldSoft], ['🎤', 'Debate Society', '48 members · New post', '#CFE1F2']].map(([e, n, s, t]) => <Card key={n} style={{ padding: 12, display: 'flex', alignItems: 'center', gap: 12 }}><div style={{ width: 44, height: 44, borderRadius: 12, background: t, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 }}>{e}</div><div style={{ flex: 1 }}><Tx s={14} w={700}>{n}</Tx><Tx s={11} c={app.secondary}>{s}</Tx></div><Ico n="chev" s={18} /></Card>)}
  </div></Abs>
  <Abs y={300}><div style={{ padding: 14, borderRadius: 14, background: app.mint, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><Tx s={12.5} w={600}>Have an invite code?</Tx><div style={{ padding: '6px 14px', borderRadius: 999, background: app.accent }}><Tx s={11} w={700} c="#fff">Join</Tx></div></div></Abs>
</>;

const Create: React.FC = () => <>
  <Header title="Create club" sub="Bring people who love the same thing together." />
  <Abs y={74}><Field label="Club name" focusAt={T.name}><Typed text="DevCircle" at={T.nameType} ph="e.g. Photography Club" /></Field></Abs>
  <Abs y={150}><Field label="Short description" focusAt={1e9}><Typed text="Build, share and ship side projects" at={T.nameType + 20} ph="What is it about?" cps={30} /></Field></Abs>
  <Abs y={226}><Field label="Club rules" focusAt={1e9} h={70}><Typed text="Be kind. Share code. Credit others." at={T.nameType + 44} ph="A few simple rules" cps={30} /></Field></Abs>
  <Abs y={330}><Card style={{ padding: 12, display: 'flex', gap: 10, alignItems: 'center' }}><div style={{ width: 56, height: 40, borderRadius: 8, overflow: 'hidden' }}><CodeArt h={40} tone={app.accent} /></div><Tx s={12.5} w={600} style={{ flex: 1 }}>Club photo & cover</Tx><Tx s={12} w={600} c={app.accent}>Change</Tx></Card></Abs>
  <Abs y={730}><Btn label="Create club" clickAt={T.make} done="Created" /></Abs>
</>;

const Invite: React.FC = () => <Abs y={306}><Card style={{ padding: 18, textAlign: 'center' }}>
  <Tx s={13} c={app.secondary}>Share this code. Anyone with it can join.</Tx>
  <Tx s={30} w={800} d style={{ letterSpacing: 4, marginTop: 8 }}>DEV-7K2Q</Tx>
  <div style={{ marginTop: 14 }}><Btn label="Copy invite code" clickAt={T.copy} done="Copied" /></div>
  <Tx s={12} w={600} c={app.accent} style={{ marginTop: 12 }}>Share invite link</Tx>
</Card></Abs>;

const MemberRow: React.FC<{ i: string; n: string; role: string; tint: string; you?: boolean; menuAt?: number }> = ({ i, n, role, tint, you, menuAt = 1e9 }) => {
  const p = usePress(menuAt);
  return <Card style={{ padding: 10, display: 'flex', alignItems: 'center', gap: 10, height: 56 }}>
    <Av i={i} s={34} tint={tint} /><div style={{ flex: 1 }}><Tx s={13.5} w={700}>{n}{you ? ' (you)' : ''}</Tx><Tx s={10.5} c={app.secondary}>{role === 'Owner' ? 'Created the club' : 'Joined with invite'}</Tx></div>
    {role !== 'Member' && <div style={{ padding: '3px 9px', borderRadius: 999, background: role === 'Owner' ? app.accent : app.focus }}><Tx s={9.5} w={800} c="#fff">{role.toUpperCase()}</Tx></div>}
    {!you && <div style={{ transform: `scale(${p})`, padding: 4 }}><Ico n="dots" s={18} /></div>}
  </Card>;
};
const Members: React.FC = () => {
  const f = useCurrentFrame(), admin = f >= T.admin + 4, menu = fade(f, T.menu + 2, T.admin + 2), adminP = usePress(T.admin);
  return <>
    <Abs y={300}><div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <MemberRow i="HA" n="Hamza Ali" role="Owner" tint={app.goldSoft} you />
      <MemberRow i="SM" n="Sana Malik" role={admin ? 'Admin' : 'Member'} tint={app.mint} menuAt={T.menu} />
      <MemberRow i="AK" n="Ayesha Khan" role="Member" tint="#CFE1F2" />
      <MemberRow i="BA" n="Bilal Ahmed" role="Member" tint="#DED1EE" />
    </div></Abs>
    {menu > 0 && <Abs x={196} y={420} w={200} style={{ opacity: menu, zIndex: 5 }}><Card style={{ padding: 6, boxShadow: '0 10px 24px rgba(0,0,0,0.15)' }}>
      <div style={{ padding: '10px 12px', borderRadius: 8, background: app.mint, transform: `scale(${adminP})` }}><Tx s={13} w={600}>Make admin</Tx></div>
      <div style={{ padding: '10px 12px' }}><Tx s={13} w={600}>Make owner</Tx></div><div style={{ padding: '10px 12px' }}><Tx s={13} w={600} c={app.danger}>Remove from club</Tx></div>
    </Card></Abs>}
  </>;
};

const Showcase: React.FC = () => {
  const f = useCurrentFrame(), posted = f >= T.toShow, s = useIn(T.toShow + 8), postP = usePress(T.post);
  return <>
    <Abs y={300}><div style={{ padding: 12, borderRadius: 14, background: app.goldSoft, border: `1px solid ${app.gold}`, display: 'flex', alignItems: 'center', gap: 10 }}>
      <Tx s={22}>🏆</Tx><div style={{ flex: 1 }}><Tx s={13} w={700}>Weekly challenge: "AI Prototype"</Tx><Tx s={11} c={app.secondary}>Ends Sun, Dec 7 · {posted ? 9 : 8} entries</Tx></div></div></Abs>
    <Abs y={370}><div style={{ height: 40, borderRadius: 12, background: app.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${postP})` }}><Tx s={13.5} w={600} c="#fff">+ Post to showcase</Tx></div></Abs>
    <Abs y={424}><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
      {posted && <div style={{ gridColumn: 'span 2', opacity: s, transform: `scale(${0.92 + s * 0.08})`, boxShadow: `0 0 0 ${interpolate(f, [T.toShow + 8, T.toShow + 44], [5, 0], clamp)}px ${app.mintStrong}`, borderRadius: 14 }}>
        <Card style={{ padding: 8 }}><AppShot h={110} /><div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}><Tx s={12.5} w={700}>AI study buddy prototype</Tx><Tx s={10} w={700} c="#A86A00">🏆 Entry</Tx></div><Tx s={10.5} c={app.secondary}>Hamza · just now · ❤️ 0</Tx></Card></div>}
      <Card style={{ padding: 6 }}><CodeArt /><Tx s={11} w={600} style={{ marginTop: 4 }}>Expense bot · AK</Tx></Card>
      <Card style={{ padding: 6 }}><CodeArt tone="#3B2B5C" /><Tx s={11} w={600} style={{ marginTop: 4 }}>Quiz app UI · SM</Tx></Card>
    </div></Abs>
  </>;
};

/* New post: real layout */
const NewPost: React.FC = () => {
  const f = useCurrentFrame(), chosen = f >= T.choose + 4, on = f >= T.toggle + 2;
  const chooseP = usePress(T.choose), toggleP = usePress(T.toggle), shareP = usePress(T.share), img = useIn(T.choose + 4);
  return <>
    <div style={{ padding: '10px 16px 0', display: 'flex', gap: 12 }}><Tx s={22} style={{ marginTop: 4 }}>‹</Tx><div><Tx s={26} w={800} d>New post</Tx><Tx s={12.5} c={app.secondary}>DevCircle</Tx></div></div>
    <Abs y={70}><div style={{ display: 'flex', gap: 8 }}>{[['🖼', 'Photo'], ['🎬', 'Video'], ['❝', 'Tip']].map(([e, l]) => <div key={l} style={{ flex: 1, height: 62, borderRadius: 14, border: `1.5px solid ${l === 'Photo' ? app.accent : app.border}`, background: l === 'Photo' ? app.mint : app.surface, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}><div style={{ fontSize: 18 }}>{e}</div><Tx s={12.5} w={l === 'Photo' ? 700 : 500}>{l}</Tx></div>)}</div></Abs>
    <Abs y={146}><div style={{ height: 134, borderRadius: 14, border: `1.5px dashed ${app.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', position: 'relative' }}>
      {chosen ? <div style={{ position: 'absolute', inset: 0, opacity: img, transform: `scale(${0.94 + img * 0.06})` }}><AppShot h={134} /></div> : <div style={{ textAlign: 'center' }}><div style={{ fontSize: 22 }}>🖼</div><Tx s={11.5} c={app.secondary}>Photos are resized for quick loading</Tx></div>}
    </div></Abs>
    <Abs y={292}><div style={{ display: 'flex', gap: 8 }}><div style={{ flex: 1 }}><Btn label="Take photo" light h={48} /></div><div style={{ flex: 1, transform: `scale(${chooseP})` }}><Btn label="Choose photo" light h={48} /></div></div></Abs>
    <Abs y={356}><Field label="Title" focusAt={T.title}><Typed text="AI study buddy prototype" at={T.titleType} ph="Acoustic fingerstyle" cps={22} /></Field></Abs>
    <Abs y={436}><Field label="Caption (optional)" focusAt={T.caption} h={84}><Typed text="Built with React Native in 2 days. Plans your week from one line. Feedback welcome!" at={T.captionType} ph="" cps={26} /></Field></Abs>
    <Abs y={566}><div style={{ padding: '12px 14px', borderRadius: 14, background: app.goldSoft, display: 'flex', alignItems: 'center', gap: 10 }}><Tx s={20}>🏆</Tx><div style={{ flex: 1 }}><Tx s={13.5} w={700}>Enter "AI Prototype"</Tx><Tx s={11.5} c={app.secondary}>Weekly challenge entry</Tx></div><div style={{ transform: `scale(${toggleP})` }}><Toggle on={on} /></div></div></Abs>
    <Abs y={640}><div style={{ height: 50, borderRadius: 14, background: app.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${shareP})` }}><Tx s={15} w={700} c="#fff">{f >= T.share + 4 ? '✓  Shared' : 'Share with the club'}</Tx></div></Abs>
  </>;
};

const Events: React.FC = () => {
  const f = useCurrentFrame(), going = f >= T.going + 4, p = usePress(T.going);
  return <>
    <Abs y={300}><Card style={{ padding: 14 }}>
      <Tx s={10.5} w={700} c={app.focus} style={{ letterSpacing: 1.2 }}>SAT, DEC 6 · 10:00 AM · LAB 3</Tx>
      <Tx s={17} w={800} d style={{ marginTop: 4 }}>24-hour Hackathon</Tx>
      <Tx s={11.5} c={app.secondary}>Teams of 3. Bring a laptop and an idea.</Tx>
      <div style={{ display: 'flex', alignItems: 'center', marginTop: 10, gap: 8 }}>
        <div style={{ display: 'flex', paddingLeft: 6 }}><Av i="SM" s={24} /><Av i="AK" s={24} tint="#CFE1F2" /><Av i="BA" s={24} tint="#DED1EE" />{going && <Av i="HA" s={24} tint={app.goldSoft} />}</div>
        <Tx s={11.5} c={app.secondary} style={{ flex: 1 }}>{going ? 22 : 21} going</Tx>
        <div style={{ width: 96, padding: '8px 0', textAlign: 'center', borderRadius: 999, background: going ? app.focus : app.accent, transform: `scale(${p})` }}><Tx s={12} w={700} c="#fff">{going ? '✓ Going' : 'Going?'}</Tx></div>
      </div></Card></Abs>
    <Abs y={460}><Card style={{ padding: 12, opacity: 0.85 }}><Tx s={10.5} w={700} c={app.secondary}>WED, DEC 10 · 5:00 PM · ONLINE</Tx><Tx s={14} w={700} style={{ marginTop: 2 }}>Git and GitHub basics</Tx></Card></Abs>
  </>;
};

const Chat: React.FC = () => {
  const f = useCurrentFrame(), voted = f >= T.vote + 4, voteP = usePress(T.vote);
  const opts = [['Next.js', 7], ['React Native', 5], ['Flutter', 3]] as const;
  return <Abs y={300}><div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
    <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}><Av i="SM" s={28} /><div style={{ padding: '8px 12px', borderRadius: 14, borderBottomLeftRadius: 4, background: app.surface, border: `1px solid ${app.border}` }}><Tx s={10} w={700} c={app.focus}>Sana · Admin</Tx><Tx s={12.5}>Next workshop topic? Vote 👇</Tx></div></div>
    <Card style={{ padding: 12 }}><Tx s={13} w={700}>📊 Workshop topic</Tx>
      {opts.map(([o, v], i) => { const n = v + (voted && i === 1 ? 1 : 0), w = ease(f, T.chat + 10, T.chat + 30, 0, (n / 16) * 100);
        return <div key={o} style={{ marginTop: 8, transform: i === 1 ? `scale(${voteP})` : 'none' }}><div style={{ display: 'flex', justifyContent: 'space-between' }}><Tx s={12} w={voted && i === 1 ? 700 : 500}>{voted && i === 1 ? '✓ ' : ''}{o}</Tx><Tx s={11.5} c={app.secondary}>{n}</Tx></div><div style={{ marginTop: 4 }}><Bar pct={w} color={i === 1 ? app.focus : app.mintStrong} /></div></div>; })}
      <Tx s={10.5} c={app.secondary} style={{ marginTop: 8 }}>You can change your vote.</Tx></Card>
    <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}><Av i="AK" s={28} tint="#CFE1F2" /><div style={{ padding: '8px 12px', borderRadius: 14, borderBottomLeftRadius: 4, background: app.surface, border: `1px solid ${app.border}` }}><Tx s={10} w={700} c={app.focus}>Ayesha · Tip</Tx><Tx s={12.5}>💡 Use Expo Go to test on your phone in 1 minute.</Tx></div></div>
  </div></Abs>;
};

const Club: React.FC = () => {
  const f = useCurrentFrame();
  const tab = f >= T.chat ? 'Chat' : f >= T.events ? 'Events' : f >= T.showcase ? 'Showcase' : f >= T.members ? 'Members' : f >= T.invite ? 'Invite' : 'Showcase';
  const members = f >= T.members ? 24 : 1;
  return <>
    <Layer o={1}><Showcase /></Layer>
    <Layer o={fade(f, T.invite + 2, T.members)}><Invite /></Layer>
    <Layer o={fade(f, T.members + 2, T.showcase)}><Members /></Layer>
    <Layer o={fade(f, T.events + 2, T.chat)}><Events /></Layer>
    <Layer o={fade(f, T.chat + 2)}><Chat /></Layer>
    <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 292, background: app.bg }} />
    <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 150, overflow: 'hidden' }}><svg width="412" height="150"><rect width="412" height="150" fill={app.accent} />{Array.from({ length: 7 }, (_, i) => <rect key={i} x={20 + (i % 3) * 30} y={18 + i * 18} width={120 + (i * 37) % 140} height="7" rx="3.5" fill={i % 2 ? '#7BE59A' : '#ADDDBE'} opacity="0.35" />)}</svg>
      <div style={{ position: 'absolute', left: 14, top: 12, width: 34, height: 34, borderRadius: 17, background: 'rgba(0,0,0,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Ico n="back" s={20} c="#fff" /></div></div>
    <Abs y={118}><div style={{ display: 'flex', alignItems: 'flex-end', gap: 12 }}>
      <div style={{ width: 66, height: 66, borderRadius: 18, background: app.mint, border: `3px solid ${app.bg}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30 }}>💻</div>
      <div style={{ paddingBottom: 2 }}><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Tx s={19} w={800} d>DevCircle</Tx><div style={{ padding: '2px 8px', borderRadius: 999, background: app.accent }}><Tx s={9} w={800} c="#fff">OWNER</Tx></div></div><Tx s={11} c={app.secondary}>{members} member{members > 1 ? 's' : ''} · Build, share and ship side projects</Tx></div>
    </div></Abs>
    <Abs y={250}><Tabs items={['Showcase', 'Events', 'Chat', 'Members', 'Invite']} active={tab} press={{ Invite: T.invite, Members: T.members, Showcase: T.showcase, Events: T.events, Chat: T.chat }} /></Abs>
  </>;
};

const Screen: React.FC = () => {
  const f = useCurrentFrame();
  return <>
    <List />
    <TabBar active="More" tabs={PINNED_TABS} />
    <Layer o={fade(f, T.toCreate, T.toClub)}><Create /></Layer>
    <Layer o={fade(f, T.toClub)}><Club /></Layer>
    <Layer o={fade(f, T.toPost, T.toShow)}><NewPost /></Layer>
    {f >= T.toClub && f < T.invite && <AppToast at={T.toClub} text="DevCircle is live" />}
    {f >= T.copy + 4 && f < T.members && <AppToast at={T.copy + 4} text="Code copied · send it to your class group" />}
    {f >= T.admin + 4 && f < T.showcase && <AppToast at={T.admin + 4} text="Sana is now an admin" />}
    {f >= T.toShow && f < T.events && <AppToast at={T.toShow} text="Posted · entered in AI Prototype" />}
    {f >= T.going + 4 && f < T.chat && <AppToast at={T.going + 4} text="You're going · reminder set" />}
  </>;
};

export const ClubsFilm: React.FC<{ full?: boolean }> = ({ full = true }) => <Film full={full} demo={CLUBS_DEMO} name="Clubs" intro="Your hobbies, together." tag="CLUBS" headline="Find your people." accent={2}
  steps={[
    { at: 6, text: 'Start a club for your interest' }, { at: T.invite - 8, text: 'Invite people with a code' }, { at: T.members - 8, text: 'Owners make admins' },
    { at: T.showcase - 8, text: 'Post your work' }, { at: T.toggle - 8, text: 'Enter the weekly challenge' }, { at: T.events - 8, text: 'Plan meetups' }, { at: T.chat - 8, text: 'Chat, polls and tips' },
  ]}
  side={<Why />}
  cam={zooms([T.choose - 4, T.toggle + 12, 420])}
  cursor={[
    { at: 6, ...pt(330, 600) }, { at: T.create, ...pt(350, 32), click: true }, { at: T.name, ...pt(200, 112), click: true }, { at: T.make, ...pt(206, 752), click: true },
    { at: T.invite, ...pt(TAB_X[4], TAB_Y), click: true }, { at: T.copy, ...pt(206, 426), click: true }, { at: T.members, ...pt(TAB_X[3], TAB_Y), click: true },
    { at: T.menu, ...pt(372, 392), click: true }, { at: T.admin, ...pt(290, 445), click: true }, { at: T.showcase, ...pt(TAB_X[0], TAB_Y), click: true },
    { at: T.post, ...pt(206, 390), click: true }, { at: T.choose, ...pt(303, 316), click: true }, { at: T.title, ...pt(206, 396), click: true },
    { at: T.caption, ...pt(206, 494), click: true }, { at: T.toggle, ...pt(363, 591), click: true }, { at: T.share, ...pt(206, 665), click: true },
    { at: T.events, ...pt(TAB_X[1], TAB_Y), click: true }, { at: T.going, ...pt(334, 398), click: true }, { at: T.chat, ...pt(TAB_X[2], TAB_Y), click: true },
    { at: T.vote, ...pt(140, 444), click: true }, { at: T.vote + 40, ...pt(330, 680) },
  ]}
  outro="Campus life, all in one app.">
  <Screen />
</Film>;
