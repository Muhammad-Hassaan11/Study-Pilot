// Chapter: Career tracker + CV maker (script v2 §6). Builder layout follows the owner's "Your details" screenshot
// (live CV preview on top, sheet with progress + tabs); Find jobs follows the owner's screenshot. Dummy person: Hamza Ali.
// Job titles/companies are made up (not live Jooble results).
import React from 'react';
import { AppToast, TabBar } from './app';
import { Abs, Bar, Btn, Card, Chip, Field, Film, Header, Layer, Tx, Typed, app, beat, ease, fade, interpolate, clamp, pt, useCurrentFrame, useIn, usePress, zooms } from './shell';

export const CAREER_DEMO = beat(56);
const T = {
  newCv: beat(4), toBuilder: beat(4) + 6, name: beat(6), nameType: beat(6) + 6, improve: beat(11), useSug: beat(15),
  look: beat(18), toLook: beat(18) + 6, useTpl: beat(23), toPreview: beat(23) + 6, pdf: beat(27),
  toJobs: beat(29), search: beat(31), results: beat(31) + 6, save: beat(35), toTracker: beat(38), drag: beat(41), attach: beat(46),
  toMatch: beat(48), tailor: beat(52),
};
const SUMMARY = 'CS student who builds React Native apps. Shipped a campus rideshare app used by 300+ students.';
const SAGE = '#7E9283';

/* Mini CV page: header band, initials avatar, two columns. Scales with `w`. */
const CvPage: React.FC<{ w: number; name: string; headline: string; summary: string; accent?: string; glow?: number }> = ({ w, name, headline, summary, accent = SAGE, glow = 0 }) => {
  const k = w / 360;
  const line = (wd: string, c = '#C9D2CC') => <div style={{ height: 5 * k, width: wd, borderRadius: 3, background: c, marginTop: 5 * k }} />;
  return <div style={{ width: w, background: '#fff', boxShadow: '0 4px 14px rgba(0,0,0,0.12)', fontFamily: app.body }}>
    <div style={{ height: 78 * k, background: accent, display: 'flex', alignItems: 'center', gap: 12 * k, padding: `0 ${14 * k}px` }}>
      <div style={{ width: 58 * k, height: 58 * k, borderRadius: 29 * k, background: '#FFD45C', border: `${3 * k}px solid #fff`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 * k, fontWeight: 800, color: app.ink }}>HA</div>
      <div><div style={{ color: '#fff', fontSize: 19 * k, letterSpacing: 1.5 * k, fontWeight: 400 }}>{name.toUpperCase() || ' '}</div><div style={{ color: '#E8EEE9', fontSize: 9 * k }}>{headline || ' '}</div></div>
    </div>
    <div style={{ display: 'flex' }}>
      <div style={{ width: '38%', background: '#EEF0EE', padding: 10 * k, minHeight: 140 * k }}>
        <div style={{ fontSize: 8.5 * k, fontWeight: 700, color: app.ink }}>About me</div>
        <div style={{ fontSize: 7 * k, color: '#555', marginTop: 3 * k, lineHeight: 1.35, boxShadow: `0 0 0 ${glow * 3}px ${app.mintStrong}`, borderRadius: 3 }}>{summary}</div>
        <div style={{ fontSize: 8.5 * k, fontWeight: 700, color: app.ink, marginTop: 8 * k }}>Contact</div>
        <div style={{ fontSize: 7 * k, color: '#555', marginTop: 3 * k, lineHeight: 1.5 }}>hamza.ali@example.com<br />0300 0000000<br />Karachi</div>
      </div>
      <div style={{ flex: 1, padding: 10 * k }}>
        <div style={{ fontSize: 8.5 * k, fontWeight: 700, color: app.ink }}>Experience</div>
        <div style={{ fontSize: 7.5 * k, fontWeight: 700, color: '#333', marginTop: 4 * k }}>Mobile Dev Intern · Nimbus Labs</div>{line('90%')}{line('70%')}
        <div style={{ fontSize: 8.5 * k, fontWeight: 700, color: app.ink, marginTop: 9 * k }}>Education</div>
        <div style={{ fontSize: 7.5 * k, fontWeight: 700, color: '#333', marginTop: 4 * k }}>BS Computer Science · 2022–2026</div>{line('60%')}
        <div style={{ fontSize: 8.5 * k, fontWeight: 700, color: app.ink, marginTop: 9 * k }}>Skills</div>{line('80%', accent)}{line('55%', accent)}
      </div>
    </div>
  </div>;
};

