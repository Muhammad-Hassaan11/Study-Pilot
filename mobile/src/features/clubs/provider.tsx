import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getNetworkStateAsync } from 'expo-network';
import { supabase } from '@/lib/supabase';
import { useTopicSignals } from '@/lib/realtime/room-signals';
import { useFoundation } from '../foundation/provider';
import { useNotifications } from '../rooms/notifications';
import { readPrivate, writePrivate } from '../writing/private-storage';
import type { ClubEvent, ClubSummary } from './model';
import * as reminders from './reminder-platform';
import { forgetMediaUrls } from './media';

type Reminder = { club: string; event: string; at: number };
type Value = {
  clubs: ClubSummary[]; ready: boolean; loading: boolean; error: string; available: boolean; unread: number;
  refresh: () => Promise<void>;
  request: <T>(action: string, args?: Record<string, unknown>) => Promise<T>;
  reminded: (event: string) => boolean;
  toggleReminder: (club: string, event: ClubEvent) => Promise<boolean>;
};
const Context = createContext<Value | null>(null);
const LEAD = 30 * 60000;

export function ClubsProvider({ children }: { children: ReactNode }) {
  const { account } = useFoundation();
  return <Owned key={account?.id ?? 'signed-out'} owner={account?.id ?? ''} available={account?.kind === 'google' && !!supabase}>{children}</Owned>;
}

function Owned({ owner, available, children }: { owner: string; available: boolean; children: ReactNode }) {
  const notifications = useNotifications();
  const [clubs, setClubs] = useState<ClubSummary[]>([]), [ready, setReady] = useState(false), [loading, setLoading] = useState(available), [error, setError] = useState('');
  const [reminderList, setReminderList] = useState<Reminder[]>([]);
  const alive = useRef(true), refreshing = useRef(false);
  const cacheKey = `studypilot.clubs.v1.${owner}`, reminderKey = `studypilot.club-reminders.v1.${owner}`;
  useEffect(() => { alive.current = true; return () => { alive.current = false; forgetMediaUrls(); }; }, []);

  const request = useCallback(async <T,>(action: string, args: Record<string, unknown> = {}): Promise<T> => {
    if (!available || !supabase) throw new Error('Clubs need a connected Google account.');
    const network = await getNetworkStateAsync().catch(() => null);
    if (network && (network.isConnected === false || network.isInternetReachable === false)) throw new Error('You are offline. Connect to the internet and try again.');
    const { data, error: failure } = await supabase.rpc('mobile_clubs_api', { action, args });
    if (!alive.current) throw new Error('Your account changed. Reopen Clubs.');
    if (failure) {
      if (['PGRST202', 'PGRST205', '42883', '42P01'].includes(failure.code)) throw new Error('Clubs need a server update. Please try again after the update.');
      throw new Error(['42501', '28000', '22023', '40001', 'P0002'].includes(failure.code) ? failure.message : 'Clubs could not connect. Check your connection and retry.');
    }
    return data as T;
  }, [available]);

  const refresh = useCallback(async () => {
    if (!available || refreshing.current) return;
    refreshing.current = true;
    try {
      const list = await request<ClubSummary[]>('list');
      if (!alive.current) return;
      setClubs(list); setError(''); setReady(true);
      void writePrivate(owner, cacheKey, JSON.stringify(list)).catch(() => {});
    } catch (e) {
      if (alive.current) { setError((e as Error).message); setReady(true); }
    } finally { refreshing.current = false; if (alive.current) setLoading(false); }
  }, [available, request, owner, cacheKey]);

  // Show the last list from this device first, then refresh from the server.
  useEffect(() => {
    if (!available) return;
    void readPrivate(owner, cacheKey).then(raw => { if (raw && alive.current) { setClubs(JSON.parse(raw)); setReady(true); } }).catch(() => {}).finally(() => { void refresh(); });
    void AsyncStorage.getItem(reminderKey).then(raw => { if (raw && alive.current) setReminderList(JSON.parse(raw)); }).catch(() => {});
    const timer = setInterval(() => { if (AppState.currentState === 'active') void refresh(); }, 30000);
    const sub = AppState.addEventListener('change', s => { if (s === 'active') void refresh(); });
    return () => { clearInterval(timer); sub.remove(); };
  }, [available, owner, cacheKey, reminderKey, refresh]);
  const topics = useMemo(() => clubs.map(c => 'mobile-club:' + c.id), [clubs]);
  useTopicSignals(topics, ['mobile_clubs', 'mobile_club_members', 'mobile_club_messages', 'mobile_club_events'], () => { void refresh(); });

  // Device reminders 30 minutes before events the user asked to be reminded about.
  const deviceOn = notifications.preferences.device && notifications.permission === 'granted';
  const clubsOn = notifications.features.clubs;
  useEffect(() => {
    if (!owner || !reminders.supported || !notifications.ready || notifications.permission === 'unknown') return;
    let current = true;
    const desired = deviceOn && clubsOn ? reminderList.map(r => ({ id: `club:${owner}:${r.event}`, target: `club-event:${r.club}:${r.event}`, at: r.at, title: '', timezone: 'UTC' })) : [];
    void reminders.reconcile(owner, desired, () => current).catch(() => {});
    return () => { current = false; };
  }, [owner, reminderList, deviceOn, clubsOn, notifications.ready, notifications.permission]);

  const reminded = useCallback((event: string) => reminderList.some(r => r.event === event), [reminderList]);
  const toggleReminder = useCallback(async (club: string, event: ClubEvent) => {
    const on = !reminderList.some(r => r.event === event.id);
    if (on && !deviceOn) await notifications.enableDevice();
    const next = on ? [...reminderList.filter(r => r.at > Date.now()), { club, event: event.id, at: Math.max(Date.now() + 60000, event.startsAt - LEAD) }] : reminderList.filter(r => r.event !== event.id);
    setReminderList(next);
    await AsyncStorage.setItem(reminderKey, JSON.stringify(next));
    return on;
  }, [reminderList, deviceOn, notifications, reminderKey]);

  const unread = clubs.reduce((sum, c) => sum + c.unread, 0);
  return <Context.Provider value={{ clubs, ready, loading, error, available, unread, refresh, request, reminded, toggleReminder }}>{children}</Context.Provider>;
}

export function useClubs() {
  const value = useContext(Context);
  if (!value) throw new Error('ClubsProvider is missing.');
  return value;
}
