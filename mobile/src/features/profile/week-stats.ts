// Pure helpers for Profile's "This week" cards (REQ-PRO-005/006). Inputs come from the same stores the
// feature screens read; nothing here is stored. Dates are YYYY-MM-DD in the study timezone; weeks start Monday.

/** Goal shown as n/goal for active days; matches the Overview "active days" card. */
export const ACTIVE_DAYS_GOAL = 3;

const shift = (date: string, days: number) => {
  const d = new Date(date + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/** Monday..Sunday containing `today`. */
export function weekRange(today: string) {
  const day = new Date(today + 'T12:00:00Z').getUTCDay();
  const from = shift(today, -((day + 6) % 7));
  return { from, to: shift(from, 6) };
}

const inRange = (date: string, from: string, to: string) => date >= from && date <= to;

/** Scheduled classes this week: not cancelled, no issue, displayed date (study timezone) inside the week. */
export function countClasses(list: { date: string; cancelled?: boolean; issue?: unknown }[], from: string, to: string) {
  return list.filter((o) => !o.cancelled && !o.issue && inRange(o.date, from, to)).length;
}

/** Credited focus minutes this week (credits carry their study-day date). */
export function focusMinutes(credits: { date: string; seconds: number }[], from: string, to: string) {
  return Math.floor(credits.filter((c) => inRange(c.date, from, to)).reduce((sum, c) => sum + c.seconds, 0) / 60);
}

/** Distinct days this week with at least one workout session (dates already in the study timezone). */
export function activeDays(dates: string[], from: string, to: string) {
  return new Set(dates.filter((d) => inRange(d, from, to))).size;
}

/** Applications still in play: not deleted, drafted, archived, rejected or withdrawn. 'Saved' counts: it is a tracked job on the Career board. */
export function activeApplications(apps: { status: string; archived: boolean; deleted?: boolean; draft?: boolean }[]) {
  return apps.filter((a) => !a.deleted && !a.draft && !a.archived && a.status !== 'Rejected' && a.status !== 'Withdrawn').length;
}

/** "45m", "3h", "3h 20m". */
export function formatFocus(minutes: number) {
  const h = Math.floor(minutes / 60), m = minutes % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}

/** "Degree · Semester N", each part only when set; '' when neither. */
export function profileLine(degree: string | null | undefined, semester: number | null | undefined) {
  return [degree?.trim() || '', semester ? `Semester ${semester}` : ''].filter(Boolean).join(' · ');
}
