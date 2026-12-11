import React from 'react';
import { AbsoluteFill, interpolate, Sequence, useCurrentFrame, useVideoConfig, spring } from 'remotion';
import { Aurora, Logo, Pill, Words, fadeUp } from './parts';
import { C, FONT } from './theme';
import { Walk, STEP, type Step } from './walk';

// All screens are drawn in code (owner request: no user images in the video).
export type Feature = { tag: string; title: string; line: string; points: string[]; shot: React.ReactNode; dur: number };

const W = (steps: Step[]) => ({ shot: <Walk steps={steps} />, dur: steps.length * STEP + 50 });

export const FEATURES: Feature[] = [
  { tag: 'Home', title: 'Your day at a glance', line: 'Next class, deadlines, focus time and rooms the moment you open the app.', points: ['Next class', 'Quick actions', 'AI plan for tomorrow'], ...W([
    { img: 'overview.png', say: 'Open Kaivo: your day is ready' },
    { img: 'overview.png', x: 0.23, y: 0.71, say: 'Tap My courses' },
    { img: 'courses-s0.png', x: 0.69, y: 0.44, say: 'Pick a course' },
    { img: 'courses-s1.png', say: 'Next class, progress and notes' },
  ]) },
  { tag: 'Timetable', title: 'Snap your timetable. Done.', line: 'Day and week views, clash warnings, or import straight from a photo.', points: ['Week view', 'Clash alerts', 'Import from photo'], ...W([
    { img: 'timetable-s0.png', x: 0.385, y: 0.541, say: 'Switch to Week' },
    { img: 'timetable-s1.png', x: 0.5, y: 0.14, say: 'Or import from a photo' },
  ]) },
  { tag: 'Exams & deadlines', title: 'Never miss a due date', line: 'Exam datesheet and deadlines with reminders you control.', points: ['Exam datesheet', 'Custom reminders', 'Course linked'], ...W([
    { img: 'exams-s0.png', x: 0.75, y: 0.552, say: 'Tap Add exam' },
    { img: 'exams-s1.png', x: 0.5, y: 0.105, say: 'Type the exam name', type: 'Calculus Mid-term' },
    { img: 'exams-s1.png', x: 0.5, y: 0.965, say: 'Set reminder and save' },
    { img: 'deadlines.png', say: 'Added with a reminder', toast: 'Exam saved', at: 0.27, cards: [{ title: 'Calculus Mid-term', sub: 'Exam · Wed, Dec 3 · 9:00 AM', right: '7d' }, { title: 'OOP Assignment 2', sub: 'Assignment · Fri, Nov 28', right: '2d' }] },
  ]) },
  { tag: 'AI Planner', title: 'Plan your week in one sentence', line: 'Tell Kaivo AI your goal; it adds classes, tasks and reminders.', points: ['Natural language', 'Voice input', 'Review before save'], ...W([
    { img: 'ai-planner.png', x: 0.3, y: 0.885, say: 'Type or speak what to plan' },
    { img: 'ai-planner.png', x: 0.3, y: 0.885, say: 'Tell AI your goal', type: 'Plan my week for Calculus mid' },
    { img: 'ai-planner.png', x: 0.935, y: 0.885, say: 'AI drafts your plan', at: 0.36, cards: [{ title: 'Mon 4:00 PM · Limits revision', sub: 'Study block · 1h' }, { title: 'Wed 6:00 PM · Derivatives practice', sub: 'Study block · 1h' }, { title: 'Tue 9:00 PM · Reminder', sub: 'Mid-term in 7 days' }] },
  ]) },
  { tag: 'Study notes & focus', title: 'Notes and deep focus', line: 'Course notes kept together and a focus timer that builds your streak.', points: ['Course notes', 'Focus timer', 'Daily goal'], ...W([
    { img: 'notes-s0.png', x: 0.757, y: 0.443, say: 'Open notes for a course' },
    { img: 'focus-s0.png', x: 0.5, y: 0.45, say: 'Start a focus session' },
    { img: 'focus-s1.png', say: '25 minutes of deep work' },
  ]) },
  { tag: 'Project rooms', title: 'Group projects without chaos', line: 'Private rooms with a task board, library, reminders and chat.', points: ['Task board', 'Library & chat', 'Deadlines'], ...W([
    { img: 'rooms-s0.png', x: 0.786, y: 0.308, say: 'Open your project room' },
    { img: 'rooms-s1.png', x: 0.5, y: 0.905, say: 'Add tasks for the team' },
    { img: 'rooms-s1.png', say: 'Everyone sees who does what', toast: 'Task added', at: 0.3, cards: [{ title: 'Design login screens', sub: 'Ayesha · Due Nov 29', right: 'Doing' }, { title: 'Write API routes', sub: 'Ali · Due Dec 1', right: 'To do' }, { title: 'Proposal document', sub: 'Hassaan · Done', right: '✓' }] },
  ]) },
  { tag: 'Clubs', title: 'Campus life in one place', line: 'Find clubs, join with an invite code, post, chat and run events.', points: ['Your clubs', 'Invite code', 'Create a club'], ...W([
    { img: 'clubs.png', x: 0.4, y: 0.17, say: 'Open a club' },
    { img: 'clubs.png', x: 0.9, y: 0.307, say: 'Or join with an invite code' },
  ]) },
  { tag: 'Hisaab', title: 'Pocket money, finally clear', line: 'Set your allowance once; track spending, budgets and goals.', points: ['Allowance setup', 'Budgets & goals', 'Weekly report'], ...W([
    { img: 'hisaab.png', x: 0.5, y: 0.64, say: 'Enter your pocket money', type: '15000' },
    { img: 'hisaab.png', x: 0.5, y: 0.953, say: 'Continue to your budget' },
    { img: 'hisaab.png', say: 'Track every rupee', toast: 'Budget ready', at: 0.15, cards: [{ title: 'Food', sub: 'Budget Rs 6,000', right: 'Rs 2,350' }, { title: 'Transport', sub: 'Budget Rs 3,000', right: 'Rs 1,200' }, { title: 'Ali owes you', sub: 'Split · Pizza night', right: 'Rs 800' }, { title: 'Goal: New headphones', sub: '40% saved', right: 'Rs 2,000' }] },
  ]) },
  { tag: 'Career', title: 'From CV to job offer', line: 'Track applications, find jobs and build a CV in one place.', points: ['Applications pipeline', 'Find jobs', 'CV builder'], ...W([
    { img: 'career.png', x: 0.47, y: 0.748, say: 'Tap Find jobs' },
    { img: 'career-s1.png', x: 0.5, y: 0.068, say: 'Type a role', type: 'React Native intern' },
    { img: 'career-s1.png', x: 0.5, y: 0.17, say: 'Search real job listings', at: 0.22, cards: [{ title: 'React Native Intern', sub: 'Lahore · Remote friendly', right: 'Apply' }, { title: 'Frontend Intern', sub: 'Karachi · On-site', right: 'Apply' }, { title: 'Mobile Developer Trainee', sub: 'Islamabad', right: 'Apply' }] },
    { img: 'cv-list.png', x: 0.5, y: 0.158, say: 'Create a new CV' },
  ]) },
  { tag: 'Wardrobe 3D', title: 'Try outfits in 3D', line: 'Add your clothes; AI tags them and shows designs on a 3D model.', points: ['AI stylist', '3D model', 'Money saved'], ...W([
    { img: 'wardrobe-s0.png', x: 0.835, y: 0.932, say: 'Open 3D Wardrobe' },
    { img: 'wardrobe-s1.png', x: 0.5, y: 0.4, say: 'Drag to turn the model' },
    { img: 'wardrobe-s1.png', x: 0.3, y: 0.735, say: 'Try a design on the shirt', toast: 'Outfit saved', at: 0.78, cards: [{ title: 'Blue check shirt + black pants', sub: 'AI stylist: smart casual · Friday' }] },
  ]) },
  { tag: 'Wellness & activities', title: 'Move. Bloom. Share.', line: 'Mood, workouts and GPS runs that grow your weekly bloom.', points: ['Mood check-in', 'GPS tracking', 'Weekly bloom'], ...W([
    { img: 'wellness.png', x: 0.67, y: 0.92, say: 'Open Activities from Wellness' },
    { img: 'activities.png', x: 0.5, y: 0.41, say: 'Start an activity' },
    { img: 'activities-s1.png', x: 0.5, y: 0.15, say: 'Choose Run and go' },
    { img: 'activities.png', say: 'Your weekly bloom grows', toast: 'Run saved · 5.2 km', at: 0.5, cards: [{ title: 'Morning run', sub: 'Today · 28:10', right: '5.2 km' }, { title: 'Evening ride', sub: 'Yesterday · 25:40', right: '7.4 km' }] },
  ]) },
];

