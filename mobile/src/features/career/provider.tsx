import AsyncStorage from '@react-native-async-storage/async-storage';
import {randomUUID} from 'expo-crypto';
import {addNetworkStateListener} from 'expo-network';
import {AppState} from 'react-native';
import {createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {useFoundation} from '@/features/foundation/provider';
import {supabase} from '@/lib/supabase';
import {isNetworkError,serverError} from '@/lib/network-error';
import {useFailures,useQuietRetry} from '@/lib/offline/sync-health';
import {careerKey,goalKey,emptyCareer,parseCareer,saveStamp,type CareerApplication,type CareerDraft,type CareerStore} from './model';
import {cancelCareerReminder,scheduleCareerReminder} from './reminders';
type Value={applications:CareerApplication[];pending:number;syncFailure:string;save:(draft:CareerDraft|CareerApplication,id?:string,ai?:boolean,quiet?:boolean)=>Promise<CareerApplication>;goal:number;setGoal:(goal:number)=>Promise<void>;remove:(id:string)=>Promise<void>;duplicate:(id:string)=>Promise<CareerApplication|undefined>;refresh:()=>Promise<void>;activate:()=>void};
const Context=createContext<Value|null>(null);
export function CareerProvider({children}:{children:ReactNode}){const {account}=useFoundation();return <Owned key={account?.id??'none'} owner={account?.kind==='google'?account.id:''}>{children}</Owned>;}
function Owned({owner,children}:{owner:string;children:ReactNode}){const [store,setStore]=useState<CareerStore>(emptyCareer(owner)),[ready,setReady]=useState(false),[syncFailure,setSyncFailure]=useState(''),[goal,setGoalState]=useState(5);
 // Weekly application goal (023 FR-024), kept on this device per account.
 useEffect(()=>{let active=true;void AsyncStorage.getItem(goalKey(owner)).then(v=>{const n=Number(v);if(active&&n>=1&&n<=30)setGoalState(n);});return()=>{active=false;};},[owner]);
 const setGoal=useCallback(async(value:number)=>{const n=Math.max(1,Math.min(30,Math.round(value)));setGoalState(n);await AsyncStorage.setItem(goalKey(owner),String(n));},[owner]);const current=useRef(store),syncing=useRef(false);
 // Pending changes always push; the full download waits until a screen uses career (see useCareer).
 const wanted=useRef(false),alive=useRef(true),loaded=useRef(false);
 const [failures,settle]=useFailures();
 const persist=useCallback(async(next:CareerStore)=>{current.current=next;setStore(next);await AsyncStorage.setItem(careerKey(owner),JSON.stringify(next));},[owner]);
 const sync=useCallback(async function runSync(){if(!owner||!supabase||!loaded.current||syncing.current)return;if(!wanted.current&&!current.current.pending.length)return;syncing.current=true;const download=wanted.current;try{let local=current.current;for(const pending of [...local.pending]){const result=await supabase.rpc('mutate_mobile_career',{change:{operation:pending.operation,...pending.application}});if(result.error)throw serverError(result.error,result.status);local={...local,pending:local.pending.filter(x=>x.operation!==pending.operation)};await persist(local);}if(download){const result=await supabase.from('mobile_career_applications').select('document').eq('owner',owner);if(result.error)throw serverError(result.error,result.status);const remote=(result.data??[]).map(x=>x.document as CareerApplication);const pendingIds=new Set(local.pending.map(x=>x.application.id)),merged=new Map(local.applications.map(x=>[x.id,x]));for(const app of remote)if(!pendingIds.has(app.id))merged.set(app.id,app);await persist({...local,applications:[...merged.values()]});}setSyncFailure('');settle(true);}catch(e){if(alive.current){setSyncFailure(e instanceof Error?e.message:String(e));settle(!isNetworkError(e));}}finally{syncing.current=false;if(!download&&wanted.current&&alive.current)void runSync();}},[owner,persist,settle]);
 useQuietRetry(owner,'careers',ready,store.pending.length,failures,sync);
 const activate=useCallback(()=>{if(wanted.current)return;wanted.current=true;void sync();},[sync]);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{let active=true;void AsyncStorage.getItem(careerKey(owner)).then(raw=>{if(active){const next=parseCareer(raw,owner);current.current=next;setStore(next);loaded.current=true;setReady(true);void sync();}});const app=AppState.addEventListener('change',v=>{if(v==='active')void sync();}),net=addNetworkStateListener(v=>{if(v.isConnected!==false&&v.isInternetReachable!==false)void sync();});return()=>{active=false;app.remove();net.remove();};},[owner,sync]);
 async function queue(application:CareerApplication){const next={...current.current,applications:[...current.current.applications.filter(x=>x.id!==application.id),application],pending:[...current.current.pending.filter(x=>x.application.id!==application.id),{operation:randomUUID(),application}]};await persist(next);void sync();return application;}
 async function save(draft:CareerDraft|CareerApplication,id=randomUUID(),ai=false,quiet=false){const prior=current.current.applications.find(x=>x.id===id),now=Date.now();const {activity,statusChangedAt}=saveStamp(draft,prior,now,ai,randomUUID,quiet);let application={...draft,id,owner,createdAt:prior?.createdAt??now,updatedAt:now,revision:(prior?.revision??0)+1,deleted:false,activity,statusChangedAt} as CareerApplication;if(prior?.nextStep?.notificationId)await cancelCareerReminder(prior.nextStep.notificationId);const notificationId=await scheduleCareerReminder(application);if(notificationId&&application.nextStep)application={...application,nextStep:{...application.nextStep,notificationId}};return queue(application);}
 async function remove(id:string){const prior=current.current.applications.find(x=>x.id===id);if(prior){await cancelCareerReminder(prior.nextStep?.notificationId);await queue({...prior,deleted:true,updatedAt:Date.now(),revision:prior.revision+1});}}
 async function duplicate(id:string){const prior=current.current.applications.find(x=>x.id===id);if(!prior)return;const {activity:_,...copy}=prior;return save({...copy,company:prior.company,title:prior.title+' (copy)',draft:true,archived:false,documents:prior.documents.map(x=>({...x,id:randomUUID()})),notes:prior.notes.map(x=>({...x,id:randomUUID()}))});}
 return <Context.Provider value={{goal,setGoal,applications:store.applications.filter(x=>!x.deleted),pending:store.pending.length,syncFailure,save,remove,duplicate,refresh:sync,activate}}>{children}</Context.Provider>;
}
export function useCareer(){const value=useContext(Context);if(!value)throw new Error('CareerProvider is missing.');const {activate}=value;useEffect(()=>{activate();},[activate]);return value;}
// Overview: read the locally loaded applications without starting a download (spec 028/030).
export function useCareerPassive(){return useContext(Context);}
