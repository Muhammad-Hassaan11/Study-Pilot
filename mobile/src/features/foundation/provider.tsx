import AsyncStorage from '@react-native-async-storage/async-storage';
import { type Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { getNetworkStateAsync } from 'expo-network';
import { randomUUID } from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from '@/lib/supabase';
import { isLoginRefusal, isNetworkError, UNREACHABLE } from '@/lib/network-error';
import { describeUnsynced } from '@/lib/offline/unsynced';
import { unsyncedWork } from './unsynced';
import { DEVICE_KEY, detailsToSend, IdentityEpoch, newProfile, mergeProfileDetails, parseDeviceProfile, readProfileDetails, validTimezone, validateProfile, type Account, type Appearance, type Profile, type ProfileDraft, type RoleDetails } from './model';
import { isNewAccount, type RoleChange } from '../onboarding/model';
import { cancelFocusReminders } from '../study/reminder-runtime';
import { cancelOwner as cancelPlannerReminders } from '../planner/schedule-platform';
import { cancelOwner as cancelRoomReminders } from '../rooms/reminder-platform';
import { cancelOwner as cancelClubReminders } from '../clubs/reminder-platform';
import { cancelOwner as cancelHisaabReminders } from '../hisaab/reminders';
import { forgetAllPhotos } from '../profile/photos';
import { unregisterPush } from '../rooms/push-platform';
import { forgetRoomCache } from '../rooms/offline-cache-store';
import { cacheVerifiedProfile, readCachedProfile, clearCachedOwner, checkOwnerCleanup } from '@/lib/offline/cache';
import { onOfflineChange, setOfflineOwner } from '@/lib/offline/sync-session';
import { saveOfflineChange, stopSync } from '@/lib/offline/sync-runtime';
import { profileDocument, type ProfileChange } from '@/lib/offline/personal-domain';

WebBrowser.maybeCompleteAuthSession();
type Snapshot = { account: Account | null; profile: Profile | null; loading: boolean; error: string | null; cached?: boolean };
type Foundation = Snapshot & {
  retry: () => Promise<void>; legacy: {id:string;kind:"anonymous"|"device"}|null;
  saveProfile: (draft: ProfileDraft, revision: number) => Promise<void>;
  setAppearance: (value: Appearance) => Promise<void>;
  /** Saves the role and what belongs to it. A value that is left out stays, except the context of another role. */
  saveRole: (change: RoleChange) => Promise<void>;
  /** Whether this account must see the first-run steps now. Reads the newest state, so it is right straight after signing in. */
  needsSteps: () => boolean;
  /** Whether an account is open right now. Newest state too: after a sign-in whose profile could not be loaded this is false. */
  signedIn: () => boolean;
  google: (separate?:boolean) => Promise<void>; signOut: (discard?:boolean) => Promise<void>;
  refresh: () => Promise<void>; lastDestination: string; visit: (destination: string) => void;
};
const Context = createContext<Foundation | null>(null);
const initial: Snapshot = { account: null, profile: null, loading: true, error: null };
const message = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.';
const verifiedKey=(id:string)=>`studypilot.foundation.verified.${id}`;
const localOwnerKey='studypilot.foundation.lastVerifiedOwner';
// Set when the server refuses an account, so its saved workspace stays closed until a check succeeds.
const refusedKey=(id:string)=>`studypilot.foundation.refused.${id}`;
const cleanupKey='studypilot.foundation.cleanup';
// The login the auth library keeps on this phone. Read directly, because getSession() can wait for the server first.
const loginKeys=async()=>(await AsyncStorage.getAllKeys()).filter(key=>/^sb-.+-auth-token$/.test(key));
async function storedLogin():Promise<string|null>{
  for(const key of await loginKeys())try{const id=(JSON.parse(await AsyncStorage.getItem(key)??'null') as Session|null)?.user?.id;if(id)return id;}catch{/* Not a readable login. */}
  return null;
}
async function finishCleanup(raw:string){
  const {owner,discard}=JSON.parse(raw) as {owner:string;discard:boolean};
  if(typeof owner!=='string'||!owner||typeof discard!=='boolean')throw new Error('Cleanup record needs recovery.');
  await cancelFocusReminders(owner);await cancelPlannerReminders(owner);await cancelRoomReminders(owner);await cancelClubReminders(owner);await cancelHisaabReminders(owner);forgetRoomCache(owner);
  await clearCachedOwner(owner,discard);
  // LMS demo: before the keys below, so a late write cannot bring its document back. Loaded only here, and a failure
  // never blocks sign-out. Work this account published stays for the other accounts on the phone. When account
  // deletion is enabled, it must also remove that work: forgetDemo(deps, owner, true) in lms/demo/source.ts.
  await import('../lms/demo/device').then(lms=>lms.forgetLmsDemo(owner)).catch(()=>{});
  const keys=(await AsyncStorage.getAllKeys()).filter(key=>key.startsWith('studypilot.')&&(key.endsWith(owner)||key===`studypilot.notes.v1.${owner}.encrypted`||key.startsWith('studypilot.ai.'+owner+'.')));
  await import('@/lib/share-file').then(m=>m.pruneShared(true)).catch(()=>{});
  await AsyncStorage.multiRemove(keys);
  await AsyncStorage.removeItem(localOwnerKey);
  if(supabase){const result=await supabase.auth.signOut({scope:'local'});
    // Signing out must also work without a connection. The library then keeps an expired login on the phone, so remove it here.
    if(result.error){
      if(!isNetworkError(result.error))throw result.error;
      await AsyncStorage.multiRemove(await loginKeys());
    }
  }
  await AsyncStorage.removeItem(cleanupKey);
}
// Google sends the person's name with the login. It only fills the name box of the first-run steps.
const accountName=(meta:Record<string,unknown>|undefined)=>[meta?.full_name,meta?.name].find((v):v is string=>typeof v==='string'&&!!v.trim())?.trim();
function fromRow(row: Record<string, unknown>): Profile {
  return { id: String(row.id), name: String(row.display_name), university: String(row.university), timezone: String(row.study_timezone), appearance: row.appearance as Appearance, revision: Number(row.revision), ...readProfileDetails(row) };
}
async function latestProfile(owner:string):Promise<Profile|null>{
  if(Platform.OS!=='web'){const raw=await readCachedProfile(owner);return raw?profileDocument(JSON.parse(raw),owner):null;}
  const result=await supabase?.from('student_profiles').select('*').eq('id',owner).maybeSingle();
  return result?.data?fromRow(result.data):null;
}
export function FoundationProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Snapshot>(initial);
  const [legacy,setLegacy]=useState<Foundation['legacy']>(null);
  const legacyRef=useRef<Foundation['legacy']>(null);
  const rememberLegacy=(value:Foundation['legacy'])=>{legacyRef.current=value;setLegacy(value);};
  const [lastDestination, setLastDestination] = useState('overview');
  const visit = useCallback((destination: string) => {
    setLastDestination(destination);
  }, []);
  const stateRef = useRef(state);
  const epoch = useRef(new IdentityEpoch());
  const busy = useRef(false);
  const signingOut = useRef(false);
  const refused = useRef(new Set<string>());
  const refuse = useCallback(async (id: string) => { refused.current.add(id); await AsyncStorage.setItem(refusedKey(id), '1').catch(() => {}); }, []);

  const publish = useCallback((next: Snapshot) => {
    const previousOwner=stateRef.current.account?.id;
    if(previousOwner&&previousOwner!==next.account?.id){void cancelFocusReminders(previousOwner).catch(()=>{});void cancelRoomReminders(previousOwner).catch(()=>{});void cancelClubReminders(previousOwner).catch(()=>{});void cancelHisaabReminders(previousOwner).catch(()=>{});forgetAllPhotos();}
    setOfflineOwner(next.account?.kind==='google'?next.account.id:null);
    stateRef.current = next; setState(next);
  }, []);

  // preview: online cold start shows the profile last verified on this device for this same owner
  // while the server checks run; their result still decides whether the account stays.
  const loadOfflineOwner = useCallback(async (owner: string, email?: string, ticket?: number, preview = false) => {
    if (refused.current.has(owner) || await AsyncStorage.getItem(refusedKey(owner))) return false;
    // Another account's login is on this phone now: this workspace must not open in its place.
    const login = await storedLogin();
    if (login && login !== owner) return false;
    if (!preview) {
      const network = await getNetworkStateAsync();
      if (network.isConnected !== false && network.isInternetReachable !== false) return false;
    }
    const knownOwner = await AsyncStorage.getItem(localOwnerKey);
    if (preview ? knownOwner !== owner : knownOwner && knownOwner !== owner) return false;
    let raw = await readCachedProfile(owner);
    if (!raw) {
      const legacy = await AsyncStorage.getItem(verifiedKey(owner));
      if (legacy) raw = JSON.stringify((JSON.parse(legacy) as {profile:Profile}).profile);
    }
    if (!raw) return false;
    const saved = JSON.parse(raw) as Profile;
    const profile: Profile = { ...saved, ...readProfileDetails(saved) };
    if (profile.id !== owner || typeof profile.name !== 'string' || profile.name.length > 80 ||
        typeof profile.university !== 'string' || profile.university.length > 160 ||
        !validTimezone(profile.timezone) ||
        !['light','dark','system'].includes(profile.appearance) ||
        !Number.isSafeInteger(profile.revision) || profile.revision < 0) return false;
    if (ticket !== undefined && !epoch.current.isCurrent(ticket)) return false;
    if (!preview) {
      await cacheVerifiedProfile(owner,raw,()=>ticket===undefined||epoch.current.isCurrent(ticket));
      if (!knownOwner && email) await AsyncStorage.setItem(localOwnerKey,owner);
    }
    if (ticket !== undefined && !epoch.current.isCurrent(ticket)) return false;
    publish({account:{id:owner,kind:'google',email},profile,loading:false,error:null,cached:true});
    return true;
  }, [publish]);

  const loadSession = useCallback(async (session: Session | null) => {
    if(signingOut.current)return;
    const ticket = epoch.current.advance();
    if(await AsyncStorage.getItem(cleanupKey)){
      if(epoch.current.isCurrent(ticket))publish({account:null,profile:null,loading:false,error:'Sign-out cleanup is incomplete. Retry to finish before opening an account.'});
      return;
    }
    const id = session?.user.id;
    const previous = stateRef.current;
    // Keep the same identity's current data during token refresh; clear immediately on a switch.
    publish({ account: id === previous.account?.id ? previous.account : null, profile: id === previous.account?.id ? previous.profile : null, loading: true, error: null });
    if (!session || !supabase) {
      const knownOwner = await AsyncStorage.getItem(localOwnerKey).catch(()=>null);
      if (knownOwner && await loadOfflineOwner(knownOwner,undefined,ticket).catch(()=>false)) return;
      if(epoch.current.isCurrent(ticket))publish({ account: null, profile: null, loading: false, error: null }); return;
    }
    let serverDenied=false;
    const deny=async()=>{serverDenied=true;await refuse(id!);};
    try {
      if(await loadOfflineOwner(id!,session.user.email,ticket))return;
      if(!previous.account)await loadOfflineOwner(id!,session.user.email,ticket,true).catch(()=>false);
      const { data: verified, error: authError } = await supabase.auth.getUser();
      if (isLoginRefusal(authError) || (verified.user && verified.user.id !== id)) await deny();
      if (isNetworkError(authError)) throw new Error(UNREACHABLE);
      if (authError || verified.user?.id !== id) throw new Error('Your session has ended. Please sign in again.');
      if(!verified.user.identities?.some(identity=>identity.provider==='google')) { await deny(); if(epoch.current.isCurrent(ticket)){rememberLegacy({id:id!,kind:'anonymous'});publish({account:null,profile:null,loading:false,error:null});}return; }
      const access=await supabase.rpc('mobile_google_access');
      if(access.error?isLoginRefusal(access.error,access.status):access.data!==true)await deny();
      if(isNetworkError(access.error,access.status))throw new Error(UNREACHABLE);
      if(access.error || access.data!==true)throw new Error('Google access could not be verified. Update the backend and try again.');
      if(!epoch.current.isCurrent(ticket))return;
      refused.current.delete(id!);await AsyncStorage.removeItem(refusedKey(id!));
      let { data, error } = await supabase.from('student_profiles').select('*').eq('id', id).maybeSingle();
      if (error) throw new Error(isNetworkError(error) ? UNREACHABLE : 'Your profile could not be loaded. Please try again.');
      if (!data) {
        const profile = newProfile(id!);
        const created = await supabase.from('student_profiles').upsert({ id, display_name: '', university: '', study_timezone: profile.timezone, appearance: 'system' }, { onConflict: 'id', ignoreDuplicates: true });
        if (created.error) throw new Error('Your profile could not be created. Please try again.');
        const loaded = await supabase.from('student_profiles').select('*').eq('id', id).single();
        data = loaded.data; error = loaded.error;
      }
      if (error || !data) throw new Error('Your profile could not be loaded. Please try again.');
      if (!epoch.current.isCurrent(ticket)) return;
      let profile = fromRow(data);
      let cacheError=false;
      try {
        await cacheVerifiedProfile(id!,JSON.stringify(profile),()=>epoch.current.isCurrent(ticket));
        const cached=await readCachedProfile(id!);
        if(cached)profile=profileDocument(JSON.parse(cached),id!);
      }
      catch { cacheError=true; }
      if (!epoch.current.isCurrent(ticket)) return;
      await AsyncStorage.setItem(localOwnerKey,id!);
      await AsyncStorage.setItem(verifiedKey(id!),JSON.stringify({profile,expires:session.expires_at})).catch(()=>{});
      if (!epoch.current.isCurrent(ticket)) return;
      rememberLegacy(null);
      publish({ account: { id: id!, kind: 'google', email: verified.user.email, name: accountName(verified.user.user_metadata) }, profile, loading: false, error: cacheError?'Profile loaded, but the offline copy could not be updated.':null, cached:false });
    } catch (error) {
      if (!epoch.current.isCurrent(ticket))return;
      if (!serverDenied && await loadOfflineOwner(id!,session.user.email,ticket).catch(()=>false)) return;
      // The server did not answer although the phone has a connection: keep this owner's saved workspace open, as when offline.
      if (!serverDenied && isNetworkError(error) && await loadOfflineOwner(id!,session.user.email,ticket,true).catch(()=>false)) return;
      if(epoch.current.isCurrent(ticket))publish({ account: null, profile: null, loading: false, error: message(error) });
    }
  }, [publish, loadOfflineOwner, refuse]);

  const retry = useCallback(async () => {
    const ticket = epoch.current.advance();
    publish({ ...initial });
    try {
      const cleanup=await AsyncStorage.getItem(cleanupKey);
      if(cleanup){signingOut.current=true;try{await finishCleanup(cleanup);}finally{signingOut.current=false;}}
      if (supabase) {
        // Open the saved workspace first: getSession() can wait on a token refresh, which takes
        // 10–15 seconds to time out offline. The server check still runs straight after.
        const knownOwner=await AsyncStorage.getItem(localOwnerKey).catch(()=>null);
        if(knownOwner&&epoch.current.isCurrent(ticket))await loadOfflineOwner(knownOwner,undefined,ticket,true).catch(()=>false);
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
      if(await AsyncStorage.getItem(cleanupKey)){
        if(epoch.current.isCurrent(ticket))publish({account:null,profile:null,loading:false,error:'Sign-out cleanup could not finish. Retry before opening an account.'});
        return;
      }
      const knownOwner=await AsyncStorage.getItem(localOwnerKey).catch(()=>null);
      if(knownOwner && await loadOfflineOwner(knownOwner,undefined,ticket).catch(()=>false))return;
      // An expired login that could not be renewed for lack of an answer is not a refusal: keep the saved workspace open.
      if(knownOwner && isNetworkError(error) && await loadOfflineOwner(knownOwner,undefined,ticket,true).catch(()=>false))return;
      if (epoch.current.isCurrent(ticket)) publish({ account: null, profile: null, loading: false, error: message(error) });
    }
  }, [loadSession, publish, loadOfflineOwner]);

  useEffect(() => {
    const activeEpoch = epoch.current;
    const initialLoad = setTimeout(() => void retry(), 0);
    const auth = supabase?.auth.onAuthStateChange((event, session) => {
      // Supabase callbacks must not await another auth method inside the callback lock.
      if (event === 'SIGNED_OUT') {
        const ticket=epoch.current.advance();
        if(signingOut.current){publish({account:null,profile:null,loading:false,error:null});visit('overview');return;}
        setTimeout(()=>void (async()=>{
          const knownOwner=await AsyncStorage.getItem(localOwnerKey).catch(()=>null);
          if(!epoch.current.isCurrent(ticket))return;
          if(knownOwner && await loadOfflineOwner(knownOwner,undefined,ticket).catch(()=>false))return;
          await AsyncStorage.removeItem(localOwnerKey).catch(()=>{});
          if(epoch.current.isCurrent(ticket)){publish({account:null,profile:null,loading:false,error:null});visit('overview');}
        })(),0);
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
  }, [retry, loadSession, publish, visit, loadOfflineOwner]);

  useEffect(()=>onOfflineChange((owner,domain)=>{
    if(Platform.OS==='web'||(domain!==null&&domain!=='profile')||stateRef.current.account?.id!==owner)return;
    const ticket=epoch.current.capture();
    void readCachedProfile(owner).then(raw=>{
      if(raw&&epoch.current.isCurrent(ticket)&&stateRef.current.account?.id===owner)
        publish({...stateRef.current,profile:profileDocument(JSON.parse(raw),owner)});
    }).catch(()=>{});
  }),[publish]);

  // `role` holds only the role values this change is about; a plain profile edit passes none, so it cannot overwrite them.
  const persist = async (next: Profile, expectedRevision: number, role: Partial<RoleDetails> = {}) => {
    const owner = stateRef.current.account;
    if (!owner || owner.id !== next.id) throw new Error('Your account changed. Reopen your profile.');
    if (busy.current) throw new Error('Another change is saving. Please try again.');
    busy.current = true;
    const ticket = epoch.current.capture();
    try {
      let saved: Profile;
      if(Platform.OS!=='web'){
        const change:ProfileChange={operation:randomUUID(),id:owner.id,kind:'profile',revision:expectedRevision,
          draft:{name:next.name,university:next.university,timezone:next.timezone,appearance:next.appearance,degree:next.degree,semester:next.semester,bio:next.bio,...role}};
        saved=profileDocument(await saveOfflineChange(owner.id,'profile',change),owner.id);
      }else{
        if (!supabase) throw new Error('Sign-in is not configured.');
        const { data, error } = await supabase.rpc('save_student_profile', {
          expected_revision: expectedRevision, profile_name: next.name, profile_university: next.university, profile_timezone: next.timezone, profile_appearance: next.appearance,
          profile_details: detailsToSend({ degree: next.degree, semester: next.semester, bio: next.bio, ...role }),
        });
        if (isNetworkError(error)) throw new Error("Couldn't reach the server. Your draft is still here.");
        if (error) throw new Error(error.code === '40001' ? 'Your profile changed on another device. Reload it, review your draft, and try again.' : 'Your profile could not be saved. Your draft is still here.');
        saved = fromRow(data);
      }
      if (!epoch.current.isCurrent(ticket) || stateRef.current.account?.id !== owner.id) throw new Error('Your account changed. The previous profile will not be shown.');
      publish({ ...stateRef.current, profile: saved, error: null });
      if(Platform.OS==='web')void cacheVerifiedProfile(owner.id,JSON.stringify(saved)).catch(()=>{
        if(epoch.current.isCurrent(ticket))publish({...stateRef.current,error:'Profile saved online, but the offline copy could not be updated.'});
      });
    } finally { busy.current = false; }
  };
  const saveProfile = async (draft: ProfileDraft, revision: number) => {
    if (Object.keys(validateProfile(draft)).length) throw new Error('Check the highlighted profile fields.');
    const current = stateRef.current.profile;
    if (!current) throw new Error('Open your workspace first.');
    await persist({ ...current, name: draft.name.trim(), university: draft.university.trim(), timezone: draft.timezone.trim(), ...mergeProfileDetails(current, draft) }, revision);
  };
  const setAppearance = async (appearance: Appearance) => {
    const current = stateRef.current.profile;
    if (!current) return;
    await persist({ ...current, appearance }, current.revision);
  };
  const saveRole = async (change: RoleChange) => {
    const save = (current: Profile) => persist({ ...current, name: change.name?.trim().slice(0, 80) || current.name }, current.revision, {
      role: change.role, interests: change.interests, onboarded: change.onboarded,
      roleContext: change.roleContext !== undefined ? change.roleContext : change.role === current.role ? undefined : null,
    });
    const current = stateRef.current.profile;
    if (!current) throw new Error('Open your workspace first.');
    try { await save(current); }
    catch (error) {
      // The profile changed meanwhile (another device, or a change that was just saved): use the newest one, once.
      const latest = await latestProfile(current.id).catch(() => null);
      if (!latest || latest.revision === current.revision || stateRef.current.account?.id !== current.id) throw error;
      await save(latest);
    }
  };
  const needsSteps = () => stateRef.current.cached === false && isNewAccount(stateRef.current.profile);
  const signedIn = () => !!stateRef.current.account;
  const google = async (separate=false) => {
    if(await AsyncStorage.getItem(cleanupKey))throw new Error('Retry sign-out cleanup before changing accounts.');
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
    } catch (error) {
      if (isNetworkError(error)) throw new Error(UNREACHABLE);
      throw new Error(original?.kind === 'anonymous' && !separate
        ? 'Google could not be linked. If it belongs to another Kaivo account, the accounts will stay separate. Your guest workspace is preserved.'
        : 'Google sign-in could not finish. Please try again.');
    } finally { busy.current = false; }
  };
  const signOut = async (discard=false) => {
    if(busy.current)throw new Error('A profile change is saving. Please try again.');
    const previous=stateRef.current;
    if(!previous.account)return;
    if(!discard){
      const work=await unsyncedWork(previous.account.id);
      if(work.length)throw new Error(describeUnsynced(work));
    }
    // While the session is still valid: stop room pushes to this device. Best effort, so an offline
    // sign-out is not blocked; the next account to register here takes the token over anyway.
    await Promise.race([unregisterPush().catch(()=>{}),new Promise(resolve=>setTimeout(resolve,3000))]);
    signingOut.current=true;
    epoch.current.advance();
    setOfflineOwner(null);stopSync();
    const cleanup=JSON.stringify({owner:previous.account.id,discard});
    try{
      await checkOwnerCleanup(previous.account.id,discard);
      await AsyncStorage.setItem(cleanupKey,cleanup);
    }catch(error){signingOut.current=false;publish(previous);throw error;}
    publish({ account: null, profile: null, loading: true, error: null });
    let failure:Error|null=null;
    try{
      await finishCleanup(cleanup);
    }catch{failure=new Error('Local account data could not be cleared. Retry sign-out before changing accounts.');}
    visit('overview');
    publish({ account: null, profile: null, loading: false, error: failure?.message??null });
    signingOut.current=false;
    if(failure)throw failure;
  };
  const refresh = async () => {
    if (supabase) {
      const { data, error } = await supabase.auth.getSession();
      if (isNetworkError(error)) return; // No answer says nothing about the login: keep what is open.
      await loadSession(data.session);
    }
    else await retry();
  };
  return <Context.Provider value={{ ...state, retry, legacy, saveProfile, setAppearance, saveRole, needsSteps, signedIn, google, signOut, refresh, lastDestination, visit }}>{children}</Context.Provider>;
}
export function useFoundation() {
  const value = useContext(Context);
  if (!value) throw new Error('FoundationProvider is missing.');
  return value;
}
