export const types = ['Run', 'Walk', 'Cycle', 'Hike'] as const;
export type Kind = (typeof types)[number];
export type Fix = { lat: number; lon: number; time: number; accuracy: number };
export type Point = Fix & { segment: number; meters: number; seconds: number };
export type Session = {
  id: string;
  kind: Kind;
  title: string;
  note: string;
  start: number;
  checkpoint: number;
  meters: number;
  seconds: number;
  points: Point[];
  segment: number;
  state: 'recording' | 'paused' | 'saved';
  source: 'gps' | 'manual';
};
export type Book = {
  draft: Session | null;
  saved: Session[];
  enabled: boolean;
};
export const emptyBook = (): Book => ({
  draft: null,
  saved: [],
  enabled: true,
});
export function session(id: string, kind: Kind, start: number): Session {
  const hour = new Date(start).getHours();
  return {
    id,
    kind,
    start,
    checkpoint: start,
    title:
      (hour < 12 ? 'Morning ' : hour < 18 ? 'Afternoon ' : 'Evening ') +
      kind.toLowerCase(),
    note: '',
    meters: 0,
    seconds: 0,
    points: [],
    segment: 0,
    state: 'recording',
    source: 'gps',
  };
}
export function reliable(p: Fix) {
  return (
    Number.isFinite(p.lat) &&
    Math.abs(p.lat) <= 90 &&
    Number.isFinite(p.lon) &&
    Math.abs(p.lon) <= 180 &&
    Number.isFinite(p.time) &&
    p.accuracy >= 0 &&
    p.accuracy <= 50
  );
}
export function distance(a: Fix, b: Fix) {
  const r = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * r) / 2) ** 2 +
    Math.cos(a.lat * r) *
      Math.cos(b.lat * r) *
      Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)));
}
export function append(s: Session, p: Fix): Session {
  if (s.state !== 'recording' || p.time < s.checkpoint) return s;
  const prev = s.points.at(-1);
  if (prev && p.time <= prev.time) return s;
  if (!reliable(p)) return { ...s, segment: s.segment + 1, checkpoint: p.time };
  let segment = s.segment,
    meters = s.meters,
    seconds = s.seconds;
  if (prev && prev.segment === segment) {
    const dt = (p.time - s.checkpoint) / 1000,
      dm = distance(prev, p);
    if (dt > 45) segment++;
    else if (dm / dt > (s.kind === 'Cycle' ? 30 : 12))
      return { ...s, segment: segment + 1, checkpoint: p.time };
    else if (dm < Math.max(2, Math.min(8, p.accuracy / 2)))
      return { ...s, checkpoint: p.time };
    else {
      meters += dm;
      seconds += dt;
    }
  }
  return {
    ...s,
    segment,
    meters,
    seconds,
    checkpoint: p.time,
    points: [...s.points, { ...p, segment, meters, seconds }],
  };
}
export const km = (m: number) => (m / 1000).toFixed(2);
export function clock(s: number) {
  const n = Math.max(0, Math.round(s));
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
}
export function average(s: Session) {
  if (!s.meters || !s.seconds) return '—';
  return s.kind === 'Cycle'
    ? ((3.6 * s.meters) / s.seconds).toFixed(1) + ' km/h'
    : clock((1000 * s.seconds) / s.meters) + '/km';
}
export function splits(s: Session) {
  const rows: { meters: number; seconds: number }[] = [];
  if (s.source === 'manual') return rows;
  let target = 1000,
    last = 0;
  for (let i = 1; i < s.points.length; i++) {
    const a = s.points[i - 1],
      b = s.points[i];
    while (b.meters >= target && b.meters > a.meters) {
      const t =
        a.seconds +
        ((target - a.meters) / (b.meters - a.meters)) * (b.seconds - a.seconds);
      rows.push({ meters: 1000, seconds: t - last });
      last = t;
      target += 1000;
    }
  }
  const rest = s.meters - (target - 1000);
  if (rest > 0.01) rows.push({ meters: rest, seconds: s.seconds - last });
  return rows;
}
/** days is always indexed by weekday, Sunday first. firstDay is the day the week starts on: 0 Sunday, 1 Monday. */
export function week(saved: Session[], now = new Date(), firstDay: 0 | 1 = 0) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() - firstDay + 7) % 7));
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  const days = Array<number>(7).fill(0);
  let count = 0;
  for (const s of saved)
    if (s.start >= +start && s.start < +end) {
      days[new Date(s.start).getDay()] += s.meters;
      count++;
    }
  return { days, count, total: days.reduce((a, b) => a + b, 0) };
}
export function records(saved: Session[]) {
  let longest = 0,
    fastest = Infinity,
    five = Infinity;
  for (const s of saved.filter((a) => a.kind === 'Run')) {
    longest = Math.max(longest, s.meters);
    const full = splits(s).filter((x) => x.meters === 1000);
    full.forEach((x, i) => {
      fastest = Math.min(fastest, x.seconds);
      if (i >= 4)
        five = Math.min(
          five,
          full.slice(i - 4, i + 1).reduce((a, b) => a + b.seconds, 0),
        );
    });
  }
  return [
    [
      'Fastest kilometre',
      Number.isFinite(fastest)
        ? clock(fastest) + '/km'
        : 'No full kilometre yet',
    ],
    ['Longest run', longest ? km(longest) + ' km' : 'No runs yet'],
    ['5 km record', Number.isFinite(five) ? clock(five) : 'No 5 km run yet'],
  ];
}
