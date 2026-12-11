import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Speech from 'expo-speech';
import { useEffect, useState } from 'react';

// Single source of truth for the "Spoken replies" setting shared by the AI screen and Settings.
// Stored under the same key the AI screen has always used, so existing choices carry over.
type Listener = (owner: string, value: boolean) => void;
const listeners = new Set<Listener>();
export const spokenKey = (owner: string) => `studypilot.ai.${owner}.spoken`;
export async function readSpokenReplies(owner: string) { return (await AsyncStorage.getItem(spokenKey(owner))) === 'true'; }
export async function writeSpokenReplies(owner: string, value: boolean) {
  await AsyncStorage.setItem(spokenKey(owner), String(value));
  if (!value) void Speech.stop();
  for (const listener of listeners) listener(owner, value);
}
export function subscribeSpokenReplies(listener: Listener) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export function useSpokenReplies(owner: string): [boolean, (value: boolean) => void] {
  const [value, setValue] = useState(false);
  useEffect(() => {
    let active = true;
    void readSpokenReplies(owner).then(v => { if (active) setValue(v); }).catch(() => {});
    const off = subscribeSpokenReplies((who, v) => { if (who === owner) setValue(v); });
    return () => { active = false; off(); };
  }, [owner]);
  return [value, next => { void writeSpokenReplies(owner, next); }];
}