const CvList: React.FC = () => <>
  <Header title="Your CVs and resumes" />
  <Abs y={70}><div style={{ padding: 12, borderRadius: 12, background: app.mint }}><Tx s={12}>No CV yet. Create your first draft.</Tx></div></Abs>
  <Abs y={124}><Btn label="New resume or CV" clickAt={T.newCv} /></Abs>
</>;

const Builder: React.FC = () => {
  const f = useCurrentFrame();
  const typedName = f >= T.nameType ? 'Hamza Ali'.slice(0, Math.max(0, Math.floor((f - T.nameType) * 0.6))) : '';
  const head = f >= T.nameType + 20 ? 'BS Computer Science'.slice(0, Math.max(0, Math.floor((f - T.nameType - 20) * 0.9))) : '';
  const used = f >= T.useSug + 4;
  const pct = ease(f, T.nameType, T.useSug + 20, 35, 100);
  const sug = fade(f, T.improve + 10, T.useSug + 2);
  return <>
    <Header title="Your details" right={<div style={{ transform: `scale(${usePress(T.look)})` }}><Tx s={15} w={600}>Look</Tx></div>} />
    <Abs x={26} y={58} w={360}><CvPage w={360} name={typedName} headline={head} summary={used ? SUMMARY : 'I am a CS student interested in apps.'} glow={used ? interpolate(f, [T.useSug + 4, T.useSug + 40], [1, 0], clamp) : 0} /></Abs>
    <div style={{ position: 'absolute', left: 0, right: 0, top: 330, bottom: 0, background: app.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, boxShadow: '0 -6px 20px rgba(0,0,0,0.08)', padding: '10px 16px' }}>
      <div style={{ width: 40, height: 4, borderRadius: 2, background: app.border, margin: '0 auto 10px' }} />
      <Tx s={13}>{Math.round(pct)}% complete</Tx><div style={{ marginTop: 6 }}><Bar pct={pct} color={app.focus} /></div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12, borderBottom: `1px solid ${app.border}`, paddingBottom: 8 }}>{['Personal', 'Education', 'Experience', 'Skills', 'More'].map((t) => <Tx key={t} s={12.5} w={t === 'Personal' ? 700 : 400} c={t === 'Personal' ? app.ink : app.secondary}>{t}</Tx>)}</div>
    </div>
    <Abs y={436}><Field label="Full name" focusAt={T.name}>{typedName ? <span>{typedName}</span> : <span style={{ color: app.secondary }}>Your name</span>}</Field></Abs>
    <Abs y={504}><Field label="Headline, for example BS Computer Science student" focusAt={1e9}>{head || <span style={{ color: app.secondary }}>Headline</span>}</Field></Abs>
    <Abs y={572}><Field label="Summary" focusAt={1e9} h={62}><span style={{ fontSize: 12 }}>{used ? SUMMARY : 'I am a CS student interested in apps.'}</span></Field></Abs>
    <Abs y={672} w={160}><div style={{ padding: '7px 12px', borderRadius: 999, background: app.goldSoft, border: `1px solid ${app.gold}`, transform: `scale(${usePress(T.improve)})`, display: 'inline-block' }}><Tx s={12} w={700}>✨ Improve with AI</Tx></div></Abs>
    <Abs y={770}><div style={{ display: 'flex', gap: 10 }}><div style={{ flex: 1 }}><Btn label="Back" light /></div><div style={{ flex: 1 }}><Btn label="Next" /></div></div></Abs>
    {sug > 0 && <Abs y={520} style={{ opacity: sug, zIndex: 6 }}><Card style={{ padding: 14, boxShadow: '0 14px 30px rgba(0,0,0,0.18)', borderColor: app.mintStrong }}>
      <Tx s={11} w={700} c={app.focus}>✨ SUGGESTION</Tx><Tx s={12.5} style={{ marginTop: 4 }}>{SUMMARY}</Tx>
      <Tx s={10.5} c={app.secondary} style={{ marginTop: 6 }}>Only use details that are true.</Tx>
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}><div style={{ flex: 1 }}><Btn label="Use suggestion" clickAt={T.useSug} h={38} s={12} /></div><div style={{ flex: 1 }}><Btn label="Keep original" light h={38} s={12} /></div></div>
    </Card></Abs>}
  </>;
};

