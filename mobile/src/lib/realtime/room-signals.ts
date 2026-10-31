import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { perf } from '@/lib/perf';

type Listener = { signal: (kind: string) => void; live: (live: boolean) => void };
type Entry = { channel: RealtimeChannel; listeners: Set<Listener>; live: boolean };
// supabase.channel() returns the existing channel for a topic, so screens share one per room
// and it is removed only when the last listener leaves.
const rooms = new Map<string, Entry>();

// Signals carry no room content: callers re-read through the membership-checked RPCs.
// 'subscribed' fires on every (re)join so callers can fetch whatever they missed while offline.
export function subscribeRoomSignals(room: string, onSignal: (kind: string) => void, onLive: (live: boolean) => void) {
  if (!supabase) return () => {};
  const client = supabase, listener: Listener = { signal: onSignal, live: onLive };
  let entry = rooms.get(room);
  if (!entry) {
    const started = perf.now();
    const created: Entry = { channel: client.channel('mobile-room:' + room, { config: { private: true } }), listeners: new Set(), live: false };
    created.channel.on('broadcast', { event: 'changed' }, message => {
      const kind = (message.payload as { kind?: unknown } | undefined)?.kind, value = typeof kind === 'string' ? kind : '';
      perf.record('realtime:signal', 0, value || 'unknown');
      for (const l of created.listeners) l.signal(value);
    });
    // A private join sent before the session token reaches Realtime is rejected as anonymous.
    void client.realtime.setAuth().catch(() => {}).then(() => {
      if (rooms.get(room) !== created) return;
      created.channel.subscribe(status => {
        perf.record('realtime:room', perf.now() - started, status);
        created.live = status === 'SUBSCRIBED';
        for (const l of created.listeners) {
          l.live(created.live);
          if (created.live) l.signal('subscribed');
        }
      });
    });
    rooms.set(room, created);
    entry = created;
  }
  const current = entry;
  current.listeners.add(listener);
  if (current.live) { onLive(true); onSignal('subscribed'); }
  return () => {
    current.listeners.delete(listener);
    if (!current.listeners.size && rooms.get(room) === current) {
      rooms.delete(room);
      void client.removeChannel(current.channel);
    }
  };
}
