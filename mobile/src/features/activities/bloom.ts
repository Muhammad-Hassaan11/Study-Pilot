// Weekly Bloom (spec mobile/026, REQ-ACT-028): pure geometry and summaries for the Activities home. No React imports.
import { splits, type Session } from './model.ts';

export const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const C = 180, INNER = 62, MIN = 150, MAX = 178;

// One rounded petal per weekday, Sunday at the top, clockwise. Length grows with the day's distance;
// rest days keep the minimum length so the flower always reads as seven petals.
export function petals(days: number[]) {
  const top = Math.max(1, ...days);
  return days.map((m, i) => {
    const len = m > 0 ? MIN + (MAX - MIN) * Math.sqrt(m / top) : MIN - 8;
    const a = (i * 360) / 7, rad = ((a - 90) * Math.PI) / 180;
    const w = 64;
    // local petal pointing up from the centre, then rotated by `a`
    const d = `M ${-w * 0.55} ${-INNER + 6} C ${-w * 1.25} ${-len * 0.55} ${-w * 1.05} ${-len} 0 ${-len} C ${w * 1.05} ${-len} ${w * 1.25} ${-len * 0.55} ${w * 0.55} ${-INNER + 6} Z`;
    const at = (r: number) => ({ x: C + Math.cos(rad) * r, y: C + Math.sin(rad) * r });
    return { day: i, meters: m, active: m > 0, d, rotate: a, value: at(len * 0.66), letter: at(len - 20) };
  });
}
export const BLOOM_VIEW = 360;

export function totals(saved: Session[], from: number, to: number) {
  let seconds = 0;
  for (const s of saved) if (s.start >= from && s.start < to) seconds += s.seconds;
  return { seconds, totalMeters: saved.reduce((a, s) => a + s.meters, 0) };
}

export function duration(seconds: number) {
  const h = Math.floor(seconds / 3600), m = Math.round((seconds % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m`;
}

// Badges: longest run, fastest 5 km and total distance. Empty values say so (no invented numbers).
export function badges(saved: Session[]) {
  let longest = 0, five = Infinity;
  for (const s of saved.filter(a => a.kind === 'Run')) {
    longest = Math.max(longest, s.meters);
    const full = splits(s).filter(x => x.meters === 1000);
    for (let i = 4; i < full.length; i++) five = Math.min(five, full.slice(i - 4, i + 1).reduce((a, b) => a + b.seconds, 0));
  }
  const total = saved.reduce((a, s) => a + s.meters, 0);
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  return [
    { value: longest ? `${(longest / 1000).toFixed(1)} km` : '—', label: 'longest' },
    { value: Number.isFinite(five) ? mmss(five) : '—', label: 'fastest 5K' },
    { value: `${Math.round(total / 1000)} km`, label: 'total' },
  ];
}

// A small route line for a list row from the session's own GPS points (w×h box); manual entries get a gentle wave.
export function squiggle(s: Session, w = 72, h = 30) {
  const pts = s.points.filter((_, i, a) => a.length < 60 || i % Math.ceil(a.length / 60) === 0);
  if (pts.length < 2) return `M 4 ${h / 2} C ${w * 0.3} 4 ${w * 0.45} ${h - 4} ${w * 0.6} ${h / 2} S ${w - 10} 6 ${w - 4} ${h / 2}`;
  const xs = pts.map(p => p.lon), ys = pts.map(p => p.lat);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const k = Math.min((w - 8) / Math.max(1e-9, maxX - minX), (h - 8) / Math.max(1e-9, maxY - minY));
  const ox = (w - (maxX - minX) * k) / 2, oy = (h - (maxY - minY) * k) / 2;
  return pts.map((p, i) => `${i ? 'L' : 'M'} ${(ox + (p.lon - minX) * k).toFixed(1)} ${(oy + (maxY - p.lat) * k).toFixed(1)}`).join(' ');
}