const Look: React.FC = () => {
  const f = useCurrentFrame(), x = ease(f, T.toLook + 10, T.useTpl - 14, 0, -250);
  const tpls = [[SAGE, 'Sage'], [app.accent, 'Night'], ['#B5654A', 'Terracotta']] as const;
  return <>
    <Header title="Choose your look" />
    <Abs y={64}><div style={{ display: 'flex', gap: 6 }}><Chip label="All" on s={11} /><Chip label="With photo" s={11} /><Chip label="One column" s={11} /><Chip label="Simple" s={11} /></div></Abs>
    <div style={{ position: 'absolute', top: 120, left: 40, display: 'flex', gap: 20, transform: `translateX(${x}px)` }}>
      {tpls.map(([c, n], i) => <div key={n} style={{ transform: `scale(${i === 1 ? 1 : 0.9})`, opacity: i === 1 ? 1 : 0.7 }}><CvPage w={230} name="Hamza Ali" headline="BS Computer Science" summary={SUMMARY} accent={c} /><Tx s={12} w={700} style={{ textAlign: 'center', marginTop: 8 }}>{n}</Tx></div>)}
    </div>
    <Abs y={730}><Btn label="Use this template" clickAt={T.useTpl} done="Applied" /></Abs>
  </>;
};

const Preview: React.FC = () => <>
  <Header title="Preview" sub="Hamza Ali · Night template" />
  <Abs x={36} y={66} w={340}><CvPage w={340} name="Hamza Ali" headline="BS Computer Science" summary={SUMMARY} accent={app.accent} /></Abs>
  <Abs y={630}><div style={{ display: 'flex', gap: 8 }}><div style={{ flex: 1 }}><Btn label="Share" light /></div><div style={{ flex: 1 }}><Btn label="Change look" light /></div></div></Abs>
  <Abs y={730}><Btn label="⬇  Download PDF" clickAt={T.pdf} done="Saved PDF" /></Abs>
</>;

const JOBS = [['React Native Intern', 'Nimbus Labs · Lahore', 'Build features in a React Native app used by thousands of shoppers…'], ['Junior Mobile Developer', 'Saffron Digital · Karachi', 'Work with a small team shipping Android and iOS apps…']] as const;
const Jobs: React.FC = () => {
  const f = useCurrentFrame();
  return <>
    <Header title="Find jobs" />
    <Abs y={62}><Field focusAt={T.toJobs + 4}><Typed text="React Native intern" at={T.toJobs + 10} ph="Role or skill, e.g. React intern" cps={24} /></Field></Abs>
    <Abs y={116}><Field focusAt={1e9}>Pakistan</Field></Abs>
    <Abs y={170}><Btn label="🔍  Search" clickAt={T.search} /></Abs>
    {f >= T.results && <Abs y={226}><Tx s={11.5} c={app.secondary}>214 jobs found · via Jooble</Tx></Abs>}
    {f >= T.results && <Abs y={250}><div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>{JOBS.map(([t, c, d], i) => <JobCard key={t} t={t} c={c} d={d} i={i} />)}</div></Abs>}
  </>;
};
const JobCard: React.FC<{ t: string; c: string; d: string; i: number }> = ({ t, c, d, i }) => {
  const s = useIn(T.results + i * 6), f = useCurrentFrame();
  return <Card style={{ padding: 16, opacity: s, transform: `translateY(${(1 - s) * 20}px)` }}>
    <Tx s={16} w={700}>{t}</Tx><Tx s={13} c={app.secondary}>{c}</Tx><Tx s={12} style={{ marginTop: 6 }}>{d}</Tx><Tx s={11} c={app.secondary} style={{ marginTop: 4 }}>via Jooble</Tx>
    <div style={{ display: 'flex', gap: 8, marginTop: 10 }}><div style={{ flex: 1 }}><Btn label="↗  Open" light h={40} /></div><div style={{ flex: 1 }}>{i === 0 ? <Btn label="Save to tracker" clickAt={T.save} done="Saved" h={40} /> : <Btn label="Save to tracker" h={40} />}</div></div>
    {i === 0 && f >= T.save + 4 && <></>}
  </Card>;
};

