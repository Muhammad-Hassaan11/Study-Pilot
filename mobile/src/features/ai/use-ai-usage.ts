import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useFoundation } from '../foundation/provider';
import { aiUsageKey, nextAiUsage, parseAiUsage, type AiUsage, type AiUsageKey } from './usage-preferences';

type Tagged = { owner: string; value: AiUsage };

/** Per-account "Kaivo AI can use" switches. The AI does not read them yet (REQ-PRO-011). value is null until loaded. */
export function useAiUsage() {
  const { account } = useFoundation();
  const owner = account?.id ?? '';
  const [state, setState] = useState<Tagged | null>(null);
  const live = useRef({ owner, value: null as AiUsage | null });
  const chain = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let active = true;
    live.current = { owner, value: null };
    if (!owner) return;
    // A read failure stays not-ready (retried on next mount or owner change); only null/corrupt data gives defaults.
    AsyncStorage.getItem(aiUsageKey(owner)).then((raw) => {
      if (!active) return;
      const value = parseAiUsage(raw);
      live.current = { owner, value };
      setState({ owner, value });
    }, () => {});
    return () => {
      active = false;
    };
  }, [owner]);

  const set = useCallback(async (key: AiUsageKey, on: boolean) => {
    const target = owner;
    const base = live.current.owner === target ? live.current.value : null;
    const value = target ? nextAiUsage(base, key, on) : null;
    if (!target || !value) return;
    live.current = { owner: target, value };
    setState({ owner: target, value });
    const write = chain.current.then(async () => {
      if (live.current.owner !== target) return;
      try {
        await AsyncStorage.setItem(aiUsageKey(target), JSON.stringify(value));
      } catch {
        // Keep the in-memory choice; the next change retries the write.
      }
    });
    chain.current = write;
    await write;
  }, [owner]);

  const mine = state && state.owner === owner ? state.value : null;
  return { ready: !!mine, value: mine, set };
}
