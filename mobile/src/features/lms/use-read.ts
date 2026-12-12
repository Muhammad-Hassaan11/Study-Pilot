import { useEffect, useEffectEvent, useState } from 'react';
import { usePlannerClock } from '@/features/planner/clock';
import { useLms } from './provider';
import type { LmsSource } from './types';

export type Read<T> = { state: 'loading' } | { state: 'failed' } | { state: 'ready'; value: T };
type Held<T> = { key: string; source: LmsSource; at: number; result: Read<T> };

/** Reads from the source, and again after every change, every minute and when the screen comes back, so a status that
 *  changes with time is current. `key` names what is read: another key starts with the placeholders again.
 *  `now` is the moment of the read, so the words on screen and the status from the source always belong together.
 *  `reload` shows the placeholders and reads again. */
export function useRead<T>(key: string, read: (source: LmsSource) => Promise<T>): { result: Read<T>; now: number; reload: () => void } {
  const { source } = useLms();
  const clock = usePlannerClock();
  const [changes, setChanges] = useState(0);
  const [held, setHeld] = useState<Held<T> | null>(null);
  const run = useEffectEvent((from: LmsSource) => read(from));

  useEffect(() => source?.subscribe(() => setChanges((n) => n + 1)), [source]);
  useEffect(() => {
    if (!source) return;
    let alive = true;
    const at = Date.now();
    const keep = (result: Read<T>) => { if (alive) setHeld({ key, source, at, result }); };
    run(source).then((value) => keep({ state: 'ready', value }), () => keep({ state: 'failed' }));
    return () => { alive = false; };
  }, [source, key, clock, changes]);

  const fits = held !== null && held.key === key && held.source === source;
  return {
    result: fits ? held.result : { state: 'loading' }, now: fits ? held.at : clock,
    reload: () => { setHeld(null); setChanges((n) => n + 1); },
  };
}

type Kept<T> = { key: string; value: T; now: number };
/** For a page that holds the student's own unsaved work: once it has been read, a later failed read keeps what was read,
 *  so the page is never replaced under the student's hands. */
export function useSteadyRead<T>(key: string, read: (source: LmsSource) => Promise<T>): { result: Read<T>; now: number; reload: () => void } {
  const fresh = useRead(key, read);
  const [kept, setKept] = useState<Kept<T> | null>(null);
  const { result } = fresh;
  if (result.state === 'ready' && kept?.value !== result.value) setKept({ key, value: result.value, now: fresh.now });
  if (result.state === 'ready' || kept?.key !== key) return fresh;
  return { ...fresh, result: { state: 'ready', value: kept.value }, now: kept.now };
}
