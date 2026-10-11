import { addDays, localParts } from '../planner/time.ts';
import { validTimezone } from '../foundation/model.ts';
export const DURATION = 1500;
export type Session = { id: string; owner: string; courseId: string | null; courseName: string; setId: string; ordinal: number; duration: number; status: 'running' | 'paused' | 'completed' | 'ended'; active: number; resumed: number | null; expiry: number | null; finished: number | null; timezone: string; revision: number; created: number; updated: number };
export type Credit = { sessionId: string; seconds: number; at: number; timezone: string; date: string };
export type Study = { owner: string; sessions: Session[]; credits: Credit[]; goal: number; reminder: boolean; preferenceRevision: number };
export type Operation = { id: string; owner: string; sessionId: string; revision: number; kind: 'start' | 'pause' | 'resume' | 'end' | 'complete' | 'preferences'; at: number; session?: Session; goal?: number; reminder?: boolean };
export const emptyStudy = (owner: string): Study => ({ owner, sessions: [], credits: [], goal: 100, reminder: false, preferenceRevision: 0 });
export const validGoal = (goal: number) => Number.isInteger(goal) && goal >= 25 && goal <= 480 && goal % 5 === 0;
export const activeSession = (data: Study) => data.sessions.find(s => s.status === 'running' || s.status === 'paused');
export function validateStudy(data: Study, owner: string): Study {
  if (!data || data.owner !== owner || !Array.isArray(data.sessions) || !Array.isArray(data.credits) || !validGoal(data.goal) || typeof data.reminder !== 'boolean' || !Number.isInteger(data.preferenceRevision)) throw new Error('Saved study data could not be read.');
  const ids=new Set<string>();
  for(const s of data.sessions){
    if(!s || typeof s.id!=='string' || ids.has(s.id) || s.owner!==owner || !validTimezone(s.timezone) || s.duration!==DURATION || !Number.isInteger(s.ordinal) || s.ordinal<1 || s.ordinal>4 || !['running','paused','completed','ended'].includes(s.status) || !Number.isFinite(s.active) || s.active<0 || s.active>DURATION || !Number.isFinite(s.created) || !Number.isFinite(s.updated) || (s.status==='running'&&(!Number.isFinite(s.resumed)||!Number.isFinite(s.expiry))))throw new Error('Saved focus session could not be read.');
    ids.add(s.id);
  }
  if(data.sessions.filter(s=>s.status==='running'||s.status==='paused').length>1)throw new Error('Conflicting saved focus sessions require recovery.');
  const credited=new Set<string>();
  for(const c of data.credits){const s=data.sessions.find(s=>s.id===c.sessionId);if(!s || s.status!=='completed' || credited.has(c.sessionId) || c.seconds!==DURATION || c.at!==s.finished || c.timezone!==s.timezone || c.date!==localParts(c.at,c.timezone).date)throw new Error('Saved study credit could not be read.');credited.add(c.sessionId);}
  return data;
}
export function elapsed(session: Session, now: number) { return Math.min(DURATION, Math.max(0, session.active + (session.status === 'running' ? Math.max(0, now - session.resumed!) / 1000 : 0))); }
export function nextOrdinal(data: Study) {
  const last = [...data.sessions].sort((a,b) => b.created-a.created || b.id.localeCompare(a.id))[0];
  return last && !(last.status === 'completed' && last.ordinal === 4) ? { setId: last.setId, ordinal: last.ordinal + (last.status === 'completed' ? 1 : 0) } : { setId: '', ordinal: 1 };
}
export function applyOperation(data: Study, op: Operation): Study {
  if (op.owner !== data.owner) throw new Error('Study account changed.');
  if (!Number.isFinite(op.at)) throw new Error('Invalid session time.');
  if (op.kind === 'preferences') {
    if (op.revision !== data.preferenceRevision) throw new Error('Study preferences changed. Reload and review.');
    if (!validGoal(op.goal!)) throw new Error('Use 25–480 minutes in steps of 5.');
    return { ...data, goal: op.goal!, reminder: !!op.reminder, preferenceRevision: data.preferenceRevision + 1 };
  }
  if (op.kind === 'start') {
    if (activeSession(data) || data.sessions.some(s => s.id === op.sessionId) || !op.session || op.session.owner !== data.owner) throw new Error('A focus session already exists.');
    return { ...data, sessions: [...data.sessions, op.session] };
  }
  const old = data.sessions.find(s => s.id === op.sessionId);
  if (!old || old.revision !== op.revision || !['running','paused'].includes(old.status)) throw new Error('Session changed. Reload and review.');
  if (op.at < old.updated && op.kind !== 'end') throw new Error('Clock changed. End this session without credit to recover.');
  const active = elapsed(old, op.at);
  let session: Session = { ...old, revision: old.revision + 1, updated: op.at };
  let credits = data.credits;
  if (op.kind === 'pause' && old.status === 'running' && active < DURATION) session = { ...session, status: 'paused', active, resumed: null, expiry: null };
  else if (op.kind === 'resume' && old.status === 'paused') session = { ...session, status: 'running', resumed: op.at, expiry: op.at + (DURATION-old.active)*1000 };
  else if (op.kind === 'end') session = { ...session, status: 'ended', active, resumed: null, expiry: null, finished: op.at };
  else if (op.kind === 'complete' && old.status === 'running' && active >= DURATION) {
    const at = old.expiry!;
    session = { ...session, status: 'completed', active: DURATION, resumed: null, finished: at };
    if (!credits.some(c => c.sessionId === old.id)) credits = [...credits, { sessionId: old.id, seconds: DURATION, at, timezone: old.timezone, date: localParts(at, old.timezone).date }];
  } else throw new Error('Invalid session transition.');
  return { ...data, sessions: data.sessions.map(s => s.id === old.id ? session : s), credits };
}
export function studySummary(data: Study, now: number, zone: string) {
  const today = localParts(now, zone).date, dates = new Set(data.credits.map(c => c.date));
  let date = dates.has(today) ? today : addDays(today,-1), streak = 0;
  while (dates.has(date)) { streak++; date = addDays(date,-1); }
  return { today, seconds: data.credits.filter(c => c.date === today).reduce((sum,c) => sum+c.seconds,0), goal: data.goal, streak, days: Array.from({length:7},(_,i) => { const date = addDays(today,i-6); return { date, qualified: dates.has(date), today: date === today }; }) };
}
