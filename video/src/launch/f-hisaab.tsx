// Chapter: Hisaab (script v2 §3). Screens follow the owner's Hisaab screenshot (gullak face, safe today,
// "Day's done" card, shortcut row). The one-line parser is NOT AI: captions say "Kaivo sorts it".
import React from 'react';
import { AppToast, Ico, PINNED_TABS, TabBar } from './app';
import { Abs, Bar, Btn, Card, Chip, Field, Film, Header, Layer, Tx, Typed, app, beat, ease, fade, interpolate, clamp, pt, rs, useCurrentFrame, useIn, usePress, zooms } from './shell';

export const HISAAB_DEMO = beat(56);
const T = {
  report: beat(4), toReport: beat(4) + 6, field: beat(7), type: beat(7) + 6, parsed: beat(11), save: beat(14), home1: beat(14) + 6,
  week: beat(18), toWeek: beat(18) + 6, home2: beat(22),
  reports: beat(24), toReports: beat(24) + 6, pdf: beat(28), home3: beat(31),
  goals: beat(33), toGoals: beat(33) + 6, addMoney: beat(36), home4: beat(40),
  ledger: beat(42), toLedger: beat(42) + 6, whatsapp: beat(46),
};
const LINE = 'chai 60, rickshaw 150, lunch 450';
const SHORTCUTS = [['chart', 'Budgets'], ['cal', 'This week'], ['pdf', 'Reports'], ['target', 'Goals'], ['swap', 'Debit / Credit']] as const;
const SC_X = [45, 125, 206, 287, 367], SC_Y = 548;

/* Orange gullak with a face, like the real Hisaab home. */
const Gullak: React.FC<{ squash: number }> = ({ squash }) => <svg width="150" height="150" viewBox="0 0 150 150" style={{ transform: `scale(${1 + squash * 0.06}, ${1 - squash * 0.06})` }}>
  <ellipse cx="75" cy="140" rx="48" ry="5" fill="rgba(0,0,0,0.08)" />
  <rect x="58" y="10" width="34" height="18" rx="9" fill="#fff" stroke={app.ink} strokeWidth="3.5" />
  <circle cx="75" cy="82" r="56" fill="#FFAE0C" stroke={app.ink} strokeWidth="4" />
  <path d="M42 56a40 40 0 0 1 20-20" stroke="#FFE3A8" strokeWidth="6" strokeLinecap="round" fill="none" />
  <rect x="64" y="42" width="22" height="5" rx="2.5" fill={app.ink} />
  <circle cx="60" cy="80" r="5" fill={app.ink} /><circle cx="90" cy="80" r="5" fill={app.ink} />
  <ellipse cx="50" cy="94" rx="7" ry="4" fill="#F59A7A" opacity="0.8" /><ellipse cx="100" cy="94" rx="7" ry="4" fill="#F59A7A" opacity="0.8" />
  <path d="M65 96q10 9 20 0" fill="none" stroke={app.ink} strokeWidth="3.5" strokeLinecap="round" />
</svg>;

