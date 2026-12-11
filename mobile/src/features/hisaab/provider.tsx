import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { useFoundation } from '@/features/foundation/provider';
import { useNotifications } from '@/features/rooms/notifications';
import { readPrivate, writePrivate } from '@/features/writing/private-storage';
import { localDate } from './format';
import { activeGoal, summary, type Summary } from './stats';
import { emptyHisaab, parseHisaab, roundUps, saveReport as saveReportIn, serialiseHisaab, type HisaabStore, type ItemInput } from './model';
import { hisaabReminders } from './reminder-plan';
import * as reminders from './reminders';

type Value = {
  // false for device and anonymous accounts: Hisaab needs a connected Google account.
  available: boolean;
  ready: boolean;
  error: string;
  store: HisaabStore;
  today: string;
  zone: string;
  firstName: string;
  summary: Summary | null;
  newId: () => string;
  // Applies a pure change and saves it. Rejects (and keeps the old data) if saving fails.
  update: (change: (s: HisaabStore) => HisaabStore) => Promise<void>;
  saveReport: (date: string, items: Omit<ItemInput, 'id'>[], nothing: boolean) => Promise<{ roundUp: number }>;
  erase: () => Promise<void>;
  retry: () => void;
};

const Context = createContext<Value | null>(null);
const storageKey = (owner: string) => `studypilot.hisaab.v1.${owner}`;

export function HisaabProvider({ children }: { children: ReactNode }) {
  const { account } = useFoundation();
  const owner = account?.kind === 'google' ? account.id : '';
  return <Owned key={account?.id ?? 'none'} owner={owner}>{children}</Owned>;
}

function Owned({ owner, children }: { owner: string; children: ReactNode }) {
  const { profile } = useFoundation();
  const notifications = useNotifications();
  const zone = profile?.timezone || 'UTC';
  const [store, setStore] = useState<HisaabStore>(() => emptyHisaab(owner));
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState(Date.now);
  const current = useRef(store);
  const alive = useRef(true);
  const tail = useRef<Promise<unknown>>(Promise.resolve());

  // Keep "today" right when the app comes back from the background or the day turns.
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => { if (s === 'active') setNow(Date.now()); });
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => { sub.remove(); clearInterval(timer); };
  }, []);
  const today = localDate(zone, now);

  useEffect(() => {
    alive.current = true;
    if (!owner) return () => { alive.current = false; };
    void readPrivate(owner, storageKey(owner))
      .then(raw => {
        if (!alive.current) return;
        current.current = parseHisaab(raw, owner);
        setStore(current.current);
        setReady(true);
      })
      .catch((e: unknown) => {
        if (alive.current) setError(e instanceof Error && /newer version|another account/.test(e.message) ? e.message : 'Hisaab couldn’t open your data on this device. Your saved data has not been changed.');
      });
    return () => { alive.current = false; };
  }, [owner, attempt]);

  const update = useCallback((change: (s: HisaabStore) => HisaabStore) => {
    const work = tail.current.then(async () => {
      if (!alive.current) throw new Error('Account changed.');
      if (!owner) throw new Error('Hisaab needs a connected Google account.');
      const next = change(current.current);
      try { await writePrivate(owner, storageKey(owner), serialiseHisaab(next)); } catch { throw new Error('Couldn’t save. Try again.'); }
      current.current = next;
      if (alive.current) setStore(next);
    });
    tail.current = work.catch(() => {});
    return work;
  }, [owner]);

  const saveReport = useCallback(async (date: string, items: Omit<ItemInput, 'id'>[], nothing: boolean) => {
    let roundUp = 0;
    await update(s => {
      // Safe today at the start of that day, ignoring what this report replaces.
      const without = { ...s, expenses: s.expenses.filter(e => e.date !== date), goalMoves: s.goalMoves.filter(m => !(m.kind === 'roundup' && m.date === date)) };
      const safeAtStart = summary(without, date)?.safeToday ?? 0;
      const goal = activeGoal(s);
      roundUp = goal && s.settings.roundUp.on ? roundUps(items.map(i => i.amount), s.settings.roundUp.step) : 0;
      return saveReportIn(s, date, items.map(i => ({ ...i, id: randomUUID() })), { savedAt: Date.now(), safeAtStart, nothing, roundUp: goal && roundUp ? { goal: goal.id, amount: roundUp, id: randomUUID() } : null });
    });
    return { roundUp };
  }, [update]);

  const erase = useCallback(async () => {
    await update(() => emptyHisaab(owner));
    await reminders.cancelOwner(owner).catch(() => {});
  }, [owner, update]);

  // Evening reminders follow the saved reports and the reminder setting.
  useEffect(() => {
    if (!owner || !ready || !reminders.supported || !notifications.ready || notifications.permission === 'unknown') return;
    let live = true;
    const desired = notifications.permission === 'granted' && notifications.features.hisaabEvening ? hisaabReminders(store, today, zone, Date.now()) : [];
    void reminders.reconcile(owner, desired, () => live && alive.current).catch(() => {});
    return () => { live = false; };
  }, [owner, ready, store, today, zone, notifications.ready, notifications.features.hisaabEvening, notifications.permission]);

  const value = useMemo<Value>(() => ({
    available: !!owner, ready: ready || !owner, error, store, today, zone,
    firstName: (profile?.name ?? '').trim().split(/\s+/)[0] ?? '',
    summary: summary(store, today),
    newId: randomUUID, update, saveReport, erase,
    retry: () => { setError(''); setAttempt(n => n + 1); },
  }), [owner, ready, error, store, today, zone, profile?.name, update, saveReport, erase]);

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useHisaab(): Value {
  const value = useContext(Context);
  if (!value) throw new Error('HisaabProvider missing');
  return value;
}
