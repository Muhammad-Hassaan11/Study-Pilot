// Chapter: Activities (v3, owner screenshots 2026-11-28): real Activities home (Weekly Bloom with the app's own
// petal geometry from mobile/src/features/activities/bloom.ts, light palette from home.tsx), "Type Run" map with
// Start run (generic city, no real places), live GPS, Finish and save, then straight to the photo story
// (stats over the photo like the owner's story screenshot; the photo is an illustration).
import React from 'react';
import { Img, staticFile } from 'remotion';
import { AppToast, KaivoMark } from './app';
import { Abs, Btn, Card, Chip, Film, Layer, Tx, app, beat, ease, fade, interpolate, clamp, pt, useCurrentFrame, useIn, usePress, zooms } from './shell';

export const ACTIVITIES_DEMO = beat(44);
const T = {
  start: beat(4), toMap: beat(4) + 6, run: beat(7), live: beat(7) + 6, finish: beat(16), dialog: beat(16) + 4, save: beat(18), toStory: beat(18) + 6,
  share: beat(27), toHome: beat(31), grow: beat(32),
};
// Activities light palette (mobile/src/features/activities/home.tsx LIGHT)
const A = { bg: '#F4F6F1', card: '#FFFFFF', border: '#DCE7DF', ink: '#0B2A1C', muted: '#5E7268', petal: '#E4EFE7', petalLine: '#C9DDD0', on: '#5FD283', onDeep: '#2FA45A', button: '#063E2B' };

/* ---- Weekly Bloom, same geometry as the app (bloom.ts petals()) ---- */
const DAY = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const C = 180, INNER = 62, MIN = 150, MAX = 178;
function petals(days: number[]) {
  const top = Math.max(1, ...days);
  return days.map((m, i) => {
    const len = m > 0 ? MIN + (MAX - MIN) * Math.sqrt(m / top) : MIN - 8;
    const a = (i * 360) / 7, rad = ((a - 90) * Math.PI) / 180, w = 64;
    const d = `M ${-w * 0.55} ${-INNER + 6} C ${-w * 1.25} ${-len * 0.55} ${-w * 1.05} ${-len} 0 ${-len} C ${w * 1.05} ${-len} ${w * 1.25} ${-len * 0.55} ${w * 0.55} ${-INNER + 6} Z`;
    const at = (r: number) => ({ x: C + Math.cos(rad) * r, y: C + Math.sin(rad) * r });
    return { m, active: m > 0, d, rotate: a, value: at(len * 0.66), letter: at(len - 20) };
  });
}
const Bloom: React.FC<{ today: number; size?: number; pop?: number }> = ({ today, size = 340, pop = 0 }) => {
  const days = [0, 0, 2.0, 0, today, 0, 0]; // Tue 2.0 km, Thu = today's run
  const total = days.reduce((a, b) => a + b, 0);
  return <svg width={size} height={size} viewBox="0 0 360 360">
    {petals(days).map((p, i) => <g key={i}>
      <path d={p.d} transform={`translate(${C} ${C}) rotate(${p.rotate}) scale(${i === 4 ? 1 + pop * 0.08 : 1})`} fill={p.active ? `url(#on${i})` : A.petal} stroke={p.active ? A.on : A.petalLine} strokeWidth="1.5" />
      <defs><linearGradient id={`on${i}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={A.onDeep} /><stop offset="1" stopColor={A.on} /></linearGradient></defs>
      {p.active && <text x={p.value.x} y={p.value.y + 6} textAnchor="middle" fontFamily={app.display} fontWeight="800" fontSize="22" fill={A.ink}>{p.m.toFixed(1)}</text>}
      <text x={p.letter.x} y={p.letter.y + 6} textAnchor="middle" fontFamily={app.body} fontWeight="600" fontSize="17" fill={p.active ? A.ink : A.muted}>{DAY[i]}</text>
    </g>)}
    <circle cx={C} cy={C} r={INNER + 8} fill="#fff" stroke={A.petalLine} strokeWidth="1.5" />
    <text x={C} y={C + 4} textAnchor="middle" fontFamily={app.display} fontWeight="800" fontSize="40" fill={A.ink}>{total.toFixed(1)}</text>
    <text x={C} y={C + 28} textAnchor="middle" fontFamily={app.body} fontWeight="700" fontSize="13" fill={A.ink}>km this week</text>
    <text x={C} y={C + 46} textAnchor="middle" fontFamily={app.body} fontSize="11" fill={A.muted}>{today > 0 ? 3 : 2} activities · {today > 0 ? '1h 4m' : '36m'}</text>
  </svg>;
};
const Squiggle: React.FC = () => <svg width="64" height="28" viewBox="0 0 72 30"><path d="M 4 15 C 22 4 32 26 43 15 S 62 6 68 15" fill="none" stroke={A.onDeep} strokeWidth="3" strokeLinecap="round" /></svg>;
const RecentRow: React.FC<{ title: string; when: string; km: string; time: string; glow?: number; s?: number }> = ({ title, when, km, time, glow = 0, s = 1 }) =>
  <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderRadius: 20, background: A.card, border: `1px solid ${glow ? A.on : A.border}`, boxShadow: `0 0 0 ${glow * 4}px ${A.petal}`, opacity: s, transform: `translateY(${(1 - s) * 16}px)` }}>
    <Squiggle /><div style={{ width: 1, alignSelf: 'stretch', background: A.border }} />
    <div style={{ flex: 1 }}><Tx s={15} w={700} c={A.ink}>🏃 {title}</Tx><Tx s={12} c={A.muted}>{when}</Tx></div>
    <div style={{ textAlign: 'right' }}><Tx s={15} w={800} c={A.ink}>{km}</Tx><Tx s={11.5} c={A.muted}>{time}</Tx></div>
  </div>;

const Home: React.FC = () => {
  const f = useCurrentFrame(), back = f >= T.toHome;
  const today = back ? ease(f, T.grow, T.grow + 30, 0, 5.2) : 0;
  const pop = interpolate(f, [T.grow + 26, T.grow + 32, T.grow + 44], [0, 1, 0], clamp);
  const press = usePress(T.start), s = useIn(T.toHome + 8);
  return <div style={{ position: 'absolute', inset: 0, background: A.bg }}>
    <div style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 10 }}><Tx s={22} c={A.ink}>←</Tx><Tx s={28} w={800} d c={A.ink}>Activities</Tx></div>
    <Abs x={36} y={62} w={340}><Bloom today={today} pop={pop} /></Abs>
    <Abs y={414}><div style={{ height: 52, borderRadius: 26, background: A.button, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${press})`, boxShadow: '0 8px 18px rgba(6,62,43,0.25)' }}><Tx s={17} w={700} c="#fff">▶  Start activity</Tx></div></Abs>
    <Abs y={490}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}><Tx s={20} w={800} d c={A.ink}>Recent</Tx><Tx s={13} w={700} c={A.onDeep}>See all ›</Tx></div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 10 }}>
        {back && <RecentRow title="Morning run" when="Today" km="5.2 km" time="28:10" glow={interpolate(f, [T.toHome + 8, T.toHome + 40], [1, 0.2], clamp)} s={s} />}
        <RecentRow title="Evening run" when="Tuesday" km="2.0 km" time="11:40" />
        {!back && <RecentRow title="Evening walk" when="Sunday" km="1.4 km" time="18:20" />}
      </div></Abs>
  </div>;
};

