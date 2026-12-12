import { useCallback, useEffect, useState } from 'react';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useFoundation } from '@/features/foundation/provider';
import { entryFor, type Draft } from '@/features/onboarding/model';
import { Waiting } from '@/features/onboarding/provider';
import { loadDraft, sendDraft } from '@/features/onboarding/storage';
import { takePendingInvite } from '@/features/rooms/invitation';
import { useOffline } from '@/lib/network';

/** Only decides where the app opens. */
export default function Entry() {
  const { account, profile, legacy } = useFoundation();
  if (account) return profile && !profile.onboarded ? <Unfinished key={account.id} owner={account.id} /> : <Open />;
  return <Redirect href={legacy ? '/migration' : '/sign-in' as never} />;
}

/** The Overview, or the room invite that was waiting for this sign-in. */
function Open() {
  useFocusEffect(useCallback(() => {
    void takePendingInvite().catch(() => '').then(token => router.replace(token ? { pathname: '/join-room', params: { token } } : '/overview'));
  }, []));
  return <Waiting />;
}

// How long the server may take to confirm that this account is new, before the app opens as usual.
const PATIENCE = 5000;
/** An account whose last known profile has not finished the first-run steps. */
function Unfinished({ owner }: { owner: string }) {
  const { profile, cached, account, saveRole } = useFoundation(), offline = useOffline();
  const [draft, setDraft] = useState<Draft | null | undefined>(undefined), [waited, setWaited] = useState(false);
  useEffect(() => {
    let live = true;
    void loadDraft(owner).then(saved => { if (live) setDraft(saved); });
    const timer = setTimeout(() => setWaited(true), PATIENCE);
    return () => { live = false; clearTimeout(timer); };
  }, [owner]);
  const to = draft === undefined ? 'wait' : entryFor({ profile, draft, checked: cached === false, offline, waited });
  if (to === 'wait' || !account) return <Waiting />;
  if (to === 'send' && draft) return <SendLater send={() => sendDraft(owner, { ...draft, name: profile?.name.trim() || draft.name }, account.name, saveRole)} />;
  return to === 'steps' ? <Redirect href={`/onboarding/${draft?.step ?? 'name'}` as never} /> : <Open />;
}
/** Opens the Overview, and quietly saves the answers that could not be saved last time. A name set since then stays. */
function SendLater({ send }: { send: () => Promise<void> }) {
  const [once] = useState(() => send);
  useEffect(() => { void once().catch(() => {}); }, [once]);
  return <Open />;
}
