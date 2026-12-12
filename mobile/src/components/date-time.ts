// Pure rules for the date and time dropdowns (owner rule 2026-12-12: dates and times are chosen, never typed).
// Values keep the app's formats: dates are YYYY-MM-DD and times are HH:MM in 24 hours.
export type DateParts = { year: number; month: number; day: number };
export type Period = 'AM' | 'PM';
export type TimeParts = { hour: number; minute: number; period: Period };
/** How many years before and after this year the year dropdown offers. */
export type YearRange = { back?: number; ahead?: number };

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const pad = (n: number) => String(n).padStart(2, '0');

export function daysInMonth(year: number, month: number) {
  if (month === 2) return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}
/** A day that does not exist in the month becomes its last day: 31 January to February gives 28 or 29. */
export const clampDay = (d: DateParts): DateParts => ({ ...d, day: Math.min(Math.max(d.day, 1), daysInMonth(d.year, d.month)) });
/** A real day no later than `max`, for screens that only accept past days. */
export function limitDate(d: DateParts, max?: DateParts | null): DateParts {
  const day = clampDay(d);
  return max && formatDate(day) > formatDate(max) ? max : day;
}
export function parseDate(value: string): DateParts | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const [year, month, day] = m.slice(1).map(Number);
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month) ? { year, month, day } : null;
}
export const formatDate = (d: DateParts) => `${String(d.year).padStart(4, '0')}-${pad(d.month)}-${pad(d.day)}`;
/** Last year to five years ahead unless the screen asks for more. A stored year outside that stays in the list. */
export function yearOptions(thisYear: number, selected: number, { back = 1, ahead = 5 }: YearRange = {}) {
  const years = Array.from({ length: back + ahead + 1 }, (_, i) => thisYear - back + i);
  return years.includes(selected) ? years : [...years, selected].sort((a, b) => a - b);
}

export function parseTime(value: string): TimeParts | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!m) return null;
  const hour = Number(m[1]);
  return { hour: hour % 12 || 12, minute: Number(m[2]), period: hour >= 12 ? 'PM' : 'AM' };
}
/** 12 AM is 00:00 and 12 PM is 12:00. */
export const formatTime = (t: TimeParts) => `${pad((t.hour % 12) + (t.period === 'PM' ? 12 : 0))}:${pad(t.minute)}`;
/** Every five minutes plus 59 for "end of the day". Any other stored minute is kept in the list. */
export function minuteOptions(selected: number) {
  const minutes = [...Array.from({ length: 12 }, (_, i) => i * 5), 59];
  return minutes.includes(selected) ? minutes : [...minutes, selected].sort((a, b) => a - b);
}

/** The last month and day the dropdowns offer, given an optional latest date. */
export const lastMonth = (year: number, max?: DateParts | null) => max && year >= max.year ? max.month : 12;
export const lastDay = (year: number, month: number, max?: DateParts | null) =>
  max && year >= max.year && month >= max.month ? max.day : daysInMonth(year, month);

const dayNumber = (d: DateParts) => Date.UTC(d.year, d.month - 1, d.day) / 86_400_000;
const weekdayOf = (n: number) => WEEKDAYS[new Date(n * 86_400_000).getUTCDay()];
const away = (n: number) => n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n > 0 ? `${n} days from now` : `${-n} days ago`;
/** "Sunday, 8 days from now" */
export function dateSentence(date: DateParts, today: DateParts) {
  return `${weekdayOf(dayNumber(date))}, ${away(dayNumber(date) - dayNumber(today))}`;
}
/**
 * "Sunday night, 8 days from now" for a date and time together. Exactly 12:00 AM belongs to the night before,
 * the same as due labels elsewhere, so 11:59 PM on Sunday and 12:00 AM on Monday both read as Sunday night.
 */
export function dateTimeSentence(date: DateParts, time: TimeParts, today: DateParts) {
  const at = formatTime(time), hour = Number(at.slice(0, 2)), day = dayNumber(date) - (at === '00:00' ? 1 : 0);
  const part = at === '00:00' || hour >= 21 ? 'night' : hour < 5 ? 'early morning' : hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  return `${weekdayOf(day)} ${part}, ${away(day - dayNumber(today))}`;
}
/** "11:59 at night". Midnight and noon are named, because 12 AM and 12 PM are easy to mix up. */
export function timeSentence(time: TimeParts) {
  const hour = (time.hour % 12) + (time.period === 'PM' ? 12 : 0);
  if (hour % 12 === 0 && time.minute === 0) return hour ? 'Noon, the middle of the day' : 'Midnight, the start of the day';
  const part = hour < 1 ? 'just after midnight' : hour < 5 ? 'early in the morning' : hour < 12 ? 'in the morning' : hour < 17 ? 'in the afternoon' : hour < 21 ? 'in the evening' : 'at night';
  return `${time.hour}:${pad(time.minute)} ${part}`;
}