const Tracker: React.FC = () => {
  const f = useCurrentFrame();
  const dragY = interpolate(f, [T.drag + 8, T.drag + 40], [0, 150], { ...clamp, easing: (t) => 1 - Math.pow(1 - t, 3) });
  const lifted = f >= T.drag && f < T.drag + 42, applied = f >= T.drag + 40, attached = f >= T.attach + 4;
  const attachP = usePress(T.attach);
  const stages = [['Saved', applied ? 0 : 1], ['Applied', applied ? 1 : 0], ['Interview', 0], ['Offer', 0]] as const;
  return <>
    <Header title="Career" sub="Applications, in motion." />
    <Abs y={66}><div style={{ display: 'flex', gap: 6 }}>{stages.map(([s, n]) => <div key={s} style={{ flex: 1, padding: '7px 0', textAlign: 'center', borderRadius: 10, background: n ? app.mint : app.surface, border: `1px solid ${n ? app.focus : app.border}` }}><Tx s={11} w={600}>{s} · {n}</Tx></div>)}</div></Abs>
    <Abs y={118}><Tx s={13} w={700} c={app.secondary}>SAVED</Tx></Abs>
    <Abs y={142}><div style={{ height: 96, borderRadius: 12, border: `1.5px dashed ${app.border}` }} /></Abs>
    <Abs y={268}><Tx s={13} w={700} c={app.secondary}>APPLIED</Tx></Abs>
    <Abs y={292}><div style={{ height: 120, borderRadius: 12, border: `1.5px dashed ${applied ? 'transparent' : app.border}` }} /></Abs>
    <Abs y={142 + dragY}><Card style={{ padding: 12, boxShadow: lifted ? '0 16px 30px rgba(0,0,0,0.2)' : 'none', transform: `scale(${lifted ? 1.03 : 1}) rotate(${lifted ? -1.5 : 0}deg)`, borderColor: applied ? app.mintStrong : app.border }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}><Tx s={14} w={700}>React Native Intern</Tx><div style={{ padding: '2px 8px', borderRadius: 999, background: applied ? app.focus : app.muted }}><Tx s={10} w={700} c={applied ? '#fff' : app.ink}>{applied ? 'Applied' : 'Saved'}</Tx></div></div>
      <Tx s={11.5} c={app.secondary}>Nimbus Labs · Lahore · {applied ? 'applied today' : 'saved today'}</Tx>
      {applied && <div style={{ marginTop: 10, display: 'flex', gap: 8, alignItems: 'center' }}>
        {attached ? <div style={{ padding: '6px 10px', borderRadius: 999, background: app.mint, border: `1px solid ${app.focus}` }}><Tx s={11} w={700}>📎 Hamza_Ali_CV.pdf</Tx></div>
          : <div style={{ padding: '6px 12px', borderRadius: 999, background: app.accent, transform: `scale(${attachP})` }}><Tx s={11.5} w={700} c="#fff">📎 Attach CV</Tx></div>}
        <Tx s={10.5} c={app.secondary}>Reminder: follow up Fri</Tx>
      </div>}
    </Card></Abs>
    <Abs y={450}><div style={{ display: 'flex', gap: 8 }}><Chip label="+ Add application" /><Chip label="✨ Add with AI" /><Chip label="Paste a job" /></div></Abs>
  </>;
};

