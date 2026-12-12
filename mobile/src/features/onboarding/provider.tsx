import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, BackHandler, View } from 'react-native';
import { Redirect, router, useSegments } from 'expo-router';
import { useFoundation } from '@/features/foundation/provider';
import { useStudyTheme } from '@/theme/provider';
import { draftName, emptyDraft, reduceDraft, type Action, type Draft } from './model';
import { keepDraft, loadDraft } from './storage';

type Steps = { draft: Draft; dispatch: (action: Action) => void };
const Context = createContext<Steps | null>(null);
export function useSteps(): Steps {
  const value = useContext(Context);
  if (!value) throw new Error('StepsProvider is missing.');
  return value;
}
/** A quiet moment while the phone reads what it has. */
export function Waiting() {
  const { colors } = useStudyTheme();
  return <View accessible accessibilityLabel="Opening your workspace" style={{ flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.accent} /></View>;
}

/** Mounted in app/onboarding/_layout.tsx. Another account remounts everything below it. */
export function StepsProvider({ children }: { children: ReactNode }) {
  const { account } = useFoundation();
  return account ? <OwnerSteps key={account.id} owner={account.id}>{children}</OwnerSteps> : null;
}
function OwnerSteps({ owner, children }: { owner: string; children: ReactNode }) {
  const { profile, account } = useFoundation(), segments = useSegments() as string[];
  const [draft, setDraft] = useState<Draft | null>(null);
  // A name set in Profile before the steps were finished is newer than the one in the draft.
  const [known] = useState(() => profile?.name.trim() ?? '');
  useEffect(() => {
    let live = true;
    void loadDraft(owner).then(saved => { if (live) { const start = saved ?? emptyDraft(); setDraft(known ? { ...start, name: known } : start); } });
    return () => { live = false; };
  }, [owner, known]);
  // The draft decides which step is open; the address follows it. So a restart, Back and a typed address all agree.
  const step = draft?.step, at = segments[0] === 'onboarding' ? segments[1] : undefined;
  useEffect(() => { if (step && at && at !== step) router.replace(`/onboarding/${step}` as never); }, [step, at]);
  function dispatch(action: Action) {
    if (!draft) return;
    // Leaving the first step keeps the name that was in the box, also when it came from the sign-in: after a restart the
    // phone may not know the sign-in's name yet.
    const named = action.type === 'next' && draft.name === null && account?.name ? { ...draft, name: draftName(draft, account.name) } : draft;
    const next = reduceDraft(named, action);
    if (next === draft) return;
    keepDraft(owner, next);
    setDraft(next);
  }
  // Android's Back goes one step back. On the first and the last step it leaves the app, as everywhere else.
  const inside = step !== undefined && step !== 'name' && step !== 'done';
  useEffect(() => {
    if (!inside) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { dispatch({ type: 'back' }); return true; });
    return () => sub.remove();
  });
  if (!draft) return <Waiting />;
  // Finished before, perhaps on another device. On All set the person leaves by the button.
  if (profile?.onboarded && step !== 'done') return <Redirect href="/overview" />;
  return <Context.Provider value={{ draft, dispatch }}>{children}</Context.Provider>;
}
