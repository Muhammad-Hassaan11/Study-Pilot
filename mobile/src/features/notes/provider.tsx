import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { addNetworkStateListener } from 'expo-network';
import { AppState } from 'react-native';
import { createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode } from 'react';
import { useFoundation } from '@/features/foundation/provider';
import { supabase } from '@/lib/supabase';
import { emptyNotes,notesKey,parseNotes,type CourseNote,type NoteDraft,type NoteStore } from './model';

type NotesContext={notes:CourseNote[];pending:number;ready:boolean;error:string;save:(draft:NoteDraft,id?:string)=>Promise<CourseNote>;remove:(id:string)=>Promise<void>;refresh:()=>Promise<void>};
const Context=createContext<NotesContext|null>(null);
export function NotesProvider({children}:{children:ReactNode}){const {account}=useFoundation();return <Owned key={account?.id??'none'} owner={account?.kind==='google'?account.id:''}>{children}</Owned>;}
function Owned({owner,children}:{owner:string;children:ReactNode}){
 const [store,setStore]=useState<NoteStore>(emptyNotes(owner)),[ready,setReady]=useState(!owner),[error,setError]=useState('');const current=useRef(store),syncing=useRef(false);
 const persist=useCallback(async(next:NoteStore)=>{current.current=next;setStore(next);await AsyncStorage.setItem(notesKey(owner),JSON.stringify(next));},[owner]);
 const sync=useCallback(async()=>{if(!owner||!supabase||syncing.current)return;syncing.current=true;try{
   let local=current.current;
   for(const pending of [...local.pending]){const result=await supabase.rpc('mutate_mobile_note',{change:{operation:pending.operation,...pending.note}});if(result.error)throw new Error(result.error.message);local={...local,pending:local.pending.filter(item=>item.operation!==pending.operation)};await persist(local);}
   const result=await supabase.from('mobile_course_notes').select('*').eq('owner',owner);if(result.error)throw new Error(result.error.message);
   const remote=(result.data??[]).map(row=>({id:row.id,owner:row.owner,courseId:row.course_id,title:row.title,content:row.content,category:row.category,pinned:row.pinned,draft:row.draft,aiAssisted:row.ai_assisted,noteDate:row.note_date??row.created_at.slice(0,10),createdAt:Date.parse(row.created_at),updatedAt:Date.parse(row.updated_at),revision:row.revision,deleted:row.deleted})) as CourseNote[];
   const pendingIds=new Set(local.pending.map(item=>item.note.id)),merged=new Map(local.notes.map(note=>[note.id,note]));for(const note of remote)if(!pendingIds.has(note.id))merged.set(note.id,note);
   await persist({...local,notes:[...merged.values()]});setError('');
 }catch(e){setError(e instanceof Error?e.message:'Notes will sync when the connection returns.');}finally{syncing.current=false;}},[owner,persist]);
 const refresh=useCallback(async()=>{await sync();},[sync]);
 useEffect(()=>{let active=true;void AsyncStorage.getItem(notesKey(owner)).then(raw=>{if(active){const next=parseNotes(raw,owner);current.current=next;setStore(next);setReady(true);void sync();}}).catch(e=>{if(active){setError(String(e));setReady(true);}});const app=AppState.addEventListener('change',v=>{if(v==='active')void sync();});const net=addNetworkStateListener(v=>{if(v.isConnected!==false&&v.isInternetReachable!==false)void sync();});return()=>{active=false;app.remove();net.remove();};},[owner,sync]);
 async function queue(note:CourseNote){const next={...current.current,notes:[...current.current.notes.filter(n=>n.id!==note.id),note],pending:[...current.current.pending.filter(p=>p.note.id!==note.id),{operation:randomUUID(),note}]};await persist(next);void sync();return note;}
 async function save(draft:NoteDraft,id=randomUUID()){const prior=current.current.notes.find(n=>n.id===id),now=Date.now();return queue({...draft,id,owner,createdAt:prior?.createdAt??now,updatedAt:now,revision:(prior?.revision??0)+1,deleted:false});}
 async function remove(id:string){const prior=current.current.notes.find(n=>n.id===id);if(prior)await queue({...prior,deleted:true,updatedAt:Date.now(),revision:prior.revision+1});}
 return <Context.Provider value={{notes:store.notes.filter(n=>!n.deleted),pending:store.pending.length,ready,error,save,remove,refresh}}>{children}</Context.Provider>;
}
export function useNotes(){const value=useContext(Context);if(!value)throw new Error('NotesProvider is missing.');return value;}