// One feature walkthrough: kinetic title on one side, living screencast on the other.
export const FeatureScene: React.FC<{ f: Feature; vertical?: boolean; dark?: boolean }> = ({ f, vertical, dark }) => {
  const fr = useCurrentFrame();
  const ink = dark ? C.white : C.ink, sub = dark ? 'rgba(255,255,255,0.72)' : C.muted;
  return <AbsoluteFill>
    <Aurora dark={dark} />
    <AbsoluteFill style={{ display: 'flex', flexDirection: vertical ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', gap: vertical ? 40 : 110, padding: vertical ? '70px 70px' : '0 120px' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: vertical ? 920 : 760 }}>
        <div style={{ ...fadeUp(fr, 0), fontFamily: FONT, fontWeight: 700, fontSize: 26, letterSpacing: 4, color: dark ? C.mint : C.forest2, textTransform: 'uppercase' }}>{f.tag}</div>
        <Words text={f.title} start={4} size={vertical ? 70 : 84} color={ink} />
        <div style={{ ...fadeUp(fr, 20), fontFamily: FONT, fontSize: vertical ? 30 : 34, color: sub, lineHeight: 1.35 }}>{f.line}</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>{f.points.map((p, i) => <Pill key={p} start={34 + i * 8} dark={dark}>✓ {p}</Pill>)}</div>
      </div>
      <div style={{ transform: vertical ? 'scale(0.78)' : 'none', transformOrigin: 'top center' }}>{f.shot}</div>
    </AbsoluteFill>
  </AbsoluteFill>;
};

export const Intro: React.FC<{ vertical?: boolean }> = ({ vertical }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig();
  const s = spring({ frame: f, fps, config: { damping: 12 } });
  return <AbsoluteFill>
    <Aurora dark />
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 40, padding: 80, textAlign: 'center' }}>
      <div style={{ transform: `scale(${s})` }}><Logo size={vertical ? 110 : 120} light /></div>
      <Words text="One app for a student's whole life." start={18} size={vertical ? 80 : 92} color={C.white} align="center" />
      <div style={{ ...fadeUp(f, 50), fontFamily: FONT, fontSize: 34, color: 'rgba(255,255,255,0.7)' }}>Study · Projects · Clubs · Money · Career · Style · Fitness</div>
    </AbsoluteFill>
  </AbsoluteFill>;
};

