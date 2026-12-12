import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { useFoundation } from '../foundation/provider';
import { supabase } from '@/lib/supabase';
import { emptyAcademics, parseAcademics, type AcademicData, type Change } from './model';
import { readDeviceAcademics, saveDeviceAcademics } from './device-store';
import { cacheDomainSnapshot, readCachedDomain } from '@/lib/offline/cache';
import { refreshOfflineDomain, saveOfflineChange } from '@/lib/offline/sync-runtime';
import { onOfflineChange } from '@/lib/offline/sync-session';
import { refreshError } from '@/lib/network';
import { DRAFT_KEPT, OFFLINE_DRAFT, serverError } from '@/lib/network-error';

type State = { data: AcademicData; loading: boolean; ready: boolean; error: string; selectedPeriod: string };
type ContextValue = State & { showArchived: boolean; setShowArchived: (value: boolean) => void; refresh: () => Promise<void>; selectPeriod: (id: string) => void; save: (change: Change) => Promise<AcademicData> };
const Context = createContext<ContextValue | null>(null);
export function CoursesProvider({ children }: { children: ReactNode }) {
  const { account } = useFoundation();
  // A new provider on identity changes discards cached records and outstanding callbacks.
  return <OwnedCourses key={account?.id ?? 'signed-out'} owner={account?.id ?? ''} device={account?.kind === 'device'}>{children}</OwnedCourses>;
}
function OwnedCourses({ owner, device, children }: { owner: string; device: boolean; children: ReactNode }) {
  const [state, setState] = useState<State>({ data: emptyAcademics(owner), loading: !!owner, ready: false, error: '', selectedPeriod: '' });
  const [showArchived, setShowArchived] = useState(false);
  const alive = useRef(true); const sequence = useRef(0); const busy = useRef(false);
  const publish = useCallback((data: AcademicData) => {
    if (alive.current) setState(old => ({ ...old, data, loading: false, ready: true, error: '', selectedPeriod: data.periods.some(p => p.id === old.selectedPeriod) ? old.selectedPeriod : data.periods[0]?.id ?? '' }));
  }, []);
  const refresh = useCallback(async () => {
    if (!owner || busy.current) return;
    const ticket = ++sequence.current;
    try {
      if (!device) {
        try {
          const cached = await readCachedDomain(owner, 'academics');
          if (cached && ticket === sequence.current) publish(parseAcademics(cached, owner));
        } catch { /* An unreadable cache must not block a fresh cloud read. */ }
      }
      let data: AcademicData;
      if (!device && Platform.OS!=='web') data=parseAcademics(JSON.stringify(await refreshOfflineDomain(owner,'academics')),owner);
      else if (device) data = await readDeviceAcademics(owner);
      else {
        if (!supabase) throw new Error('Account storage is unavailable.');
        const result = await supabase.from('mobile_academics').select('document').eq('owner', owner).maybeSingle();
        if (result.error) throw serverError(result.error, result.status, 'Courses could not be loaded. Try again later.');
        data = parseAcademics(result.data ? JSON.stringify(result.data.document) : null, owner);
      }
      if (ticket === sequence.current) {
        publish(data);
        if (!device && Platform.OS==='web') void cacheDomainSnapshot(owner, 'academics', JSON.stringify(data), data.revision).catch(()=>{
          if(alive.current && ticket===sequence.current)setState(old=>({...old,error:'Courses loaded, but the offline copy could not be saved.'}));
        });
      }
    } catch (error) { if (alive.current && ticket === sequence.current) setState(old => ({ ...old, loading: false, error: refreshError(error, old.ready) })); }
  }, [owner, device, publish]);
  useEffect(() => {
    const requestSequence = sequence;
    alive.current = true; void refresh();
    const listener = AppState.addEventListener('change', value => { if (value === 'active') void refresh(); });
    const reload = () => void refresh();
    if (Platform.OS === 'web') { window.addEventListener('focus', reload); window.addEventListener('storage', reload); }
    return () => { alive.current = false; requestSequence.current++; listener.remove(); if (Platform.OS === 'web') { window.removeEventListener('focus', reload); window.removeEventListener('storage', reload); } };
  }, [refresh]);
  useEffect(()=>onOfflineChange((id,domain)=>{
    if(id!==owner||(domain&&domain!=='academics')||busy.current)return;
    const ticket=++sequence.current;
    void readCachedDomain(owner,'academics').then(raw=>{if(raw&&alive.current&&ticket===sequence.current)publish(parseAcademics(raw,owner));}).catch(()=>{});
  }),[owner,publish]);
  async function save(change: Change) {
    if (busy.current) throw new Error('Another change is saving. Please try again.');
    if (!owner || !alive.current) throw new Error('Your account changed. Reopen the course.');
    if (Platform.OS === 'web' && !navigator.onLine) throw new Error(OFFLINE_DRAFT);
    busy.current = true; sequence.current++;
    try {
      let data: AcademicData;
      if (!device && Platform.OS!=='web') data=parseAcademics(JSON.stringify(await saveOfflineChange(owner,'academics',change)),owner);
      else if (device) data = await saveDeviceAcademics(owner, change);
      else {
        if (!supabase) throw new Error('Account storage is unavailable.');
        const result = await supabase.rpc('mutate_mobile_academics', { change });
        if (result.error) throw serverError(result.error, result.status, result.error.code === '40001' ? 'Your courses changed elsewhere. Reload saved data, review your draft, then save again.' : 'The change could not be saved. Your draft is kept here.', DRAFT_KEPT);
        data = parseAcademics(JSON.stringify(result.data), owner);
      }
      if (!alive.current) throw new Error('Your account changed. Reopen your courses.');
      publish(data);
      if (!device && Platform.OS==='web') void cacheDomainSnapshot(owner, 'academics', JSON.stringify(data), data.revision).catch(()=>{
        if(alive.current)setState(old=>({...old,error:'Courses saved online, but the offline copy could not be updated.'}));
      });
      return data;
    } finally { busy.current = false; }
  }
  return <Context.Provider value={{ ...state, showArchived, setShowArchived, refresh, save, selectPeriod: id => setState(old => ({ ...old, selectedPeriod: id })) }}>{children}</Context.Provider>;
}
export function useCourses() { const value = useContext(Context); if (!value) throw new Error('CoursesProvider is missing.'); return value; }