/** Generic city map in MapTiler-like colours (no real place names). */
const CityMap: React.FC<{ h: number; children?: React.ReactNode }> = ({ h, children }) => <svg width="412" height={h} viewBox={`0 0 412 ${h}`} style={{ display: 'block' }}>
  <rect width="412" height={h} fill="#EFEADB" />
  <rect x="20" y="300" width="170" height="170" rx="4" fill="#F4DCDD" opacity="0.8" /><rect x="40" y="30" width="80" height="50" rx="4" fill="#D7E9C4" /><rect x="280" y="150" width="90" height="70" rx="30" fill="#D7E9C4" />
  {Array.from({ length: 16 }, (_, i) => <path key={'v' + i} d={`M${i * 28 + 6} 0 L${i * 28 + 26} ${h}`} stroke="#fff" strokeWidth={i % 4 === 0 ? 7 : 3} opacity="0.95" />)}
  {Array.from({ length: Math.ceil(h / 46) }, (_, i) => <path key={'h' + i} d={`M0 ${i * 46 + 20} L412 ${i * 46 - 4}`} stroke="#fff" strokeWidth={i % 3 === 0 ? 7 : 3} />)}
  <path d={`M0 ${h * 0.55} C150 ${h * 0.5} 260 ${h * 0.62} 412 ${h * 0.56}`} stroke="#FFFFFF" strokeWidth="12" /><path d={`M300 0 L412 ${h * 0.25}`} stroke="#F6D98C" strokeWidth="10" />
  {children}
</svg>;

