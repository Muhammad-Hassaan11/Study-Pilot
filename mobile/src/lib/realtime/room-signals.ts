import { supabase } from '@/lib/supabase';

// Signals carry no room content: callers re-read through the membership-checked RPCs.
// 'subscribed' fires on every (re)join so callers can fetch whatever they missed while offline.
export function subscribeRoomSignals(room: string, onSignal: (kind: string) => void, onLive: (live: boolean) => void) {
  if (!supabase) return () => {};
  const client = supabase;
  const channel = client
    .channel('mobile-room:' + room, { config: { private: true } })
    .on('broadcast', { event: 'changed' }, message => {
      const kind = (message.payload as { kind?: unknown } | undefined)?.kind;
      onSignal(typeof kind === 'string' ? kind : '');
    })
    .subscribe(status => {
      onLive(status === 'SUBSCRIBED');
      if (status === 'SUBSCRIBED') onSignal('subscribed');
    });
  return () => { void client.removeChannel(channel); };
}
