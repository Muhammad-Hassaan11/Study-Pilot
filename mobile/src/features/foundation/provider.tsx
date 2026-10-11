import AsyncStorage from '@react-native-async-storage/async-storage';
import { type Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from '@/lib/supabase';
import { DEVICE_KEY, IdentityEpoch, newProfile, parseDeviceProfile, validateProfile, type Account, type Appearance, type Profile, type ProfileDraft } from './model';
import { cancelReminder } from '../study/reminders';

WebBrowser.maybeCompleteAuthSession();
type Snapshot = { account: Account | null; profile: Profile | null; loading: boolean; error: string | null };
type Foundation = Snapshot & {
  retry: () => Promise<void>; legacy: {id:string;kind:"anonymous"|"device"}|null;
  saveProfile: (draft: ProfileDraft, revision: number) => Promise<void>;
  setAppearance: (value: Appearance) => Promise<void>;
  google: (separate?:boolean) => Promise<void>; signOut: () => Promise<void>;
  refresh: () => Promise<void>; lastDestination: string; academicDestination: 'attendance' | 'gpa'; visit: (destination: string) => void;
};
const Context = createContext<Foundation | null>(null);
const initial: Snapshot = { account: null, profile: null, loading: true, error: null };
const message = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.';
function fromRow(row: Record<string, unknown>): Profile {
  return { id: String(row.id), name: String(row.display_name), university: String(row.university), timezone: String(row.study_timezone), appearance: row.appearance as Appearance, revision: Number(row.revision) };
}
export function FoundationProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Snapshot>(initial);
  const [legacy,setLegacy]=useState<Foundation['legacy']>(null);
  const legacyRef=useRef<Foundation['legacy']>(null);
  const rememberLegacy=(value:Foundation['legacy'])=>{legacyRef.current=value;setLegacy(value);};
  const [lastDestination, setLastDestination] = useState('overview');
  const [academicDestination, setAcademicDestination] = useState<'attendance' | 'gpa'>('attendance');
  const visit = useCallback((destination: string) => {
    setLastDestination(destination === 'gpa' ? 'attendance' : destination);
    if (destination === 'attendance' || destination === 'gpa') setAcademicDestination(destination);
  }, []);
  const stateRef = useRef(state);
  const epoch = useRef(new IdentityEpoch());
  const busy = useRef(false);

  const publish = useCallback((next: Snapshot) => {
    if (stateRef.current.account?.id !== next.account?.id) setAcademicDestination('attendance');
    stateRef.current = next; setState(next);
  }, []);

  const loadSession = useCallback(async (session: Session | null) => {
    const ticket = epoch.current.advance();
    const id = session?.user.id;
    const previous = stateRef.current;
    // Keep the same identity's current data during token refresh; clear immediately on a switch.
    publish({ account: id === previous.account?.id ? previous.account : null, profile: id === previous.account?.id ? previous.profile : null, loading: true, error: null });
    if (!session || !supabase) {
      publish({ account: null, profile: null, loading: false, error: null }); return;
    }
    try {
      const { data: verified, error: authError } = await supabase.auth.getUser();
      if (authError || verified.user?.id !== id) throw new Error('Your session has ended. Please sign in again.');
      if(!verified.user.identities?.some(identity=>identity.provider==='google')) { if(epoch.current.isCurrent(ticket)){rememberLegacy({id:id!,kind:'anonymous'});publish({account:null,profile:null,loading:false,error:null});}return; }
      const access=await supabase.rpc('mobile_google_access');
      if(access.error || access.data!==true)throw new Error('Google access could not be verified. Update the backend and try again.');
      let { data, error } = await supabase.from('student_profiles').select('*').eq('id', id).maybeSingle();
      if (error) throw new Error('Your profile could not be loaded. Check your connection and try again.');
      if (!data) {
        const profile = newProfile(id!);
        const created = await supabase.from('student_profiles').upsert({ id, display_name: '', university: '', study_timezone: profile.timezone, appearance: 'system' }, { onConflict: 'id', ignoreDuplicates: true });
        if (created.error) throw new Error('Your profile could not be created. Please try again.');
        const loaded = await supabase.from('student_profiles').select('*').eq('id', id).single();
        data = loaded.data; error = loaded.error;
      }
      if (error || !data) throw new Error('Your profile could not be loaded. Please try again.');
      if (!epoch.current.isCurrent(ticket)) return;
      rememberLegacy(null);
      publish({ account: { id: id!, kind: 'google', email: verified.user.email }, profile: fromRow(data), loading: false, error: null });
    } catch (error) {
      if (epoch.current.isCurrent(ticket)) publish({ account: null, profile: null, loading: false, error: message(error) });
    }
  }, [publish]);

  const retry = useCallback(async () => {
    const ticket = epoch.current.advance();
    publish({ ...initial });
    try {
      if (supabase) {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (epoch.current.isCurrent(ticket)) await loadSession(data.session);
      } else {
        const raw = await AsyncStorage.getItem(DEVICE_KEY);
        const profile = parseDeviceProfile(raw);
        if(profile)rememberLegacy({id:profile.id,kind:'device'});
        if (epoch.current.isCurrent(ticket)) publish({ account:null,profile:null,loading:false,error:null });
      }
    } catch (error) {
      if (epoch.current.isCurrent(ticket)) publish({ account: null, profile: null, loading: false, error: message(error) });
    }
  }, [loadSession, publish]);

  useEffect(() => {
    const activeEpoch = epoch.current;
    const initialLoad = setTimeout(() => void retry(), 0);
    const auth = supabase?.auth.onAuthStateChange((event, session) => {
      // Supabase callbacks must not await another auth method inside the callback lock.
      if (event === 'SIGNED_OUT') {
        epoch.current.advance(); publish({ account: null, profile: null, loading: false, error: null }); visit('overview');
      } else if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        const ticket = epoch.current.capture();
        setTimeout(() => { if (epoch.current.isCurrent(ticket)) void loadSession(session); }, 0);
      }
    });
    const app = AppState.addEventListener('change', status => {
      if (status === 'active') { supabase?.auth.startAutoRefresh(); }
      else supabase?.auth.stopAutoRefresh();
    });
    if (AppState.currentState === 'active') supabase?.auth.startAutoRefresh();
    return () => { clearTimeout(initialLoad); activeEpoch.advance(); auth?.data.subscription.unsubscribe(); app.remove(); supabase?.auth.stopAutoRefresh(); };
  }, [retry, loadSession, publish, visit]);

  const persist = async (next: Profile, expectedRevision: number) => {
    const owner = stateRef.current.account;
    if (!owner || owner.id !== next.id) throw new Error('Your account changed. Reopen your profile.');
    if (busy.current) throw new Error('Another change is saving. Please try again.');
    busy.current = true;
    const ticket = epoch.current.capture();
    try {
      let saved: Profile;
      {
        if (!supabase) throw new Error('Sign-in is not configured.');
        const { data, error } = await supabase.rpc('save_student_profile', {
          expected_revision: expectedRevision, profile_name: next.name, profile_university: next.university, profile_timezone: next.timezone, profile_appearance: next.appearance,
        });
        if (error) throw new Error(error.code === '40001' ? 'Your profile changed on another device. Reload it, review your draft, and try again.' : 'Your profile could not be saved. Your draft is still here.');
        saved = fromRow(data);
      }
      if (!epoch.current.isCurrent(ticket) || stateRef.current.account?.id !== owner.id) throw new Error('Your account changed. The previous profile will not be shown.');
      publish({ ...stateRef.current, profile: saved, error: null });
    } finally { busy.current = false; }
  };
  const saveProfile = async (draft: ProfileDraft, revision: number) => {
    if (Object.keys(validateProfile(draft)).length) throw new Error('Check the highlighted profile fields.');
    const current = stateRef.current.profile;
    if (!current) throw new Error('Open your workspace first.');
    await persist({ ...current, name: draft.name.trim(), university: draft.university.trim(), timezone: draft.timezone.trim() }, revision);
  };
  const setAppearance = async (appearance: Appearance) => {
    const current = stateRef.current.profile;
    if (!current) return;
    await persist({ ...current, appearance }, current.revision);
  };
  const google = async (separate=false) => {
    if (!supabase) throw new Error('Google sign-in is not configured. Contact the app operator.');
    if (busy.current) return;
    busy.current = true;
    const original = legacyRef.current;
    const redirectTo = Platform.OS === 'web' ? window.location.origin + '/auth/callback' : 'studypilot://auth/callback';
    try {
      const response = original?.kind === 'anonymous' && !separate
        ? await supabase.auth.linkIdentity({ provider: 'google', options: { redirectTo, skipBrowserRedirect: true } })
        : await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: true } });
      if (response.error) throw response.error;
      if (!response.data.url) throw new Error('Google sign-in could not be opened.');
      if (Platform.OS === 'web') { window.location.assign(response.data.url); return; }
      const result = await WebBrowser.openAuthSessionAsync(response.data.url, redirectTo);
      if (result.type !== 'success') return;
      const callback = new URL(result.url);
      if (callback.protocol !== 'studypilot:' || callback.hostname !== 'auth' || callback.pathname !== '/callback') throw new Error('This sign-in callback is not valid.');
      if (callback.searchParams.get('error')) throw new Error('Google linking did not finish. Your guest workspace is preserved.');
      const code = callback.searchParams.get('code');
      if (!code) throw new Error('Google sign-in did not return a valid code.');
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) throw error;
      await loadSession(data.session);
    } catch {
      throw new Error(original?.kind === 'anonymous' && !separate
        ? 'Google could not be linked. If it belongs to another StudyPilot account, the accounts will stay separate. Your guest workspace is preserved.'
        : 'Google sign-in could not finish. Please try again.');
    } finally { busy.current = false; }
  };
  const signOut = async () => {
    if (busy.current) throw new Error('Please wait for the current save to finish.');
    const previous = stateRef.current;
    epoch.current.advance();
    publish({ account: null, profile: null, loading: true, error: null });
    if(previous.account){
      await cancelReminder(previous.account.id);
      const keys=(await AsyncStorage.getAllKeys()).filter(key=>key.startsWith('studypilot.')&&key.endsWith(previous.account!.id));
      await AsyncStorage.multiRemove(keys);
    }
    if (supabase) {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) { publish(previous); throw new Error('Sign out failed. Please try again.'); }
    }
    visit('overview');
    publish({ account: null, profile: null, loading: false, error: null });
  };
  const refresh = async () => {
    if (supabase) { const { data } = await supabase.auth.getSession(); await loadSession(data.session); }
    else await retry();
  };
  return <Context.Provider value={{ ...state, retry, legacy, saveProfile, setAppearance, google, signOut, refresh, lastDestination, academicDestination, visit }}>{children}</Context.Provider>;
}
export function useFoundation() {
  const value = useContext(Context);
  if (!value) throw new Error('FoundationProvider is missing.');
  return value;
}
