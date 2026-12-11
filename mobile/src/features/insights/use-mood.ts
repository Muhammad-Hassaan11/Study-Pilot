import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { notePlainText } from '../notes/rich-content';
import { addDays, monday } from '../planner/time';
import { writePrivate } from '../writing/private-storage';
import { moodKey, weeklyMood, type WeekMood } from './mood';

type Entry = { date: string; body: string; title: string; updatedAt: number };

// Per-owner serialized queue: a write started before a clear can never recreate the key afterwards.
const queues = new Map<string, Promise<void>>();
const generation = new Map<string, number>();
const gen = (owner: string) => generation.get(owner) ?? 0;
const enqueue = (owner: string, job: () => Promise<void>) => {
  const next = (queues.get(owner) ?? Promise.resolve()).then(job).catch(() => {});
  queues.set(owner, next);
  return next;
};

export function clearMood(owner: string): Promise<void> {
  if (!owner) return Promise.resolve();
  generation.set(owner, gen(owner) + 1);
  return enqueue(owner, () => AsyncStorage.removeItem(moodKey(owner)));
}
function saveMood(owner: string, list: WeekMood[]) {
  const mine = gen(owner);
  return enqueue(owner, async () => {
    if (gen(owner) !== mine) return;
    if (!list.length) { await AsyncStorage.removeItem(moodKey(owner)); return; }
    await writePrivate(owner, moodKey(owner), JSON.stringify(list));
  });
}

/** Weekly mood aggregates from local journal entries, computed in an effect only when `enabled`. Never calls the network. */
export function useMoodInsights(owner: string, enabled: boolean, ready: boolean, entries: Entry[], today: string): WeekMood[] {
  const [weeks, setWeeks] = useState<{ owner: string; list: WeekMood[] } | null>(null);
  const latest = useRef(entries);
  const written = useRef('');
  const sig = `${entries.length}:${entries.reduce((m, e) => Math.max(m, e.updatedAt), 0)}`;
  useEffect(() => { latest.current = entries; });
  // Switching off (or leaving) drops what was computed, so re-enabling never flashes old data.
  useEffect(() => () => { if (enabled) { setWeeks(null); written.current = ''; } }, [enabled]);
  useEffect(() => {
    if (!enabled || !ready || !owner) return;
    let live = true;
    const handle = setTimeout(() => {
      try {
        const from = addDays(monday(today), -35);
        const recent = latest.current.filter((e) => e.date >= from && e.date <= today);
        const list = weeklyMood(recent.map((e) => ({ date: e.date, text: `${e.title} ${notePlainText(e.body)}` })), today);
        if (!live) return;
        setWeeks({ owner, list });
        const json = JSON.stringify(list);
        if (json !== written.current) { written.current = json; void saveMood(owner, list); }
      } catch { /* silent: the card just stays hidden */ }
    }, 0);
    return () => { live = false; clearTimeout(handle); };
  }, [enabled, ready, owner, sig, today]);
  return enabled && weeks && weeks.owner === owner ? weeks.list : [];
}
