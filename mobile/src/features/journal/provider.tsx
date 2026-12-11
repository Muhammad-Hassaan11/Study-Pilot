import {createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {AppState} from 'react-native';
import {randomUUID} from 'expo-crypto';
import {addNetworkStateListener,getNetworkStateAsync} from 'expo-network';
import {useFoundation} from '@/features/foundation/provider';
import {supabase} from '@/lib/supabase';
import {readPrivate,writePrivate} from '@/features/writing/private-storage';
import {emptyJournal,parseJournal,queueEntry,mergeJournal,validJournal,type JournalDraft,type JournalEntry,type JournalStore} from './model';
import {journalSyncMessage} from './sync-status';
type Value={syncMessage:string;entries:JournalEntry[];conflicts:JournalStore['conflicts'];ready:boolean;pending:number;error:string;save:(draft:JournalDraft,id?:string,expectedRevision?:number)=>Promise<JournalEntry>;remove:(id:string,expectedRevision?:number)=>Promise<void>;removeAll:()=>Promise<void>;retry:()=>Promise<void>;keepBoth:(id:string)=>Promise<void>;activate:()=>void};
const Context=createContext<Value|null>(null);
export function JournalProvider({children}:{children:ReactNode}){const {account}=useFoundation();return <Owned key={account?.id??'none'} owner={account?.kind==='google'?account.id:''}>{children}</Owned>;}
function Owned({owner,children}:{owner:string;children:ReactNode}){
 const [store,setStore]=useState(()=>emptyJournal(owner)),[ready,setReady]=useState(false),[error,setError]=useState(''),[syncMessage,setSyncMessage]=useState('Entries save on this device, even offline.');
 // Pending changes always push; the full download waits until a screen uses the journal (see useJournal).
 const current=useRef(store),loaded=useRef(false),alive=useRef(true),syncing=useRef(false),tail=useRef(Promise.resolve()),wanted=useRef(false);
 const mutate=useCallback((change:(s:JournalStore)=>JournalStore)=>{const work=tail.current.then(async()=>{if(!alive.current)throw new Error('Account changed.');const next=change(current.current);await writePrivate(owner,`studypilot.journal.v1.${owner}`,JSON.stringify(next));current.current=next;if(alive.current)setStore(next);});tail.current=work.catch(()=>{});return work;},[owner]);
 const retry=useCallback(async function runSync(){
  if(!owner||!loaded.current||syncing.current||!alive.current)return;
  if(!supabase){setSyncMessage('Cloud sync is not configured. You can keep writing and saving on this device.');return;}
  if(!wanted.current&&!current.current.pending.length)return;
  syncing.current=true;const download=wanted.current;
  try{
   const network=await getNetworkStateAsync().catch(()=>null);
   if(!alive.current)return;
   if(network&&(network.isConnected===false||network.isInternetReachable===false)){setSyncMessage('You are offline. Entries save on this device and sync when you reconnect.');return;}
   setSyncMessage('Syncing journal...');
   for(const p of [...current.current.pending]){
   const result=await supabase.rpc('mutate_mobile_journal',{change:{...p.entry,operation:p.operation,baseRevision:p.baseRevision}});if(result.error)throw result.error;if(!alive.current)return;
   if(result.data?.conflict){await mutate(s=>({...s,conflicts:[...s.conflicts.filter(c=>c.id!==p.entry.id),{id:p.entry.id,local:s.entries.find(e=>e.id===p.entry.id)??p.entry,remote:result.data.entry}],pending:s.pending.filter(x=>x.entry.id!==p.entry.id)}));}
   else await mutate(s=>({...s,pending:s.pending.filter(x=>x.operation!==p.operation).map(x=>x.entry.id===p.entry.id?{...x,baseRevision:p.entry.revision}:x)}));
  }
  if(download){
  const result=await supabase.from('mobile_journal_entries').select('document').eq('owner',owner);if(result.error)throw result.error;if(!alive.current)return;
  await mutate(s=>mergeJournal(s,(result.data??[]).map(r=>r.document as JournalEntry)));
  }
  setSyncMessage(current.current.pending.length?'Saved on this device. Syncing changes...':'Journal synced. Entries are also saved on this device.');if(current.current.pending.length)setTimeout(()=>void runSync(),250);
  }catch(e){if(alive.current)setSyncMessage(journalSyncMessage(e));}finally{syncing.current=false;if(!download&&wanted.current&&alive.current)void runSync();}
 },[owner,mutate]);
 const activate=useCallback(()=>{if(wanted.current)return;wanted.current=true;void retry();},[retry]);
 useEffect(()=>{alive.current=true;void readPrivate(owner,`studypilot.journal.v1.${owner}`).then(raw=>{if(!alive.current)return;current.current=parseJournal(raw,owner);setStore(current.current);loaded.current=true;setReady(true);void retry();}).catch(()=>setError('Your private journal could not be opened. Stored writing has not been changed. Restart to retry.'));const app=AppState.addEventListener('change',s=>{if(s==='active')void retry();});const net=addNetworkStateListener(s=>{if(s.isConnected===false||s.isInternetReachable===false)setSyncMessage('You are offline. Entries save on this device and sync when you reconnect.');else void retry();});return()=>{alive.current=false;app.remove();net.remove();};},[owner,retry]);
 async function save(draft:JournalDraft,id=randomUUID(),expectedRevision?:number){
  if(!loaded.current||!owner)throw new Error('Wait for your private journal to open.');validJournal(draft);let entry!:JournalEntry;
  await mutate(s=>{if(s.conflicts.some(c=>c.id===id))throw new Error('Review the two saved versions before editing this entry.');const prior=s.entries.find(e=>e.id===id);entry={...draft,id,owner,createdAt:prior?.createdAt??Date.now(),updatedAt:Date.now(),revision:(prior?.revision??0)+1};if(expectedRevision!==undefined&&prior&&prior.revision!==expectedRevision){return {...s,entries:[...s.entries.filter(e=>e.id!==id),entry],pending:s.pending.filter(p=>p.entry.id!==id),conflicts:[...s.conflicts,{id,local:entry,remote:prior}]};}return queueEntry(s,entry,randomUUID());});void retry();return entry;
 }
 async function remove(id:string,expectedRevision?:number){await mutate(s=>{const prior=s.entries.find(e=>e.id===id);if(!prior)return s;if(expectedRevision!==undefined&&prior.revision!==expectedRevision)throw new Error('This writing changed on another device. Return to the list to review it before deleting.');if(s.conflicts.some(c=>c.id===id))throw new Error('Keep both versions before deleting this entry.');return queueEntry(s,{...prior,title:'',body:'',tags:[],mood:'',courseId:'',attachments:[],deleted:true,revision:prior.revision+1,updatedAt:Date.now()},randomUUID());});void retry();}
 async function removeAll(){if(current.current.conflicts.length)throw new Error('Review conflicting versions before deleting your journal.');for(const entry of current.current.entries.filter(e=>!e.deleted))await remove(entry.id);}
 async function keepBoth(id:string){await mutate(s=>{const conflict=s.conflicts.find(c=>c.id===id);if(!conflict)return s;const copy={...conflict.local,id:randomUUID(),title:conflict.local.title?`${conflict.local.title.slice(0,140)} (device copy)`:'Device copy',revision:1,deleted:false};return queueEntry({...s,conflicts:s.conflicts.filter(c=>c.id!==id),entries:[...s.entries.filter(e=>e.id!==id),conflict.remote]},copy,randomUUID());});void retry();}
 return <Context.Provider value={{syncMessage,entries:store.entries.filter(e=>!e.deleted),conflicts:store.conflicts,ready,pending:store.pending.length,error,save,remove,removeAll,retry,keepBoth,activate}}>{children}</Context.Provider>;
}
export function useJournal(){const value=useContext(Context);if(!value)throw new Error('JournalProvider missing');const {activate}=value;useEffect(()=>{activate();},[activate]);return value;}
// Overview: read the locally loaded entries without starting a sync (spec 028/030).
export function useJournalPassive(){return useContext(Context);}