const MapStart: React.FC = () => <div style={{ position: 'absolute', inset: 0, background: A.bg }}>
  <div style={{ height: 66, display: 'flex', alignItems: 'center', padding: '0 14px' }}><div style={{ width: 42, height: 42, borderRadius: 21, background: app.mint, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Tx s={20} c={A.button}>←</Tx></div><Tx s={18} c={A.ink} style={{ flex: 1, textAlign: 'center', marginRight: 42 }}>Type&nbsp;&nbsp;<span style={{ fontWeight: 500 }}>Run ⌄</span></Tx></div>
  <div style={{ position: 'absolute', top: 66, left: 0 }}><CityMap h={640}><circle cx="200" cy="350" r="7" fill={A.button} stroke="#fff" strokeWidth="3" /></CityMap></div>
  <div style={{ position: 'absolute', left: 14, top: 80, width: 44, height: 44, borderRadius: 10, background: '#fff', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 3, padding: 11 }}>{[8, 14, 20].map((h) => <div key={h} style={{ width: 5, height: h, background: A.button, borderRadius: 1 }} />)}</div>
  <Tx s={8} c={A.muted} style={{ position: 'absolute', right: 6, top: 694 }}>© MapTiler © OpenStreetMap contributors</Tx>
  <Abs y={720}><div style={{ height: 52, borderRadius: 18, background: A.button, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${usePress(T.run)})` }}><Tx s={18} w={700} c="#fff">Start run</Tx></div></Abs>
</div>;

const ROUTE = 'M200 350 C220 300 180 260 230 220 S310 200 320 150 S260 60 200 90 S120 160 140 230 S170 330 200 350';
const Live: React.FC = () => {
  const f = useCurrentFrame(), t = ease(f, T.live, T.finish, 0, 1), secs = Math.round(t * 1690);
  const dlg = fade(f, T.dialog, T.save + 2);
  return <div style={{ position: 'absolute', inset: 0, background: A.bg }}>
    <div style={{ position: 'absolute', top: 0, left: 0 }}><CityMap h={500}><path d={ROUTE} fill="none" stroke={A.onDeep} strokeWidth="7" strokeLinecap="round" strokeDasharray="1000" strokeDashoffset={1000 - t * 1000} /><circle cx="200" cy="350" r="7" fill={A.button} stroke="#fff" strokeWidth="3" /></CityMap></div>
    <div style={{ position: 'absolute', left: 12, top: 12, padding: '6px 10px', borderRadius: 999, background: '#fff' }}><Tx s={11} w={700} c={app.danger}>● Recording · GPS strong</Tx></div>
    <Abs y={514}><div style={{ textAlign: 'center' }}><Tx s={50} w={800} d c={A.ink}>{(5.2 * t).toFixed(2)}</Tx><Tx s={12} c={A.muted}>km</Tx></div>
      <div style={{ display: 'flex', marginTop: 12 }}>{[['Moving time', `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`], ['Avg pace', t > 0.05 ? `5'25"` : '—'], ['Splits', `${Math.floor(5.2 * t)}`]].map(([l, v]) => <div key={l} style={{ flex: 1, textAlign: 'center' }}><Tx s={19} w={800} d c={A.ink}>{v}</Tx><Tx s={10.5} c={A.muted}>{l}</Tx></div>)}</div></Abs>
    <Abs y={720}><div style={{ display: 'flex', gap: 10 }}><div style={{ flex: 1 }}><Btn label="Pause" light h={52} r={18} /></div><div style={{ flex: 1 }}><Btn label="⚑  Finish" clickAt={T.finish} h={52} r={18} /></div></div></Abs>
    {dlg > 0 && <><div style={{ position: 'absolute', inset: 0, background: `rgba(9,28,48,${0.4 * dlg})` }} />
      <Abs x={36} y={330} w={340} style={{ opacity: dlg, transform: `scale(${0.92 + dlg * 0.08})` }}><Card style={{ padding: 18, textAlign: 'center' }}><Tx s={17} w={800} d>Finish this run?</Tx><Tx s={12} c={app.secondary} style={{ marginTop: 4 }}>5.20 km · 28:10</Tx>
        <div style={{ marginTop: 14 }}><Btn label="Finish and save" clickAt={T.save} done="Saved" /></div><div style={{ marginTop: 8 }}><Btn label="Keep recording" light /></div></Card></Abs></>}
  </div>;
};

/* ---- Full-screen story right after Finish and save. Layout follows the owner's reference (photo story with
   brand top-left, two-column stats top-right, glowing route over the sky). Background is an illustration
   Background: owner-chosen photo (public/launch/story-trail.jpg, light sky), so text is dark. */
const GLOW_ROUTE = 'M70 120 C90 140 110 120 130 150 S160 170 175 140 S205 160 220 130 S250 150 262 170 S285 150 300 190';
const StoryStat: React.FC<{ l: string; v: string; at: number }> = ({ l, v, at }) => { const s = useIn(at); return <div style={{ flex: 1, padding: '0 10px', opacity: s, transform: `translateY(${(1 - s) * 10}px)` }}><Tx s={10.5} c="#4A5560">{l}</Tx><Tx s={19} w={800} c="#14181C">{v}</Tx></div>; };
const FullStory: React.FC = () => {
  const f = useCurrentFrame(), sharePress = usePress(T.share), btn = useIn(T.share - 30), brand = useIn(T.toStory + 4);
  const draw = ease(f, T.toStory + 10, T.toStory + 60, 0, 1);
  const div = <div style={{ width: 1, background: 'rgba(20,24,28,0.35)' }} />;
  return <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#333' }}>
    <Img src={staticFile('launch/story-trail.jpg')} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
    <div style={{ position: 'absolute', left: 18, top: 28, display: 'flex', alignItems: 'center', gap: 6, opacity: brand }}><KaivoMark size={20} /><Tx s={18} w={800} d c="#14181C" style={{ letterSpacing: -0.5 }}>kaivo</Tx></div>
    <div style={{ position: 'absolute', right: 14, top: 20, width: 200 }}>
      <div style={{ display: 'flex' }}><StoryStat l="Distance" v="5.20 km" at={T.toStory + 8} />{div}<StoryStat l="Elevation" v="64 m" at={T.toStory + 12} /></div>
    </div>
    <div style={{ position: 'absolute', right: 14, top: 240, width: 200 }}>
      <div style={{ display: 'flex' }}><StoryStat l="Time" v="28:10" at={T.toStory + 16} />{div}<StoryStat l="Pace /km" v={`5'25"`} at={T.toStory + 20} /></div>
    </div>
    <svg viewBox="0 0 412 300" style={{ position: 'absolute', left: 0, top: 30, width: '100%', height: 300 }}><path d={GLOW_ROUTE} fill="none" stroke="#FF8A2A" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" filter="url(#glowR)" strokeDasharray="600" strokeDashoffset={600 - draw * 600} />
      <defs><filter id="glowR"><feGaussianBlur stdDeviation="3.5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs></svg>
    <div style={{ position: 'absolute', left: 16, right: 16, bottom: 20, height: 52, borderRadius: 18, background: A.button, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: btn, transform: `translateY(${(1 - btn) * 30}px) scale(${sharePress})` }}><Tx s={16} w={700} c="#fff">{f >= T.share + 4 ? '✓  Shared' : '⤴  Share story'}</Tx></div>
  </div>;
};

const Screen: React.FC = () => {
  const f = useCurrentFrame();
  return <>
    <Home />
    <Layer o={fade(f, T.toMap, T.live)}><MapStart /></Layer>
    <Layer o={fade(f, T.live, T.toStory)}><Live /></Layer>
    <Layer o={fade(f, T.toStory, T.toHome)}><FullStory /></Layer>
    {f >= T.share + 4 && f < T.toHome && <AppToast at={T.share + 4} text="Ready for Instagram and WhatsApp" />}
  </>;
};

export const ActivitiesFilm: React.FC<{ full?: boolean }> = ({ full = true }) => <Film full={full} demo={ACTIVITIES_DEMO} name="Activities" intro="Move, and watch your week bloom." tag="ACTIVITIES" headline="Every run, a story." accent={3}
  steps={[
    { at: 6, text: 'Start an activity' }, { at: T.run - 8, text: 'Pick Run, tap Start run' }, { at: T.live + 6, text: 'GPS tracks your route' },
    { at: T.finish - 8, text: 'Finish and save' }, { at: T.toStory, text: 'Your run, on your photo' }, { at: T.share - 8, text: 'Share your story' }, { at: T.toHome, text: 'Your week blooms' },
  ]}
  cam={zooms([T.live + 20, T.finish - 20, 300])}
  cursor={[
    { at: 6, ...pt(330, 600) }, { at: T.start, ...pt(206, 440), click: true }, { at: T.run, ...pt(206, 746), click: true },
    { at: T.finish, ...pt(303, 746), click: true }, { at: T.save, ...pt(206, 427), click: true }, { at: T.toStory + 40, ...pt(370, 640) },
    { at: T.share, ...pt(206, 800), click: true }, { at: T.grow, ...pt(150, 300) }, { at: T.grow + 60, ...pt(340, 640) },
  ]}
  outro="Move more. Share the bloom.">
  <Screen />
</Film>;
