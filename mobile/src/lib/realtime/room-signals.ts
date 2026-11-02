import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { perf } from '@/lib/perf';

type Listener = { signal: (kind: string) => void; live: (live: boolean) => void };
type Entry = { channel: RealtimeChannel; listeners: Set<Listener>; live: boolean };
// supabase.channel() returns the existing channel for a topic, so screens share one per room or club
// and it is removed only when the last listener leaves.
const topics = new Map<string, Entry>();

// Signals carry no room content: callers re-read through the membership-checked RPCs.
// 'subscribed' fires on every (re)join so callers can fetch whatever they missed while offline.
export function subscribeRoomSignals(room: string, onSignal: (kind: string) => void, onLive: (live: boolean) => void) {
  return subscribeTopic('mobile-room:' + room, onSignal, onLive);
}
export function subscribeTopic(topic: string, onSignal: (kind: string) => void, onLive: (live: boolean) => void) {
  if (!supabase) return () => {};
  const client = supabase, listener: Listener = { signal: onSignal, live: onLive };
  let entry = topics.get(topic);
  if (!entry) {
    const started = perf.now();
    const created: Entry = { channel: client.channel(topic, { config: { private: true } }), listeners: new Set(), live: false };
    // One save can write several rows; deliver each kind once per short burst.
    const burst = new Set<string>();
    let flush: ReturnType<typeof setTimeout> | null = null;
    created.channel.on('broadcast', { event: 'changed' }, message => {
      const kind = (message.payload as { kind?: unknown } | undefined)?.kind, value = typeof kind === 'string' ? kind : '';
      perf.record('realtime:signal', 0, value || 'unknown');
      burst.add(value);
      flush ??= setTimeout(() => {
        flush = null;
        const kinds = [...burst];
        burst.clear();
        for (const l of created.listeners) for (const k of kinds) l.signal(k);
      }, 150);
    });
    // A private join sent before the session token reaches Realtime is rejected as anonymous.
    void client.realtime.setAuth().catch(() => {}).then(() => {
      if (topics.get(topic) !== created) return;
      created.channel.subscribe(status => {
        perf.record('realtime:room', perf.now() - started, status);
        created.live = status === 'SUBSCRIBED';
        for (const l of created.listeners) {
          l.live(created.live);
          if (created.live) l.signal('subscribed');
        }
      });
    });
    topics.set(topic, created);
    entry = created;
  }
  const current = entry;
  current.listeners.add(listener);
  if (current.live) { onLive(true); onSignal('subscribed'); }
  return () => {
    current.listeners.delete(listener);
    if (!current.listeners.size && topics.get(topic) === current) {
      topics.delete(topic);
      void client.removeChannel(current.channel);
    }
  };
}

const foreground = () => AppState.currentState === 'active' || AppState.currentState === null;
// Calls onChange when any of the rooms reports one of the given kinds while the app is in front.
// Include 'subscribed' to also refetch after every (re)join.
export function useRoomSignals(rooms: readonly string[], kinds: readonly string[], onChange: () => void) {
  useTopicSignals(rooms.map(room => 'mobile-room:' + room), kinds, onChange);
}
export function useTopicSignals(topics: readonly string[], kinds: readonly string[], onChange: () => void) {
  const latest = useRef(onChange);
  useEffect(() => { latest.current = onChange; });
  const roomKey = [...new Set(topics)].sort().join(','), kindKey = kinds.join(',');
  useEffect(() => {
    if (!roomKey) return;
    const wanted = new Set(kindKey.split(','));
    const stops = roomKey.split(',').map(topic => subscribeTopic(topic, kind => { if (wanted.has(kind) && foreground()) latest.current(); }, () => {}));
    return () => { for (const stop of stops) stop(); };
  }, [roomKey, kindKey]);
}