const Home: React.FC = () => {
  const f = useCurrentFrame();
  const done = f >= T.home1;
  const free = ease(f, T.home1, T.home1 + 30, 15000, 14340);
  const squash = interpolate(f, [T.home1, T.home1 + 6, T.home1 + 16], [0, 1, 0], clamp);
  const cardP = usePress(T.report);
  return <>
    <Header title="Hisaab" sub="Your pocket money, planned." center />
    <Abs y={78} style={{ display: 'flex', justifyContent: 'center' }}><Gullak squash={squash} /></Abs>
    <Abs y={232}><div style={{ textAlign: 'center' }}><Tx s={36} w={800} d>{rs(free)}</Tx><Tx s={13} c={app.secondary}>free to spend until 1 Dec</Tx></div></Abs>
    <Abs y={300} style={{ display: 'flex', justifyContent: 'center' }}><div style={{ padding: '7px 16px', borderRadius: 999, border: `1px solid ${app.border}`, background: app.surface }}><Tx s={12}>☀️ <b>{rs(done ? 3585 : 3750)}</b>  safe today</Tx></div></Abs>
    <Abs y={352}><div style={{ background: app.accent, borderRadius: 18, padding: 16 }}>
      {done ? <><Tx s={17} w={700} d c={app.onAccent}>Report done ✓</Tx><Tx s={12.5} c={app.onAccent} style={{ marginTop: 3 }}>Spent {rs(660)} today · 🔥 4 day streak</Tx><Tx s={12} w={600} c={app.gold} style={{ marginTop: 8 }}>Edit tonight's report</Tx></>
        : <><Tx s={17} w={700} d c={app.onAccent}>Day's done, Hamza? 🌙</Tx><Tx s={12.5} c={app.onAccent} style={{ marginTop: 3, opacity: 0.85 }}>Tell me today's spending in one line.</Tx>
          <div style={{ marginTop: 12, height: 44, borderRadius: 14, background: app.surface, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${cardP})` }}><Tx s={14} w={600}>Do tonight's report 🔥</Tx></div></>}
    </div></Abs>
    {SHORTCUTS.map(([icon, label], i) => <Shortcut key={label} icon={icon} label={label} x={SC_X[i]} at={[1e9, T.week, T.reports, T.goals, T.ledger][i]} />)}
    <Abs y={626}><div style={{ display: 'flex', justifyContent: 'space-between' }}><div><Tx s={16} w={700} d>Last 3 days ⌄</Tx><Tx s={11} c={app.secondary}>{rs(done ? 1810 : 1150)} spent</Tx></div><Tx s={13} w={600} c={app.accent}>All entries</Tx></div>
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>{[['Today', done ? 660 : 0], ['Yesterday', 720], ['Tuesday', 430]].map(([d, v], i) =>
        <Card key={String(d)} style={{ flex: 1, padding: 10, background: i === 0 && done ? app.mint : app.surface }}><Tx s={11} w={600} c={app.secondary}>{d}</Tx><Tx s={16} w={800} d>{rs(Number(v))}</Tx></Card>)}</div></Abs>
    <TabBar active="Hisaab" tabs={PINNED_TABS} />
  </>;
};
const Shortcut: React.FC<{ icon: string; label: string; x: number; at: number }> = ({ icon, label, x, at }) =>
  <div style={{ position: 'absolute', left: x - 34, top: SC_Y - 25, width: 68, textAlign: 'center' }}>
    <div style={{ width: 50, height: 50, margin: '0 auto', borderRadius: 25, border: `1.5px solid ${app.border}`, background: app.surface, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${usePress(at)})` }}><Ico n={icon} s={22} /></div>
    <Tx s={10.5} style={{ marginTop: 5, lineHeight: 1.15 }}>{label}</Tx>
  </div>;

const Report: React.FC = () => {
  const f = useCurrentFrame();
  const rows = [['☕', 'Chai', 'Food', 60], ['🛺', 'Rickshaw', 'Transport', 150], ['🍛', 'Lunch', 'Food', 450]] as const;
  return <>
    <Header title="Tonight's report" sub="Thursday, 27 Nov" />
    <Abs y={78}><Field focusAt={T.field} h={84}><Typed text={LINE} at={T.type} ph="chai 60, rickshaw 150, photocopy 40" /></Field></Abs>
    <Abs y={176}><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><Chip label="Quick add" s={11} /><Chip label="I spent nothing today" s={11} /><Chip label="Same as yesterday" s={11} /></div></Abs>
    <Abs y={226}><Tx s={13} w={700}>Kaivo sorted it</Tx>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginTop: 8 }}>{rows.map(([e, l, c, v], i) => <ParsedRow key={l} e={e} l={l} c={c} v={v} at={T.parsed + i * 6} />)}</div>
      {f >= T.parsed + 18 && <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12, padding: '0 4px' }}><Tx s={13} w={600}>Total</Tx><Tx s={15} w={800} d>{rs(660)}</Tx></div>}
    </Abs>
    <Abs y={730}><Btn label="Save report" clickAt={T.save} done="Saved" /></Abs>
  </>;
};
const ParsedRow: React.FC<{ e: string; l: string; c: string; v: number; at: number }> = ({ e, l, c, v, at }) => {
  const f = useCurrentFrame(), s = useIn(at);
  if (f < at) return null;
  return <Card style={{ padding: 10, display: 'flex', alignItems: 'center', gap: 10, opacity: s, transform: `translateX(${(1 - s) * 30}px)` }}>
    <div style={{ width: 32, height: 32, borderRadius: 10, background: app.mint, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>{e}</div>
    <div style={{ flex: 1 }}><Tx s={13} w={600}>{l}</Tx><Tx s={10.5} c={app.secondary}>{c}</Tx></div><Tx s={14} w={700}>− {rs(v)}</Tx></Card>;
};

const Week: React.FC = () => {
  const f = useCurrentFrame();
  const days = [['M', 420], ['T', 430], ['W', 380], ['T', 660], ['F', 0], ['S', 0], ['S', 0]] as const;
  return <>
    <Header title="This week" sub="24 – 30 Nov" />
    <Abs y={84}><Card style={{ padding: 14 }}>
      <div style={{ position: 'relative', height: 200, display: 'flex', alignItems: 'flex-end', gap: 12 }}>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 500 / 800 * 180 + 18, borderTop: `2px dashed ${app.gold}` }}><Tx s={9.5} w={600} c="#A86A00" style={{ position: 'absolute', right: 0, top: -16 }}>Safe a day · Rs 500</Tx></div>
        {days.map(([d, v], i) => { const g = ease(f, T.toWeek + i * 3, T.toWeek + i * 3 + 18, 0, 1);
          return <div key={i} style={{ flex: 1, textAlign: 'center' }}><div style={{ height: (v / 800) * 180 * g, borderRadius: 6, background: i === 3 ? app.focus : v > 500 ? '#F2A93B' : app.mintStrong }} /><Tx s={10} c={app.secondary} style={{ marginTop: 4 }}>{d}</Tx></div>; })}
      </div></Card></Abs>
    <Abs y={330}><Tx s={15} w={700} d>Top categories</Tx>
      {[['🍔 Food', 1240], ['🚌 Transport', 410], ['📚 Books', 240]].map(([c, v]) => <div key={String(c)} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 2px', borderBottom: `1px solid ${app.border}` }}><Tx s={13}>{c}</Tx><Tx s={13} w={700}>{rs(Number(v))}</Tx></div>)}</Abs>
    <Abs y={500}><div style={{ display: 'flex', justifyContent: 'space-between' }}><Tx s={12} w={600} c={app.accent}>‹ Previous week</Tx><Tx s={12} w={600} c={app.secondary}>Next week ›</Tx></div></Abs>
  </>;
};

const Reports: React.FC = () => {
  const f = useCurrentFrame();
  const cats = [['🍔', 'Food', 6200, 7000], ['🚌', 'Transport', 3100, 4000], ['📚', 'Books', 4500, 6000], ['🎮', 'Fun', 2600, 3500]] as const;
  return <>
    <Header title="Reports" sub="Everything in one PDF" />
    <Abs y={80}><div style={{ display: 'flex', gap: 6 }}><Chip label="Weekly" s={11.5} /><Chip label="Monthly" on s={11.5} /><Chip label="Pay week" s={11.5} /><Chip label="Choose dates" s={11.5} /></div></Abs>
    <Abs y={130}><Tx s={15} w={700} d>Where it went</Tx>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>{cats.map(([e, n, v, cap], i) => { const g = ease(f, T.toReports + i * 4, T.toReports + i * 4 + 20, 0, 1), warn = v / cap > 0.85;
        return <Card key={n} style={{ padding: 10 }}><div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}><Tx s={12.5} w={600}>{e} {n}</Tx><Tx s={11.5} w={600} c={warn ? '#A86A00' : app.secondary}>{rs(v * g)} / {rs(cap)}{warn ? '  ⚠ near limit' : ''}</Tx></div><Bar pct={(v / cap) * 100 * g} color={warn ? '#F2A93B' : app.focus} /></Card>; })}</div></Abs>
    <Abs y={440}><Tx s={15} w={700} d>Biggest expenses</Tx>
      {[['Calculus textbook', 'Books', 2400], ['Dinner with friends', 'Food', 1200], ['Cricket kit', 'Fun', 950]].map(([l, c, v]) => <div key={String(l)} style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 2px', borderBottom: `1px solid ${app.border}` }}><div><Tx s={13} w={600}>{l}</Tx><Tx s={10.5} c={app.secondary}>{c}</Tx></div><Tx s={13} w={700}>{rs(Number(v))}</Tx></div>)}</Abs>
    <Abs y={730}><Btn label="⬇  Download PDF" clickAt={T.pdf} done="Report saved" /></Abs>
  </>;
};

const Goals: React.FC = () => {
  const f = useCurrentFrame();
  const saved = ease(f, T.addMoney + 4, T.addMoney + 30, 38000, 40000);
  return <>
    <Header title="Goals" sub="Save for what matters" right={<Tx s={13} w={600} c={app.accent}>+ New goal</Tx>} />
    <Abs y={84}><Card style={{ padding: 16, borderColor: app.mintStrong }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}><Tx s={17} w={800} d>💻 Laptop fund</Tx><div style={{ padding: '3px 9px', borderRadius: 999, background: app.goldSoft }}><Tx s={10} w={700} c="#A86A00">Round ups go here</Tx></div></div>
      <Tx s={24} w={800} d style={{ marginTop: 10 }}>{rs(saved)} <span style={{ fontSize: 14, color: app.secondary, fontWeight: 500 }}>of {rs(80000)}</span></Tx>
      <div style={{ marginTop: 10 }}><Bar pct={(saved / 80000) * 100} h={12} /></div>
      <Tx s={11.5} c={app.secondary} style={{ marginTop: 8 }}>Saving {rs(4000)} a month · ready by May</Tx>
      <div style={{ display: 'flex', gap: 8, marginTop: 14 }}><div style={{ flex: 1 }}><Btn label="+ Add money" clickAt={T.addMoney} done={`${rs(2000)} added`} h={40} /></div><div style={{ flex: 1 }}><Btn label="Take out" light h={40} /></div></div>
    </Card></Abs>
    <Abs y={330}><Card style={{ padding: 14 }}><div style={{ display: 'flex', justifyContent: 'space-between' }}><Tx s={14} w={700}>🌙 Eid shopping</Tx><Tx s={12} w={600}>{rs(6000)} of {rs(10000)}</Tx></div><div style={{ marginTop: 8 }}><Bar pct={60} /></div></Card></Abs>
    <Abs y={410}><Card style={{ padding: 14, opacity: 0.75 }}><div style={{ display: 'flex', justifyContent: 'space-between' }}><Tx s={14} w={700}>🎧 Headphones</Tx><Tx s={12} w={700} c={app.focus}>Done ✓</Tx></div></Card></Abs>
  </>;
};

const Ledger: React.FC = () => <>
  <Header title="Debit / Credit" sub="Money between you and friends" />
  <Abs y={84}><div style={{ display: 'flex', gap: 8 }}>
    <Card style={{ flex: 1, padding: 12, background: app.mint }}><Tx s={11} c={app.secondary}>You'll get</Tx><Tx s={20} w={800} d c={app.focus}>{rs(1300)}</Tx></Card>
    <Card style={{ flex: 1, padding: 12 }}><Tx s={11} c={app.secondary}>You owe</Tx><Tx s={20} w={800} d>{rs(250)}</Tx></Card>
  </div></Abs>
  <Abs y={170}><Card style={{ padding: 14 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><div style={{ width: 38, height: 38, borderRadius: 19, background: app.mint, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Tx s={13} w={700}>AR</Tx></div>
      <div style={{ flex: 1 }}><Tx s={14} w={700}>Ali Raza</Tx><Tx s={11} c={app.secondary}>Pizza night · 3 days ago</Tx></div><Tx s={15} w={800} c={app.focus}>owes {rs(800)}</Tx></div>
    <div style={{ display: 'flex', gap: 8, marginTop: 12 }}><div style={{ flex: 1.3 }}><WhatsBtn /></div><div style={{ flex: 1 }}><Btn label="Mark paid back" light h={38} s={12} /></div></div>
  </Card></Abs>
  <Abs y={310}><div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
    {[['SM', 'Sana Malik', 'Shared notes print', 'owes Rs 500', true], ['BA', 'Bilal Ahmed', 'Rickshaw split', 'you owe Rs 250', false]].map(([i, n, w, v, get]) =>
      <Card key={String(n)} style={{ padding: 12, display: 'flex', alignItems: 'center', gap: 10 }}><div style={{ width: 34, height: 34, borderRadius: 17, background: get ? app.mint : app.goldSoft, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Tx s={12} w={700}>{i}</Tx></div><div style={{ flex: 1 }}><Tx s={13} w={600}>{n}</Tx><Tx s={10.5} c={app.secondary}>{w}</Tx></div><Tx s={13} w={700} c={get ? app.focus : app.ink}>{v}</Tx></Card>)}
  </div></Abs>
  <Abs y={730}><Btn label="+ Add entry" /></Abs>
</>;
const WhatsBtn: React.FC = () => {
  const f = useCurrentFrame(), p = usePress(T.whatsapp), ok = f >= T.whatsapp + 4;
  return <div style={{ height: 38, borderRadius: 12, background: ok ? '#1C9C55' : '#25D366', display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${p})` }}><Tx s={12} w={700} c="#fff">{ok ? '✓ Reminder ready' : '💬 Remind on WhatsApp'}</Tx></div>;
};

const Screen: React.FC = () => {
  const f = useCurrentFrame();
  const report = fade(f, T.toReport, T.home1), week = fade(f, T.toWeek, T.home2), reports = fade(f, T.toReports, T.home3), goals = fade(f, T.toGoals, T.home4), ledger = fade(f, T.toLedger);
  return <>
    <Home />
    <Layer o={report}><Report /></Layer>
    <Layer o={week}><Week /></Layer>
    <Layer o={reports}><Reports /></Layer>
    <Layer o={goals}><Goals /></Layer>
    <Layer o={ledger}><Ledger /></Layer>
    {f >= T.home1 && f < T.week && <AppToast at={T.home1} text={`${rs(660)} saved · gullak updated`} />}
    {f >= T.pdf + 4 && f < T.home3 && <AppToast at={T.pdf + 4} text="PDF saved to your phone" />}
    {f >= T.whatsapp + 4 && <AppToast at={T.whatsapp + 4} text="WhatsApp opens with a polite reminder" />}
  </>;
};

export const HisaabFilm: React.FC<{ full?: boolean }> = ({ full = true }) => <Film full={full} demo={HISAAB_DEMO} name="Hisaab" intro="Your pocket money, planned." tag="HISAAB" headline="Know where it goes." accent={3}
  steps={[
    { at: 6, text: "Do tonight's report" }, { at: T.field - 8, text: 'One line for the whole day' }, { at: T.parsed, text: 'Kaivo sorts it' },
    { at: T.home1, text: 'Your gullak updates' }, { at: T.week - 10, text: 'See your week' }, { at: T.reports - 10, text: 'Reports, as a PDF' },
    { at: T.goals - 10, text: 'Save for goals' }, { at: T.ledger - 10, text: 'Track who owes whom' },
  ]}
  cam={zooms([T.field - 6, T.save - 12, 230], [T.toReports + 30, T.pdf + 10, 360])}
  cursor={[
    { at: 6, ...pt(330, 680) }, { at: T.report, ...pt(206, 445), click: true }, { at: T.field, ...pt(200, 118), click: true },
    { at: T.save, ...pt(206, 752), click: true }, { at: T.week, ...pt(SC_X[1], SC_Y), click: true }, { at: T.reports, ...pt(SC_X[2], SC_Y), click: true },
    { at: T.pdf, ...pt(206, 752), click: true }, { at: T.goals, ...pt(SC_X[3], SC_Y), click: true }, { at: T.addMoney, ...pt(117, 245), click: true },
    { at: T.ledger, ...pt(SC_X[4], SC_Y), click: true }, { at: T.whatsapp, ...pt(120, 248), click: true }, { at: T.whatsapp + 40, ...pt(330, 560) },
  ]}
  outro="Every rupee, in its place.">
  <Screen />
</Film>;
