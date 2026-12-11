import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { useFoundation } from '../foundation/provider';
import { nextSmart, parseSmart, smartKey, type SmartKey, type SmartSettings } from './preferences';

// One shared store per owner: set() updates every subscriber at once (reminder tracking, Journal, Hisaab...).
const values = new Map<string, SmartSettings>();
const loading = new Set<string>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
let chain: Promise<void> = Promise.resolve();

function load(owner: string) {
  if (!owner || values.has(owner) || loading.has(owner)) return;
  loading.add(owner);
  // A read failure stays not-ready (retried on next mount); only null/corrupt data gives defaults.
  AsyncStorage.getItem(smartKey(owner)).then((raw) => {
    loading.delete(owner);
    if (!values.has(owner)) { values.set(owner, parseSmart(raw)); emit(); }
  }, () => { loading.delete(owner); });
}

async function setSmart(owner: string, key: SmartKey, on: boolean) {
  const value = owner ? nextSmart(values.get(owner) ?? null, key, on) : null;
  if (!owner || !value) return;
  values.set(owner, value);
  emit();
  const write = chain.then(async () => {
    try { await AsyncStorage.setItem(smartKey(owner), JSON.stringify(values.get(owner) ?? value)); } catch { /* keep in-memory choice */ }
  });
  chain = write;
  await write;
}

/** Per-account "Smart suggestions" switches. value is null until loaded. */
export function useSmartSettings() {
  const { account } = useFoundation();
  const owner = account?.id ?? '';
  useEffect(() => { load(owner); }, [owner]);
  const value = useSyncExternalStore(subscribe, () => (owner ? values.get(owner) ?? null : null), () => null);
  const set = useCallback((key: SmartKey, on: boolean) => setSmart(owner, key, on), [owner]);
  return { ready: !!value, value, set };
}
