import AsyncStorage from '@react-native-async-storage/async-storage';
import {randomUUID} from 'expo-crypto';
import {addNetworkStateListener} from 'expo-network';
import {AppState} from 'react-native';
import {createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {useFoundation} from '@/features/foundation/provider';
import {supabase} from '@/lib/supabase';
import {isNetworkError,serverError} from '@/lib/network-error';
import {useFailures,useQuietRetry} from '@/lib/offline/sync-health';
import {readPrivate,writePrivate} from '@/features/writing/private-storage';
import {emptyNotes,notesKey,parseNotes,type CourseNote,type NoteDraft,type NoteStore} from './model';
type Conflict={id:string;local:CourseNote;remote:CourseNote};
type NotesContext={notes:CourseNote[];conflicts:Conflict[];pending:number;ready:boolean;error:string;syncFailure:string;save:(draft:NoteDraft,id?:string,expectedRevision?:number)=>Promise<CourseNote>;remove:(id:string,expectedRevision?:number)=>Promise<void>;refresh:()=>Promise<void>;keepBoth:(id:string)=>Promise<void>;activate:()=>void};
const Context=createContext<NotesContext|null>(null);
function fromRow(row:Record<string,any>):CourseNote{return {id:row.id,owner:row.owner,courseId:row.course_id,title:row.title,content:row.content,category:row.category,pinned:row.pinned,draft:row.draft,aiAssisted:row.ai_assisted,noteDate:row.note_date??row.created_at.slice(0,10),createdAt:Date.parse(row.created_at),updatedAt:Date.parse(row.updated_at),revision:row.revision,deleted:row.deleted,attachments:row.attachments??[],relatedTopic:row.related_topic??''};}
export function NotesProvider({children}:{children:ReactNode}){const {account}=useFoundation();return <Owned key={account?.id??'none'} owner={account?.kind==='google'?account.id:''}>{children}</Owned>;}
function Owned({owner,children}:{owner:string;children:ReactNode}){
 const [store,setStore]=useState<NoteStore>(emptyNotes(owner)),[ready,setReady]=useState(false),[error,setError]=useState(''),[syncFailure,setSyncFailure]=useState('');
 const [failures,settle]=useFailures();
 // Pending changes always push; the full download waits until a screen uses notes (see useNotes).
 const current=useRef(store),syncing=useRef(false),loaded=useRef(false),alive=useRef(true),tail=useRef(Promise.resolve()),wanted=useRef(false);
 const mutate=useCallback((change:(s:NoteStore)=>NoteStore)=>{const work=tail.current.then(async()=>{if(!alive.current)throw new Error('Account changed.');const next=change(current.current);await writePrivate(owner,notesKey(owner)+'.encrypted',JSON.stringify(next));current.current=next;if(alive.current)setStore(next);});tail.current=work.catch(()=>{});return work;},[owner]);
 const sync=useCallback(async function runSync(){if(!owner||!supabase||!loaded.current||syncing.current||!alive.current)return;if(!wanted.current&&!current.current.pending.length)return;syncing.current=true;const download=wanted.current;try{
  for(const pending of [...current.current.pending]){const result=await supabase.rpc('mutate_mobile_note',{change:{operation:pending.operation,...pending.note,baseRevision:pending.baseRevision??pending.note.revision-1}});if(result.error)throw serverError(result.error,result.status);if(!alive.current)return;
   if(result.data?.conflict)await mutate(s=>({...s,pending:s.pending.filter(p=>p.note.id!==pending.note.id),conflicts:[...(s.conflicts??[]).filter(c=>c.id!==pending.note.id),{id:pending.note.id,local:s.notes.find(n=>n.id===pending.note.id)??pending.note,remote:fromRow(result.data.entry)}]}));
   else await mutate(s=>({...s,pending:s.pending.filter(p=>p.operation!==pending.operation).map(p=>p.note.id===pending.note.id?{...p,baseRevision:pending.note.revision}:p)}));
  }
  if(download){
  const result=await supabase.from('mobile_course_notes').select('*').eq('owner',owner);if(result.error)throw serverError(result.error,result.status);if(!alive.current)return;
  await mutate(s=>{const protectedIds=new Set([...s.pending.map(p=>p.note.id),...(s.conflicts??[]).map(c=>c.id)]),merged=new Map(s.notes.map(n=>[n.id,n]));for(const row of result.data??[]){const note=fromRow(row);if(!protectedIds.has(note.id))merged.set(note.id,note);}return {...s,notes:[...merged.values()]};});
  }
  setSyncFailure('');settle(true);if(current.current.pending.length)setTimeout(()=>void runSync(),250);
 }catch(e){if(alive.current){setSyncFailure(e instanceof Error?e.message:String(e));settle(!isNetworkError(e));}}finally{syncing.current=false;if(!download&&wanted.current&&alive.current)void runSync();}},[owner,mutate,settle]);
 useQuietRetry(owner,'notes',ready,store.pending.length,failures,sync);
 const activate=useCallback(()=>{if(wanted.current)return;wanted.current=true;void sync();},[sync]);
 useEffect(()=>{alive.current=true;void (async()=>{let raw=await readPrivate(owner,notesKey(owner)+'.encrypted');if(!raw){raw=await AsyncStorage.getItem(notesKey(owner));if(raw){parseNotes(raw,owner);await writePrivate(owner,notesKey(owner)+'.encrypted',raw);await AsyncStorage.removeItem(notesKey(owner));}}if(!alive.current)return;current.current=parseNotes(raw,owner);setStore(current.current);loaded.current=true;setReady(true);void sync();})().catch(()=>setError('Saved notes could not be opened. Stored data has not been changed. Restart to retry.'));const app=AppState.addEventListener('change',v=>{if(v==='active')void sync();});const net=addNetworkStateListener(v=>{if(v.isConnected&&v.isInternetReachable!==false)void sync();});return()=>{alive.current=false;app.remove();net.remove();};},[owner,sync]);
 async function save(draft:NoteDraft,id=randomUUID(),expectedRevision?:number){if(!loaded.current||!owner)throw new Error('Wait for your notes to open.');if(!draft.courseId||!draft.title.trim())throw new Error('Choose a course and give your note a title.');let note!:CourseNote;await mutate(s=>{if(s.conflicts?.some(c=>c.id===id))throw new Error('Keep both versions before editing this note.');const prior=s.notes.find(n=>n.id===id),pending=s.pending.find(p=>p.note.id===id);note={...prior,...draft,id,owner,createdAt:prior?.createdAt??Date.now(),updatedAt:Date.now(),revision:(prior?.revision??0)+1,deleted:false};if(expectedRevision!==undefined&&prior&&prior.revision!==expectedRevision)return {...s,notes:[...s.notes.filter(n=>n.id!==id),note],pending:s.pending.filter(p=>p.note.id!==id),conflicts:[...(s.conflicts??[]),{id,local:note,remote:prior}]};return {...s,notes:[...s.notes.filter(n=>n.id!==id),note],pending:[...s.pending.filter(p=>p.note.id!==id),{operation:randomUUID(),note,baseRevision:pending?.baseRevision??prior?.revision??0}]};});void sync();return note;}
 async function remove(id:string,expectedRevision?:number){await mutate(s=>{const prior=s.notes.find(n=>n.id===id);if(!prior)return s;if(expectedRevision!==undefined&&prior.revision!==expectedRevision)throw new Error('This writing changed on another device. Return to the list to review it before deleting.');if(s.conflicts?.some(c=>c.id===id))throw new Error('Keep both versions before deleting this note.');const note={...prior,deleted:true,updatedAt:Date.now(),revision:prior.revision+1};return {...s,notes:s.notes.map(n=>n.id===id?note:n),pending:[...s.pending.filter(p=>p.note.id!==id),{operation:randomUUID(),note,baseRevision:s.pending.find(p=>p.note.id===id)?.baseRevision??prior.revision}]};});void sync();}
 async function keepBoth(id:string){await mutate(s=>{const c=s.conflicts?.find(c=>c.id===id);if(!c)return s;const copy={...c.local,id:randomUUID(),title:c.local.title.slice(0,140)+' (device copy)',revision:1,deleted:false};return {...s,notes:[...s.notes.filter(n=>n.id!==id),c.remote,copy],conflicts:s.conflicts?.filter(c=>c.id!==id),pending:[...s.pending,{operation:randomUUID(),note:copy,baseRevision:0}]};});void sync();}
 return <Context.Provider value={{notes:store.notes.filter(n=>!n.deleted),conflicts:store.conflicts??[],pending:store.pending.length,ready,error,syncFailure,save,remove,refresh:sync,keepBoth,activate}}>{children}</Context.Provider>;
}
export function useNotes(){const value=useContext(Context);if(!value)throw new Error('NotesProvider is missing.');const {activate}=value;useEffect(()=>{activate();},[activate]);return value;}
// Sync status: read the count of waiting changes without starting a download.
export function useNotesPassive(){return useContext(Context);}
