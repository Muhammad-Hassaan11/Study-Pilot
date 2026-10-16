import AsyncStorage from '@react-native-async-storage/async-storage';
import { usePathname } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, AppState, Platform } from 'react-native';
import { useFoundation } from '../foundation/provider';
import { supabase } from '@/lib/supabase';
import { activeSession, applyOperation, DURATION, elapsed, emptyStudy, nextOrdinal, studySummary, validateStudy, type Operation, type Study } from './model';
import { enableReminder } from './reminders';
import { reconcileReminder } from './reminder-runtime';
import { loadOfflineStudy, saveOfflineStudy, requestSync, refreshOfflineDomain } from '@/lib/offline/sync-runtime';
import { onOfflineChange } from '@/lib/offline/sync-session';


type Stored = { data: Study; pending: Operation[]; checked: number };
type Value = { data: Study; summary: ReturnType<typeof studySummary>; session: ReturnType<typeof activeSession>; latest: Study['sessions'][number] | undefined; now: number; ready: boolean; historyReady: boolean; busy: boolean; error: string; recovery: boolean; pending: boolean; refresh: () => Promise<void>; transition: (kind: 'pause'|'resume'|'end'|'complete') => Promise<void>; start: (courseId: string|null, courseName: string) => Promise<void>; preferences: (goal: number, reminder: boolean) => Promise<void> };
const Context = createContext<Value | null>(null);
export function StudyProvider({children}:{children:ReactNode}) { const {account}=useFoundation(); return <Owned key={account?.id ?? 'none'}>{children}</Owned>; }
function Owned({children}:{children:ReactNode}) {
  const pathname=usePathname();
  const {account,profile}=useFoundation(), owner=account?.id ?? '', key=`studypilot.study.v1.${owner}`;
  const native=Platform.OS!=='web'&&account?.kind==='google';
  const [saved,setSaved]=useState<Stored>({data:emptyStudy(owner),pending:[],checked:0}), ref=useRef(saved);
  const [historyReady,setHistoryReady]=useState(false);
  const [ready,setReady]=useState(false), [busy,setBusy]=useState(false), [error,setError]=useState(''), [recovery,setRecovery]=useState(false), [now,setNow]=useState(Date.now);
  const [initialAnchor]=useState(()=>({wall:Date.now(),mono:performance.now()}));
  const locked=useRef(false), syncing=useRef(false), alive=useRef(true), anchor=useRef(initialAnchor), foreground=useRef(true);
  const loadSequence=useRef(0);
  const currentTime=()=>anchor.current.wall+performance.now()-anchor.current.mono;
  async function persist(value: Stored) { await AsyncStorage.setItem(key,JSON.stringify(value)); if(alive.current){ref.current=value;setSaved(value);setHistoryReady(true);} }
  async function sync() {
    if(native){
      await requestSync(owner);
      await refreshOfflineDomain(owner,'study');
      await loadLocal();
      return;
    }
    if(!supabase || !owner || account?.kind==='device') return;
    const auth=await supabase.auth.getSession();
    if(!alive.current || auth.data.session?.user.id!==owner) return;
    while(ref.current.pending.length) {
      const op=ref.current.pending[0];
      const auth=await supabase.auth.getSession();
      if(!alive.current || auth.data.session?.user.id!==owner)return;
      const result=await supabase.rpc('mutate_mobile_study',{change:op});
      if(result.error?.code==='40001'){
        const fresh=await supabase.from('mobile_study').select('document').eq('owner',owner).maybeSingle();
        if(fresh.error)throw new Error(fresh.error.message);
        if(!alive.current||locked.current)return;
        let merged=validateStudy(fresh.data?.document??emptyStudy(owner),owner);
        const retained:Operation[]=[];
        for(const pending of ref.current.pending.filter(item=>item.id!==op.id)){
          try{merged=applyOperation(merged,pending);retained.push(pending);}catch{/* Superseded by the canonical session. */}
        }
        locked.current=true;try{await persist({data:merged,pending:retained,checked:Date.now()});}finally{locked.current=false;}
        setError('Another device changed this session. The canonical record was restored; superseded local work earned no credit.');
        continue;
      }
      if(result.error) throw new Error(result.error.message);
      if(!alive.current || locked.current) return;
      const remote=validateStudy(result.data as Study,owner);
      if(remote.owner!==owner)throw new Error('Study account changed.');
      const remaining=ref.current.pending.filter(p=>p.id!==op.id);
      let merged=remote;
      const retained:Operation[]=[];
      if(remote.sessions.some(s=>(s as typeof s & {conflict?:boolean}).conflict))setError('Another device has the earliest accepted session. The conflicting session was ended without credit.');
      for(const pending of remaining) { try { merged=applyOperation(merged,pending);retained.push(pending); } catch { setError('Another device changed this session. The earliest accepted session is kept; conflicting sessions earn no credit.'); } }
      locked.current=true;try{await persist({data:merged,pending:retained,checked:Date.now()});}finally{locked.current=false;}
    }
    const result=await supabase.from('mobile_study').select('document').eq('owner',owner).maybeSingle();
    if(result.error) throw new Error(result.error.message);
    if(alive.current&&!locked.current&&!ref.current.pending.length) {locked.current=true;try{await persist({data:validateStudy(result.data?.document ?? emptyStudy(owner),owner),pending:[],checked:Date.now()});}finally{locked.current=false;}}
  }
  async function loadLocal() {
    const ticket=++loadSequence.current;
    try {
      const raw=await AsyncStorage.getItem(key);
      if(!alive.current||ticket!==loadSequence.current)return;
      if(native){
        let value=await loadOfflineStudy(owner,raw);
        if(!value){await refreshOfflineDomain(owner,'study');value=await loadOfflineStudy(owner,raw);}
        if(!value)throw new Error('Connect once to download Focus for offline use.');
        if(!alive.current||ticket!==loadSequence.current)return;
        ref.current=value;setSaved(value);setHistoryReady(true);
        if(Date.now()<value.checked-60000)setRecovery(true);
        setReady(true);setError('');return;
      }
      if(raw){
        const value=JSON.parse(raw) as Stored;
        validateStudy(value.data,owner);
        if(!Array.isArray(value.pending)||value.pending.some(op=>op.owner!==owner)||!Number.isFinite(value.checked))throw new Error('Saved study operations could not be read.');
        ref.current=value;setSaved(value);setHistoryReady(true);
        if(Date.now()<value.checked-60000)setRecovery(true);
      } else if(account?.kind==='device')setHistoryReady(true);
      setReady(true);setError('');
    } catch(e){if(alive.current&&ticket===loadSequence.current)setError((e as Error).message);}
  }
  async function refresh() {
    if(syncing.current)return;
    if(!ready){await loadLocal();return;}
    syncing.current=true;
    try { setError(''); await sync(); } catch(e) { if(alive.current)setError(`Study data is cached or unavailable. ${(e as Error).message}`); }
    finally {syncing.current=false;}
  }
  useEffect(()=>{
    alive.current=true;
    const initial=setTimeout(()=>void loadLocal(),0);
    return()=>{clearTimeout(initial);alive.current=false;};
    // The owner-keyed component isolates every account's disk and network work.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[key,owner]);
  useEffect(()=>onOfflineChange((changedOwner,domain)=>{
    if(native&&changedOwner===owner&&(domain===null||domain==='study')&&!locked.current)void loadLocal();
    // Owner-keyed lifecycle and loadLocal's alive check isolate stale results.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }),[native,owner]);
  useEffect(()=>{const timer=setTimeout(()=>{if(ready)void refresh();},0);return()=>clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[ready]);
  useEffect(()=>{
    let timer:ReturnType<typeof setTimeout>|undefined;
    function stop(){if(timer)clearTimeout(timer);timer=undefined;}
    function schedule(){stop();if(!foreground.current)return;timer=setTimeout(()=>{if(Math.abs(Date.now()-currentTime())>60000)setRecovery(true);setNow(currentTime());schedule();},pathname==='/focus'?1000:60000-Date.now()%60000);}
    const listener=AppState.addEventListener('change',state=>{foreground.current=state==='active';if(state==='active'){const wall=Date.now();if(wall<ref.current.checked-60000)setRecovery(true);else{anchor.current={wall,mono:performance.now()};setNow(wall);}schedule();void refresh();}else stop();});
    schedule();
    const retry=setInterval(()=>{if(foreground.current)void refresh();},30000);
    return()=>{listener.remove();stop();clearInterval(retry);};
    // Reconciliation reads the latest durable journal through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[ready,pathname]);
  async function commit(op: Operation) {
    if(!alive.current)throw new Error('Study account changed.');
    if(locked.current || !ready || !owner)throw new Error('Study data is busy. Please try again.');
    loadSequence.current++;
    locked.current=true;setBusy(true);
    try {
      if(native){await saveOfflineStudy(owner,op);await loadLocal();}
      else{
        const data=applyOperation(ref.current.data,op);
        await persist({data,pending:account?.kind==='device'?[]:[...ref.current.pending,op],checked:Date.now()});
      }
      if(!alive.current)return;
      if(op.kind==='end'){setRecovery(false);anchor.current={wall:Date.now(),mono:performance.now()};}
      if(op.kind==='complete')AccessibilityInfo.announceForAccessibility('Session complete. 25 minutes added.');
      setError('');
    } catch(e){if(alive.current)setError((e as Error).message);throw e;}
    finally {locked.current=false;if(alive.current)setBusy(false);}
    void refresh();
  }
  const session=activeSession(saved.data);
  async function transition(kind:'pause'|'resume'|'end'|'complete') {
    const session=activeSession(ref.current.data);if(!session || (recovery && kind!=='end'))return;
    const at=currentTime();
    await commit({id:randomUUID(),owner,sessionId:session.id,revision:session.revision,kind:kind==='pause'&&elapsed(session,at)>=DURATION?'complete':kind,at});
  }
  useEffect(()=>{if(ready&&!busy&&!recovery&&session?.status==='running'&&elapsed(session,now)>=DURATION)void transition('complete').catch(()=>{});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[now,ready,busy,recovery,session?.id,session?.status]);
  useEffect(()=>{
    if(!historyReady)return;
    let current=true;
    const expiry=saved.data.reminder&&session?.status==='running'&&!recovery?session.expiry:null;
    void reconcileReminder(owner,expiry,()=>current&&alive.current).catch(()=>{
      if(current&&alive.current)setError('Completion reminder could not be scheduled. Your timer still works.');
    });
    return()=>{current=false;};
  },[owner,historyReady,saved.data.reminder,session?.status,session?.expiry,recovery]);
  async function start(courseId:string|null,courseName:string) {
    if(recovery)return;const at=currentTime(), id=randomUUID(), next=nextOrdinal(ref.current.data);
    await commit({id:randomUUID(),owner,sessionId:id,revision:0,kind:'start',at,session:{id,owner,courseId,courseName,setId:next.setId||randomUUID(),ordinal:next.ordinal,duration:DURATION,status:'running',active:0,resumed:at,expiry:at+DURATION*1000,finished:null,timezone:profile?.timezone||'UTC',revision:0,created:at,updated:at}});
  }
  async function preferences(goal:number,reminder:boolean) {
    if(reminder&&!saved.data.reminder && !await enableReminder())throw new Error('Reminder permission was not granted. You can still use Focus.');
    await commit({id:randomUUID(),owner,sessionId:'preferences',revision:ref.current.data.preferenceRevision,kind:'preferences',at:currentTime(),goal,reminder});
  }
  const latest=[...saved.data.sessions].sort((a,b)=>b.created-a.created||b.id.localeCompare(a.id))[0];
  return <Context.Provider value={{data:saved.data,summary:studySummary(saved.data,now,profile?.timezone||'UTC'),session,latest,now,ready,historyReady,busy,error,recovery,pending:saved.pending.length>0,refresh,transition,start,preferences}}>{children}</Context.Provider>;
}
export function useStudy(){const value=useContext(Context);if(!value)throw new Error('StudyProvider missing');return value;}
