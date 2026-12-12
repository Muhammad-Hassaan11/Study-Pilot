// Activity auto-detect host and suggestions (spec 029 Task 5, REQ-ACT-001..003). Android only.
// Nothing is saved until the student taps Save (REQ-ML-001); any failure leaves Activities as before (REQ-ML-003).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { randomUUID } from 'expo-crypto';
import * as recognition from '../../../modules/activity-recognition';
import { useFoundation } from '../foundation/provider';
import { useSmartSettings } from '../smart/use-smart-settings';
import { useActivities } from './context';
import { mergeDetect, parseDetect, resolveSuggestion, visibleSuggestions, type DetectState, type Suggestion } from './auto-detect';
import { session, type Session } from './model';

// 'studypilot.' prefix + owner suffix: removed by the foundation per-account cleanup on sign-out/deletion.
export const detectKey = (owner: string) => `studypilot.autodetect.v1.${owner}`;
const registeredKey = 'studypilot.autodetect.registered';
const android = Platform.OS === 'android';

/** Same condition for host and hook: Android, Google account, switch on. */
function useAutoDetectOn() {
  const { account } = useFoundation();
  const smart = useSmartSettings();
  return { on: android && account?.kind === 'google' && !!smart.value?.activity, ready: smart.ready };
}

/** Switch off (or sign-out): drop stored suggestions and native pending transitions. */
export async function clearAutoDetect(owner: string) {
  recognition.drainPending();
  try { if (owner) await AsyncStorage.removeItem(detectKey(owner)); } catch { /* quiet */ }
}

/** Mounted once at the root: keeps the Transition API registration in step with the Smart switch. */
export function ActivityAutoDetectHost() {
  const { on, ready } = useAutoDetectOn();
  useEffect(() => {
    if (!android || !ready) return;
    void (async () => {
      try {
        if (on) {
          if (await recognition.start()) await AsyncStorage.setItem(registeredKey, '1');
        } else if (await AsyncStorage.getItem(registeredKey)) {
          await recognition.stop();
          recognition.drainPending();
          await AsyncStorage.removeItem(registeredKey);
        }
      } catch { /* REQ-ML-003 */ }
    })();
  }, [on, ready]);
  return null;
}

/** Suggestions for the Activities screen; empty unless the switch is on. */
export function useActivitySuggestions() {
  const { owner, book, change } = useActivities();
  const { on } = useAutoDetectOn();
  const [list, setList] = useState<Suggestion[]>([]);
  const bookRef = useRef(book);
  useEffect(() => { bookRef.current = book; }, [book]);
  const chain = useRef<Promise<unknown>>(Promise.resolve());

  const edit = useCallback((fn: (s: DetectState) => DetectState) => {
    const op = chain.current.then(async () => {
      try {
        const next = fn(parseDetect(await AsyncStorage.getItem(detectKey(owner))));
        await AsyncStorage.setItem(detectKey(owner), JSON.stringify(next));
        setList(next.suggestions);
      } catch { /* REQ-ML-003: stay quiet */ }
    });
    chain.current = op;
    return op;
  }, [owner]);

  // useActivities() only resolves once the book has loaded, so draining here always sees saved/draft.
  const drain = useCallback(() => {
    if (!on || !owner) return;
    const events = recognition.drainPending();
    const b = bookRef.current;
    void edit((s) => mergeDetect(s, events, b.saved, b.draft, Date.now()));
  }, [on, owner, edit]);

  useEffect(() => {
    if (!on) return;
    drain();
    const app = AppState.addEventListener('change', (s) => { if (s === 'active') drain(); });
    const off = recognition.onTransition(() => drain());
    return () => { app.remove(); off(); };
  }, [on, drain]);

  const dismiss = useCallback((id: string) => edit((s) => resolveSuggestion(s, id)), [edit]);
  const save = useCallback(async (s: Suggestion) => {
    await change((b) => {
      if (!visibleSuggestions([s], b.saved, b.draft).length) return b; // never duplicate
      const a: Session = { ...session(randomUUID(), s.kind, s.start), source: 'manual', state: 'saved', meters: s.meters ?? 0, seconds: s.seconds };
      return { ...b, saved: [a, ...b.saved].sort((x, y) => y.start - x.start) };
    });
    await edit((st) => resolveSuggestion(st, s.id));
  }, [change, edit]);

  return { suggestions: on ? visibleSuggestions(list, book.saved, book.draft) : [], save, dismiss };
}
