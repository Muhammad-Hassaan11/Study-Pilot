// Activity auto-detect (spec 029 REQ-ACT-001..003): pure logic, tested in Node.
// Turns Transition API enter/exit events into save suggestions. Nothing here saves an activity.
import type { Kind, Session } from './model.ts';

export type TransitionType = 'WALKING' | 'RUNNING' | 'ON_BICYCLE';
export type Transition = { type: TransitionType; transition: 'enter' | 'exit'; elapsedRealtimeMs: number; wallTimeMs: number };
export type Suggestion = { id: string; kind: Kind; start: number; end: number; seconds: number; meters: number | null };
/** Persisted per owner: an unmatched enter carries over to the next drain; dismissed/saved ids are not suggested again. */
export type DetectState = { open: Transition | null; suggestions: Suggestion[]; handled: string[] };

export const MIN_MS = 5 * 60_000;
export const MAX_MS = 6 * 3600_000;
const KIND: Record<TransitionType, Kind> = { WALKING: 'Walk', RUNNING: 'Run', ON_BICYCLE: 'Cycle' };

export const emptyDetect = (): DetectState => ({ open: null, suggestions: [], handled: [] });

function valid(t: unknown): t is Transition {
  const x = t as Transition;
  return !!x && typeof x === 'object' && x.type in KIND && (x.transition === 'enter' || x.transition === 'exit')
    && Number.isFinite(x.wallTimeMs) && x.wallTimeMs > 0 && Number.isFinite(x.elapsedRealtimeMs);
}

/** Pairs enter→exit of the same type into sessions; drops garbage, duplicates, too-short/too-long and overlapping ones. */
export function sessionsFrom(events: unknown[], open: Transition | null = null, now = Infinity) {
  const seen = new Set<string>();
  const list = events.filter(valid).filter((t) => {
    const k = `${t.type}|${t.transition}|${Math.round(t.wallTimeMs / 1000)}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  }).sort((a, b) => a.wallTimeMs - b.wallTimeMs || (a.transition === 'exit' ? -1 : 1));
  const out: Suggestion[] = [];
  let cur = open && valid(open) ? open : null;
  for (const t of list) {
    if (t.transition === 'enter') {
      if (!cur || cur.type !== t.type) cur = t; // a new activity replaces an unfinished one
      continue;
    }
    if (!cur || cur.type !== t.type || t.wallTimeMs < cur.wallTimeMs) continue; // exit without enter
    const ms = t.wallTimeMs - cur.wallTimeMs;
    if (ms >= MIN_MS && ms <= MAX_MS) {
      const s: Suggestion = { id: `${t.type}-${Math.round(cur.wallTimeMs / 60_000)}`, kind: KIND[t.type], start: cur.wallTimeMs, end: t.wallTimeMs, seconds: Math.round(ms / 1000), meters: null };
      if (!out.some((o) => o.start < s.end && s.start < o.end)) out.push(s);
    }
    cur = null;
  }
  if (cur && now - cur.wallTimeMs > MAX_MS) cur = null; // stale enter
  return { sessions: out, open: cur };
}

/** GPS distance inside [start, end] from a session's points, or null when it does not cover the window. */
export function gpsMeters(s: Session | null | undefined, start: number, end: number): number | null {
  if (!s || s.source !== 'gps' || s.points.length < 2) return null;
  const inside = s.points.filter((p) => p.time >= start && p.time <= end);
  if (inside.length < 2) return null;
  const m = inside[inside.length - 1].meters - inside[0].meters;
  return m > 0 ? m : null;
}

const overlaps = (a: { start: number; end: number }, s: Session) => {
  const end = s.start + Math.max(s.seconds, 60) * 1000;
  return s.start < a.end && a.start < end;
};

/** Merges newly drained transitions into the stored state. Saved activities in the window suppress a suggestion. */
export function mergeDetect(state: DetectState, events: unknown[], saved: Session[], draft: Session | null, now: number): DetectState {
  const { sessions, open } = sessionsFrom(events, state.open, now);
  const handled = new Set(state.handled);
  const next = [...state.suggestions];
  for (const s of sessions) {
    if (handled.has(s.id) || next.some((o) => o.id === s.id || (o.start < s.end && s.start < o.end))) continue;
    if (saved.some((a) => overlaps(s, a))) continue;
    next.push({ ...s, meters: gpsMeters(draft, s.start, s.end) });
  }
  next.sort((a, b) => b.start - a.start);
  return { open, suggestions: next.slice(0, 10), handled: [...handled].slice(-200) };
}

export function resolveSuggestion(state: DetectState, id: string): DetectState {
  return { ...state, suggestions: state.suggestions.filter((s) => s.id !== id), handled: [...state.handled.filter((h) => h !== id), id].slice(-200) };
}

export function parseDetect(raw: string | null): DetectState {
  if (!raw) return emptyDetect();
  try {
    const d = JSON.parse(raw);
    return {
      open: valid(d?.open) ? d.open : null,
      suggestions: Array.isArray(d?.suggestions) ? d.suggestions.filter((s: Suggestion) => s && typeof s.id === 'string' && s.kind in { Walk: 1, Run: 1, Cycle: 1 } && Number.isFinite(s.start) && Number.isFinite(s.seconds)) : [],
      handled: Array.isArray(d?.handled) ? d.handled.filter((h: unknown) => typeof h === 'string') : [],
    };
  } catch { return emptyDetect(); }
}

const VERB: Record<string, string> = { Walk: 'walked', Run: 'ran', Cycle: 'cycled', Hike: 'hiked' };
export function suggestionText(s: Suggestion) {
  const verb = VERB[s.kind] ?? 'moved';
  if (s.meters && s.meters > 0) return `Looks like you ${verb} ${(s.meters / 1000).toFixed(1)} km. Save it?`;
  return `Looks like you ${verb} for ${Math.max(1, Math.round(s.seconds / 60))} min. Save it?`;
}

/** Read-time and save-time guard: drop suggestions overlapping a saved activity or the live GPS draft
 *  (the draft becomes the activity itself; if it is discarded, the suggestion shows again with its GPS distance). */
export function visibleSuggestions(list: Suggestion[], saved: Session[], draft: Session | null): Suggestion[] {
  return list.filter((s) => !saved.some((a) => overlaps(s, a)) && !(draft && draft.state !== 'saved' && draftOverlaps(s, draft)));
}
function draftOverlaps(s: Suggestion, d: Session) {
  const last = d.points.at(-1)?.time ?? d.checkpoint;
  return d.start < s.end && s.start < Math.max(last, d.start + 60_000);
}