export const Problem: React.FC<{ vertical?: boolean }> = ({ vertical }) => {
  const f = useCurrentFrame();
  const apps = ['Calendar', 'Timetable photo', 'Notes', 'WhatsApp groups', 'Budget app', 'CV maker', 'Job board', 'Fitness tracker', 'Closet app'];
  return <AbsoluteFill>
    <Aurora />
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 50, padding: 90 }}>
      <Words text="Students juggle 9 apps." size={vertical ? 84 : 96} align="center" />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, justifyContent: 'center', maxWidth: 1300 }}>
        {apps.map((a, i) => {
          const out = interpolate(f, [90, 110], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
          return <div key={a} style={{ opacity: out, transform: `scale(${0.6 + out * 0.4}) rotate(${(1 - out) * (i % 2 ? 12 : -12)}deg)` }}><Pill start={14 + i * 5}>{a}</Pill></div>;
        })}
      </div>
      <div style={{ ...fadeUp(f, 106), fontFamily: FONT, fontSize: vertical ? 60 : 70, fontWeight: 800, color: C.forest }}>Kaivo replaces them all.</div>
    </AbsoluteFill>
  </AbsoluteFill>;
};

export const DayInLife: React.FC<{ vertical?: boolean }> = ({ vertical }) => {
  const f = useCurrentFrame();
  const day = [['8:00', "Class reminder + today's deadlines"], ['11:00', 'AI plans study blocks for the week'], ['14:00', 'Project room: tasks & files'], ['17:00', 'Club workshop, then a GPS run'], ['20:00', 'Log spending, polish CV, apply'], ['22:00', "Pick tomorrow's outfit in 3D"]];
  return <AbsoluteFill>
    <Aurora />
    <AbsoluteFill style={{ justifyContent: 'center', padding: vertical ? '0 70px' : '0 160px', gap: 34 }}>
      <Words text="A day with Kaivo" size={vertical ? 76 : 88} />
      {day.map(([t, d], i) => {
        const p = interpolate(f, [20 + i * 18, 34 + i * 18], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
        return <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 24, opacity: p, transform: `translateX(${(1 - p) * -60}px)` }}>
          <div style={{ width: 130, fontFamily: FONT, fontWeight: 900, fontSize: 38, color: C.forest2 }}>{t}</div>
          <div style={{ width: 18, height: 18, borderRadius: 9, background: C.mint, boxShadow: `0 0 0 8px ${C.mintSoft}`, flexShrink: 0 }} />
          <div style={{ fontFamily: FONT, fontSize: vertical ? 32 : 40, color: C.ink, fontWeight: 600 }}>{d}</div>
        </div>;
      })}
    </AbsoluteFill>
  </AbsoluteFill>;
};

