import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useFoundation } from '@/features/foundation/provider';
import { validTimezone } from '@/features/foundation/model';
import { demoViewFor } from './access';
import { closeOnPhone, openOnPhone, startOnPhone } from './demo/device';
import type { DemoSource } from './demo/source';
import type { LmsSource, LmsView } from './types';

type Lms = {
  source: LmsSource | null; ready: boolean; view: LmsView | null; zone: string;
  /** The side the account's role decides, or null when it may choose. */
  side: LmsView | null;
  startDemo: (view: LmsView) => Promise<void>; reset: () => Promise<void>; remove: () => Promise<void>;
};
const Context = createContext<Lms | null>(null);

/** Mounted only in app/lms/_layout.tsx. Another account remounts everything below it. */
export function LmsProvider({ children }: { children: ReactNode }) {
  const { account, profile } = useFoundation();
  const owner = account?.id ?? '', zone = profile?.timezone && validTimezone(profile.timezone) ? profile.timezone : 'UTC';
  return <OwnerLms key={owner} owner={owner} zone={zone} side={demoViewFor(profile?.role)}>{children}</OwnerLms>;
}

function OwnerLms({ owner, zone, side, children }: { owner: string; zone: string; side: LmsView | null; children: ReactNode }) {
  const [source, setSource] = useState<DemoSource | null>(null);
  const [ready, setReady] = useState(!owner);
  const [firstZone] = useState(zone);
  // One ticket per mount, so a result that arrives after the account changed is closed and dropped.
  const run = useRef<object | null>(null);
  const held = useRef<DemoSource | null>(null);

  const take = useCallback((next: DemoSource | null, ticket: object | null) => {
    if (!ticket || ticket !== run.current) { if (next) closeOnPhone(next); return; }
    if (held.current && held.current !== next) closeOnPhone(held.current);
    held.current = next;
    setSource(next);
    setReady(true);
  }, []);

  useEffect(() => {
    const ticket = {};
    run.current = ticket;
    if (owner) void openOnPhone(owner, firstZone, side).catch(() => null).then((next) => take(next, ticket));
    return () => {
      run.current = null;
      if (held.current) closeOnPhone(held.current);
      held.current = null;
    };
  }, [owner, firstZone, side, take]);
  useEffect(() => { source?.setZone(zone); }, [source, zone]);
  // The class is asked for news only while the LMS is on screen: not in the background, and not under another screen.
  useFocusEffect(useCallback(() => {
    if (!source) return;
    const tell = () => source.classroom.active(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
    tell();
    const listener = AppState.addEventListener('change', tell);
    return () => { listener.remove(); source.classroom.active(false); };
  }, [source]));

  const value: Lms = {
    source, ready, view: source?.views[0] ?? null, zone, side,
    async startDemo(view) {
      if (!owner) return;
      const ticket = run.current;
      take(await startOnPhone(owner, zone, view), ticket);
    },
    async reset() { await source?.reset(); },
    async remove() {
      if (!source) return;
      const ticket = run.current;
      await source.remove();
      take(null, ticket);
    },
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useLms(): Lms {
  const value = useContext(Context);
  if (!value) throw new Error('LmsProvider is missing.');
  return value;
}
