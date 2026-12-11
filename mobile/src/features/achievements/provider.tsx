import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { read as readActivities } from '../activities/storage';
import { careerKey, parseCareer } from '../career/model';
import { useClubs } from '../clubs/provider';
import { loadCvs } from '../cv/storage';
import { useFoundation } from '../foundation/provider';
import { useHisaab } from '../hisaab/provider';
import { parseJournal } from '../journal/model';
import { usePlanner } from '../planner/provider';
import { readPrivate } from '../writing/private-storage';
import {
  achievementsKey, countExams, countInterviews, countJournal, dataFrom, dequeueUnlocks, emptyPending, enqueueUnlocks, evaluate, forOwner, pendingFor, progressAll, longestRunMeters, parseUnlocked, reconcile, totalMeters,
  type AchievementData, type Pending, type Tagged, type Unlocked,
} from './model';

type Local = { [K in 'cvCount' | 'longestRunMeters' | 'totalMeters' | 'interviewCount' | 'journalCount']: number | null };
// 'failed' = storage could not be read: never treated as a first run, never overwritten.
type Stored = Unlocked | null | 'failed';

const nowMs = () => Date.now();
const TTL = 15000;
// Device reads decrypt CVs, activities and the journal, so they are shared and throttled per owner.
let cache: { owner: string; at: number; value: Local } | null = null;
let inflight: { owner: string; promise: Promise<Local> } | null = null;

// Shared by every hook instance: whichever instance persists a fresh unlock feeds the one toast host.
let pending: Pending = emptyPending;
const listeners = new Set<() => void>();
const NONE: string[] = [];
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
const snapshot = () => pending;
function setPending(next: Pending) {
  if (next === pending) return;
  pending = next;
  listeners.forEach((fn) => fn());
}

/**
 * Drop cached counts so the next focus re-reads the device stores. Save paths (new CV, finished
 * activity, journal entry, career change) may call this later; nothing calls it yet.
 */
export function invalidateAchievementCounts(owner?: string) {
  if (!owner || cache?.owner === owner) cache = null;
  if (!owner || inflight?.owner === owner) inflight = null;
}

// Each source is isolated: a failure makes only that source unknown (null), never the whole load.
async function attempt<T>(work: () => Promise<T> | T): Promise<T | null> {
  try {
    return await work();
  } catch {
    return null;
  }
}

async function loadLocal(owner: string): Promise<Local> {
  const [cvs, book, career, journal] = await Promise.all([
    attempt(() => loadCvs(owner)),
    attempt(() => readActivities(owner)),
    attempt(async () => countInterviews(parseCareer(await AsyncStorage.getItem(careerKey(owner)), owner).applications)),
    attempt(async () => countJournal(parseJournal(await readPrivate(owner, `studypilot.journal.v1.${owner}`), owner).entries)),
  ]);
  return {
    cvCount: cvs ? cvs.length : null,
    longestRunMeters: book ? longestRunMeters(book.saved) : null,
    totalMeters: book ? totalMeters(book.saved) : null,
    interviewCount: career,
    journalCount: journal,
  };
}
/** Shared, throttled device counts (CVs, runs, interviews, journal); also used by Profile's My spaces. */
export function fetchLocal(owner: string) {
  if (cache && cache.owner === owner && nowMs() - cache.at < TTL) return Promise.resolve(cache.value);
  if (inflight && inflight.owner === owner) return inflight.promise;
  const promise = loadLocal(owner).then((value) => {
    cache = { owner, at: nowMs(), value };
    return value;
  }).finally(() => {
    if (inflight?.promise === promise) inflight = null;
  });
  inflight = { owner, promise };
  return promise;
}

/** Reads existing providers/stores and returns earned badges plus the next one to chase. */
export function useAchievements() {
  const { account } = useFoundation();
  const owner = account?.id ?? '';
  const planner = usePlanner();
  const clubs = useClubs();
  const hisaab = useHisaab();
  const [localState, setLocal] = useState<Tagged<Local> | null>(null);
  const [storedState, setStored] = useState<Tagged<Stored> | null>(null);
  const queue = useSyncExternalStore(subscribe, snapshot, snapshot);
  const [retry, setRetry] = useState(0);

  // State loaded for another account is ignored (owner isolation).
  const local = forOwner(localState, owner);
  const stored = forOwner(storedState, owner);
  const newlyUnlocked = pendingFor(queue, owner, NONE);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (!owner) return;
      void fetchLocal(owner).then((value) => {
        if (active) setLocal({ owner, value });
      }).catch(() => {});
      // A failed unlock-map read is retried on the next focus.
      setRetry((n) => n + 1);
      return () => {
        active = false;
      };
    }, [owner]),
  );

  useEffect(() => {
    let active = true;
    if (!owner) return;
    AsyncStorage.getItem(achievementsKey(owner)).then(
      (raw) => { if (active) setStored({ owner, value: parseUnlocked(raw) }); },
      () => { if (active) setStored({ owner, value: 'failed' }); },
    );
    return () => {
      active = false;
    };
  }, [owner, retry]);

  // Clubs: a failed fetch with no cache leaves the list empty, so the club rule simply cannot unlock.
  const ready = !!owner && !!local && stored !== undefined && stored !== 'failed' && (planner.ready || !!planner.error) && (hisaab.ready || !!hisaab.error) && (clubs.ready || !clubs.available);
  // Sources that are unknown (failed or errored) count as 0, so only their badges stay locked.
  const data: AchievementData = dataFrom({
    ...local,
    clubCount: clubs.clubs.length,
    examCount: planner.ready ? countExams(planner.data.deadlines) : null,
    expenseCount: hisaab.ready ? hisaab.store.expenses.length : null,
  });
  const { cvCount, longestRunMeters: run, totalMeters: meters, interviewCount, journalCount, clubCount, examCount, expenseCount } = data;

  useEffect(() => {
    if (!ready || stored === undefined) return;
    let active = true;
    // Deferred so state updates happen in a callback, not synchronously in the effect body.
    void Promise.resolve().then(() => {
      if (!active) return;
      const result = reconcile({ cvCount, longestRunMeters: run, totalMeters: meters, interviewCount, journalCount, clubCount, examCount, expenseCount }, stored, nowMs());
      if (!result.changed) return;
      setStored({ owner, value: result.map });
      if (result.fresh.length) setPending(enqueueUnlocks(pending, owner, result.fresh));
      void AsyncStorage.setItem(achievementsKey(owner), JSON.stringify(result.map)).catch(() => {});
    });
    return () => {
      active = false;
    };
  }, [ready, stored, owner, cvCount, run, meters, interviewCount, journalCount, clubCount, examCount, expenseCount]);

  const unlockedMap = stored && stored !== 'failed' ? stored : {};
  const view = evaluate(data, unlockedMap);
  const all = progressAll(data, unlockedMap);
  /** Removes only the ids that were actually shown. */
  const acknowledge = useCallback((ids: string[]) => setPending(dequeueUnlocks(pending, owner, ids)), [owner]);
  return { ready, earned: view.earned, latest: view.latest, next: view.next, all, newlyUnlocked, acknowledge };
}