export const Tech: React.FC = () => {
  const f = useCurrentFrame();
  const blocks = [['Mobile', 'Expo · React Native · Android / iOS'], ['Web', 'Next.js App Router'], ['Backend', 'Supabase · Postgres RLS · Edge Functions'], ['AI', 'Planner · CV · Stylist · Timetable reading'], ['Offline-first', 'Local SQLite cache + sync'], ['Privacy', 'Google sign-in · private rooms · signed files']];
  return <AbsoluteFill>
    <Aurora dark />
    <AbsoluteFill style={{ justifyContent: 'center', padding: '0 140px', gap: 50 }}>
      <Words text="Built to scale, already working" size={84} color={C.white} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 28 }}>
        {blocks.map(([t, d], i) => <div key={t} style={{ ...fadeUp(f, 16 + i * 7), padding: 34, borderRadius: 26, background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.15)' }}>
          <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 38, color: C.mint }}>{t}</div>
          <div style={{ fontFamily: FONT, fontSize: 26, color: 'rgba(255,255,255,0.8)', marginTop: 10 }}>{d}</div>
        </div>)}
      </div>
    </AbsoluteFill>
  </AbsoluteFill>;
};

export const Model: React.FC = () => {
  const f = useCurrentFrame();
  const cols = [['Free core', 'Academics, planner, rooms, Hisaab, activities free for every student.'], ['Pro', 'AI CV rewrite, AI stylist, unlimited 3D try-ons, advanced AI planner.'], ['Campus', 'Clubs & rooms licensing for universities and societies.']];
  return <AbsoluteFill>
    <Aurora />
    <AbsoluteFill style={{ justifyContent: 'center', padding: '0 140px', gap: 60 }}>
      <Words text="Business model" size={90} />
      <div style={{ display: 'flex', gap: 36 }}>
        {cols.map(([t, d], i) => <div key={t} style={{ ...fadeUp(f, 20 + i * 12, 20), flex: 1, padding: 44, borderRadius: 32, background: i === 1 ? C.forest : C.white, color: i === 1 ? C.white : C.ink, boxShadow: '0 20px 50px rgba(6,62,43,0.12)' }}>
          <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 48 }}>{t}</div>
          <div style={{ fontFamily: FONT, fontSize: 30, marginTop: 16, opacity: 0.8, lineHeight: 1.4 }}>{d}</div>
        </div>)}
      </div>
    </AbsoluteFill>
  </AbsoluteFill>;
};

// Three feature screens fanning in together.
export const Montage: React.FC<{ vertical?: boolean }> = ({ vertical }) => {
  const picks = [FEATURES[0], FEATURES[5], FEATURES[9]];
  return <AbsoluteFill>
    <Aurora dark />
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: vertical ? 10 : 40 }}>
      {picks.map((p, i) => <Sequence key={p.tag} from={i * 8} layout="none">
        <div style={{ transform: `scale(${vertical ? 0.62 : 0.8}) rotate(${(i - 1) * 6}deg)`, margin: vertical ? -60 : 0 }}>{p.shot}</div>
      </Sequence>)}
    </AbsoluteFill>
  </AbsoluteFill>;
};

export const Outro: React.FC<{ vertical?: boolean; pitch?: boolean }> = ({ vertical, pitch }) => {
  const f = useCurrentFrame();
  return <AbsoluteFill>
    <Aurora dark />
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 36, padding: 80, textAlign: 'center' }}>
      <div style={fadeUp(f, 0)}><Logo size={100} light /></div>
      <Words text={pitch ? "Let's build the student super-app together." : 'Built for students, by a student.'} start={10} size={vertical ? 72 : 84} color={C.white} align="center" />
      <div style={{ ...fadeUp(f, 40), padding: '22px 44px', borderRadius: 999, background: C.mint, color: C.forest, fontFamily: FONT, fontWeight: 800, fontSize: 38 }}>{pitch ? 'Seeking partners & early investors' : 'Comment "PILOT" for early access'}</div>
    </AbsoluteFill>
  </AbsoluteFill>;
};
