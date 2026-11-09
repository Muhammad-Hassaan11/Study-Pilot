// Dates are plain YYYY-MM-DD strings in the student's profile timezone. All date maths runs on
// these strings (through UTC), never on device-local Date objects.

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function localDate(zone: string, now = Date.now()) {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: zone || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  } catch {
    return new Date(now).toISOString().slice(0, 10);
  }
}

// Minutes since midnight in the zone (for "before 5 pm" and reminder checks).
export function localMinutes(zone: string, now = Date.now()) {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: zone || 'UTC', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
    const get = (type: string) => Number(parts.find(p => p.type === type)?.value ?? 0);
    return get('hour') * 60 + get('minute');
  } catch {
    const d = new Date(now);
    return d.getUTCHours() * 60 + d.getUTCMinutes();
  }
}

const utc = (date: string) => Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const isDate = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && iso(utc(value)) === value;
export const addDays = (date: string, days: number) => iso(utc(date) + days * 86400000);
export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / 86400000);
export const weekday = (date: string) => new Date(utc(date)).getUTCDay();
// Monday of the week that holds the date.
export const weekStart = (date: string) => addDays(date, -((weekday(date) + 6) % 7));

export function addMonths(date: string, months: number, day = Number(date.slice(8, 10))) {
  const y = Number(date.slice(0, 4)), m = Number(date.slice(5, 7)) - 1 + months;
  const year = y + Math.floor(m / 12), month = ((m % 12) + 12) % 12;
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return iso(Date.UTC(year, month, Math.min(day, last)));
}

export function formatRs(amount: number) {
  return `Rs ${Math.abs(Math.round(amount)).toLocaleString('en-US')}`;
}

const day = (date: string) => Number(date.slice(8, 10));
const month = (date: string) => MONTHS[Number(date.slice(5, 7)) - 1];
export const shortDate = (date: string) => `${day(date)} ${month(date).slice(0, 3)}`;
export const longDate = (date: string) => `${DAYS[weekday(date)]}, ${day(date)} ${month(date)}`;
export const dayLabel = (date: string) => `${DAYS[weekday(date)].slice(0, 3)} ${shortDate(date)}`;
export const weekdayShort = (date: string) => DAYS[weekday(date)].slice(0, 3);
export const monthName = (date: string) => month(date);
export const WEEKDAYS = DAYS;

export function dueChip(due: string, today: string): { text: string; overdue: boolean } {
  const gap = daysBetween(today, due);
  if (gap < 0) return { text: `Overdue ${-gap} day${gap === -1 ? '' : 's'}`, overdue: true };
  if (gap === 0) return { text: 'Due today', overdue: false };
  if (gap === 1) return { text: 'Due tomorrow', overdue: false };
  if (gap <= 6) return { text: `Due ${weekdayShort(due)}`, overdue: false };
  return { text: `Due ${shortDate(due)}`, overdue: false };
}

// "9:00 pm" from "21:00".
export function clockLabel(time: string) {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

// The WhatsApp reminder message (spec FR-056).
export function reminderText(name: string, remaining: number, note: string, date: string) {
  return `Hi ${name}! Just a reminder about the ${formatRs(remaining)}${note ? ` for ${note}` : ''} from ${shortDate(date)}. Thanks!`;
}