const Match: React.FC = () => {
  const f = useCurrentFrame(), tailored = f >= T.tailor + 4, s = useIn(T.tailor + 4);
  const score = ease(f, T.toMatch + 10, T.toMatch + 40, 0, 72);
  return <>
    <Header title="Match" sub="React Native Intern · Nimbus Labs" />
    <Abs y={70}><div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      <svg width="74" height="74" viewBox="0 0 74 74"><circle cx="37" cy="37" r="30" fill="none" stroke={app.muted} strokeWidth="8" /><circle cx="37" cy="37" r="30" fill="none" stroke={app.focus} strokeWidth="8" strokeLinecap="round" strokeDasharray={`${(score / 100) * 188} 188`} transform="rotate(-90 37 37)" /><text x="37" y="42" textAnchor="middle" fontFamily={app.body} fontSize="16" fontWeight="800" fill={app.ink}>{Math.round(score)}%</text></svg>
      <div><Tx s={15} w={700}>Good match</Tx><Tx s={11.5} c={app.secondary}>Based on your CV and this posting.</Tx></div></div></Abs>
    <Abs y={160}><div style={{ display: 'flex', gap: 8 }}>
      <Card style={{ flex: 1, padding: 12 }}><Tx s={12} w={700} c={app.focus}>In your CV</Tx>{['React Native', 'TypeScript', 'Git', 'REST APIs'].map((k) => <Tx key={k} s={12} style={{ marginTop: 5 }}>✓ {k}</Tx>)}</Card>
      <Card style={{ flex: 1, padding: 12 }}><Tx s={12} w={700} c="#A86A00">Not in your CV yet</Tx>{['Redux', 'Jest testing', 'CI/CD'].map((k) => <Tx key={k} s={12} style={{ marginTop: 5 }}>○ {k}</Tx>)}</Card>
    </div></Abs>
    {tailored && <Abs y={330}><Card style={{ padding: 14, opacity: s, transform: `translateY(${(1 - s) * 16}px)`, borderColor: app.mintStrong, boxShadow: `0 0 0 ${interpolate(f, [T.tailor + 4, T.tailor + 40], [5, 0], clamp)}px ${app.mintStrong}` }}>
      <Tx s={11} w={700} c={app.focus}>✨ TAILORED SUMMARY</Tx><Tx s={12.5} style={{ marginTop: 4 }}>CS student building React Native apps with TypeScript and REST APIs. Shipped a campus rideshare app; keen to grow in testing and CI/CD at Nimbus Labs.</Tx>
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}><Chip label="Use in my CV" s={11} /><Chip label="Keep mine" s={11} /></div>
    </Card></Abs>}
    <Abs y={730}><Btn label="✨ Tailor my summary for this job" clickAt={T.tailor} /></Abs>
  </>;
};

const Screen: React.FC = () => {
  const f = useCurrentFrame();
  return <>
    <CvList />
    <Layer o={fade(f, T.toBuilder, T.toLook)}><Builder /></Layer>
    <Layer o={fade(f, T.toLook, T.toPreview)}><Look /></Layer>
    <Layer o={fade(f, T.toPreview, T.toJobs)}><Preview /></Layer>
    <Layer o={fade(f, T.toJobs, T.toTracker)}><Jobs /></Layer>
    <Layer o={fade(f, T.toTracker, T.toMatch)}><Tracker /></Layer>
    <Layer o={fade(f, T.toMatch)}><Match /></Layer>
    {f >= T.pdf + 4 && f < T.toJobs && <AppToast at={T.pdf + 4} text="Hamza_Ali_CV.pdf saved" />}
    {f >= T.save + 4 && f < T.toTracker && <AppToast at={T.save + 4} text="Saved to your tracker" />}
    {f >= T.attach + 4 && f < T.toMatch && <AppToast at={T.attach + 4} text="CV attached to this application" />}
    {f < T.toBuilder && <TabBar active="More" />}
  </>;
};

export const CareerFilm: React.FC<{ full?: boolean }> = ({ full = true }) => <Film full={full} demo={CAREER_DEMO} name="Career" intro="From CV to job offer." tag="CAREER + CV" headline="From CV to job." accent={3}
  steps={[
    { at: 6, text: 'Build your CV' }, { at: T.name - 6, text: 'Fill it once, see it live' }, { at: T.improve - 8, text: 'Improve with AI' },
    { at: T.look - 8, text: 'Pick a template' }, { at: T.toPreview, text: 'Download PDF' }, { at: T.toJobs, text: 'Find real jobs' },
    { at: T.toTracker, text: 'Track every application' }, { at: T.toMatch, text: 'Match the job' },
  ]}
  cam={zooms([T.improve + 6, T.useSug + 14, 600], [T.results + 10, T.save + 10, 380])}
  cursor={[
    { at: 6, ...pt(330, 500) }, { at: T.newCv, ...pt(206, 146), click: true }, { at: T.name, ...pt(200, 476), click: true },
    { at: T.improve, ...pt(88, 686), click: true }, { at: T.useSug, ...pt(116, 653), click: true }, { at: T.look, ...pt(372, 30), click: true },
    { at: T.useTpl, ...pt(206, 752), click: true }, { at: T.pdf, ...pt(206, 752), click: true }, { at: T.search, ...pt(206, 192), click: true },
    { at: T.save, ...pt(295, 392), click: true }, { at: T.drag, ...pt(206, 182), click: true }, { at: T.drag + 40, ...pt(206, 332) },
    { at: T.attach, ...pt(78, 363), click: true }, { at: T.tailor, ...pt(206, 752), click: true }, { at: T.tailor + 40, ...pt(340, 560) },
  ]}
  outro="Your next job starts here.">
  <Screen />
</Film>;
