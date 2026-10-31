import { validDate } from "../courses/model.ts";
import { validTimezone } from "../foundation/model.ts";
export type Fold = "" | "earlier" | "later";
const formatters = new Map<string, Intl.DateTimeFormat>();
function formatter(zone: string) {
  let value = formatters.get(zone);
  if (!value) {
    value = new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    formatters.set(zone, value);
  }
  return value;
}
// formatToParts is slow on Hermes/Android; reminder planning repeats the same instants many times.
// Results are pure for a given zone, so cache them (bounded) and hand out copies.
const LIMIT = 20000;
const partsCache = new Map<string, { date: string; time: string }>();
export function localParts(instant: number, zone: string) {
  const key = zone + "|" + instant;
  let value = partsCache.get(key);
  if (!value) {
    const p = Object.fromEntries(
      formatter(zone)
        .formatToParts(instant)
        .map((p) => [p.type, p.value]),
    );
    value = {
      date: p.year + "-" + p.month + "-" + p.day,
      time: p.hour + ":" + p.minute,
    };
    if (partsCache.size >= LIMIT) partsCache.clear();
    partsCache.set(key, value);
  }
  return { date: value.date, time: value.time };
}
export const validTime = (value: string) =>
  /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
export const minutes = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
export function addDays(date: string, days: number) {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export const weekday = (date: string) =>
  new Date(date + "T12:00:00Z").getUTCDay();
export const monday = (date: string) =>
  addDays(date, -((weekday(date) + 6) % 7));
export function dateLabel(
  date: string,
  options: Intl.DateTimeFormatOptions = {
    weekday: "long",
    day: "numeric",
    month: "long",
  },
) {
  return new Date(date + "T12:00:00Z").toLocaleDateString("en-GB", {
    ...options,
    timeZone: "UTC",
  });
}
// Sample timezone offsets on both sides of the date, then round-trip every candidate.
// This handles fractional offsets and DST folds without trusting the device timezone.
const candidatesCache = new Map<string, number[]>();
export function localCandidates(
  date: string,
  time: string,
  zone: string,
): number[] {
  const key = zone + "|" + date + "|" + time;
  let values = candidatesCache.get(key);
  if (!values) {
    values = computeCandidates(date, time, zone);
    if (candidatesCache.size >= LIMIT) candidatesCache.clear();
    candidatesCache.set(key, values);
  }
  return [...values];
}
function computeCandidates(date: string, time: string, zone: string): number[] {
  if (!validDate(date) || !validTime(time) || !validTimezone(zone)) return [];
  const wall = Date.parse(date + "T" + time + ":00Z");
  const offsets = new Set<number>();
  for (let h = -36; h <= 36; h += 6) {
    const sample = wall + h * 3600000;
    const p = localParts(sample, zone);
    offsets.add(Date.parse(p.date + "T" + p.time + ":00Z") - sample);
  }
  return [...offsets]
    .map((offset) => wall - offset)
    .filter((value) => {
      const p = localParts(value, zone);
      return p.date === date && p.time === time;
    })
    .sort((a, b) => a - b);
}
export function resolveLocal(
  date: string,
  time: string,
  zone: string,
  fold: Fold = "",
) {
  if (!validDate(date))
    throw new Error("Use a real date in YYYY-MM-DD format.");
  if (!validTime(time)) throw new Error("Use a time in 24-hour HH:MM format.");
  if (!validTimezone(zone)) throw new Error("Enter a valid IANA timezone.");
  const values = localCandidates(date, time, zone);
  if (!values.length)
    throw new Error(
      "This local time does not exist because the clocks change. Choose another time.",
    );
  if (values.length > 1 && !fold)
    throw new Error(
      "This local time happens twice. Choose the earlier or later time.",
    );
  return fold === "later" ? values[values.length - 1] : values[0];
}
export function dueLabel(due: number, now: number, zone: string) {
  if (due === now) return "Due now";
  const p = localParts(due, zone),
    today = localParts(now, zone).date;
  const day =
    p.date === today
      ? "Today"
      : p.date === addDays(today, 1)
        ? "Tomorrow"
        : p.date === addDays(today, -1)
          ? "Yesterday"
          : dateLabel(p.date, {
              weekday: "short",
              day: "numeric",
              month: "short",
            });
  return day + " · " + p.time;
}
export const exactDue = (due: number, zone: string) =>
  new Date(due).toLocaleString("en-GB", {
    timeZone: zone,
    dateStyle: "full",
    timeStyle: "short",
  }) +
  " · " +
  zone;
