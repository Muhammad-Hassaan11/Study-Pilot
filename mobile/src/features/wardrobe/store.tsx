// Wardrobe provider (spec mobile/025). Local-first: encrypted on the device per account (plan §1).
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { randomUUID } from 'expo-crypto';
import { useFoundation } from '@/features/foundation/provider';
import { readPrivate, writePrivate } from '@/features/writing/private-storage';
import { parseWardrobe, emptyWardrobe, type WardrobeStore } from './model';
import type { Shot } from './photo';

const key = (owner: string) => 'studypilot.wardrobe.v1.' + owner;
type Value = {
  ready: boolean; owner: string; store: WardrobeStore; firstName: string; today: string;
  update: (change: (s: WardrobeStore) => WardrobeStore) => Promise<WardrobeStore>;
  newId: () => string;
  // The photo waiting on the review screen (kept in memory only).
  pending: Shot | null; setPending: (s: Shot | null) => void;
};
const Context = createContext<Value | null>(null);
const localDate = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

export function WardrobeProvider({ children }: { children: ReactNode }) {
  const { account, profile } = useFoundation();
  const owner = account?.id ?? '';
  const [store, setStore] = useState<WardrobeStore>(emptyWardrobe(owner));
  const [ready, setReady] = useState(false), [pending, setPending] = useState<Shot | null>(null);
  const latest = useRef(store), queue = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    let alive = true;
    if (!owner) return;
    void readPrivate(owner, key(owner)).catch(() => null).then(raw => {
      if (!alive) return;
      const s = parseWardrobe(raw, owner); latest.current = s; setStore(s); setReady(true);
    });
    return () => { alive = false; };
  }, [owner]);

  const update = useCallback((change: (s: WardrobeStore) => WardrobeStore) => {
    const run = queue.current.catch(() => {}).then(async () => {
      const next = change(latest.current);
      if (next === latest.current) return next;
      try { await writePrivate(owner, key(owner), JSON.stringify(next)); } catch { throw new Error('Couldn’t save on this phone. Try again.'); }
      latest.current = next; setStore(next);
      return next;
    });
    queue.current = run;
    return run;
  }, [owner]);

  return <Context.Provider value={{
    ready: ready && !!owner && store.owner === owner, owner, store, firstName: (profile?.name ?? '').trim().split(/\s+/)[0] ?? '', today: localDate(),
    update, newId: () => randomUUID(), pending, setPending,
  }}>{children}</Context.Provider>;
}

export function useWardrobe() {
  const v = useContext(Context);
  if (!v) throw new Error('WardrobeProvider is missing.');
  return v;
}
