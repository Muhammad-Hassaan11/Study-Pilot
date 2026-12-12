import { supabase } from '@/lib/supabase';
import { pendingOperations } from '@/lib/offline/sync-runtime';
import { perf } from '@/lib/perf';
import { isNetworkError, serverError, UNREACHABLE } from '@/lib/network-error';
async function requireSyncedPlanner(){
 const {data}=await supabase!.auth.getSession();
 if(data.session && (await pendingOperations(data.session.user.id)).length)
  throw new Error('Sync or review your pending study changes before asking AI to change your planner.');
}
export type SavedItem = { id:string;kind:string;title:string;detail:string;date:string };
export type Message = { id?:string;role:'user'|'assistant';text:string;createdAt:string;source?:'typed'|'voice';mediaId?:string;duration?:number;kind?:string;items?:SavedItem[];operation?:string;undoUntil?:string;undone?:boolean };
export type Conversation = {revision:number;messages:Message[];pending:unknown};
export type Turn = {id:string;text:string;revision:number;source:'typed'|'voice';mediaId?:string;selectedPeriod:string};
export class AIServiceUnavailable extends Error {}
export async function aiRequest<T>(body:unknown):Promise<T> {
 if(!supabase)throw new Error('Sign in to use Kaivo AI.');
 if((body as {action?:string})?.action==='turn')await requireSyncedPlanner();
 const client=supabase;
 const {data,error}=await perf.time(`api:mobile-ai-planner:${(body as {action?:string})?.action??'unknown'}`,()=>client.functions.invoke('mobile-ai-planner',{body:body as Record<string,unknown>}),r=>r.error?`error ${r.error.context?.status??''}`:'ok');
 if(error){let message=isNetworkError(error)?UNREACHABLE:'Kaivo AI is not available right now. Try again later.';try{const detail=await error.context?.json();if(detail?.error)message=detail.error;}catch{}const status=error.context?.status;if(!status||status>=500)throw new AIServiceUnavailable(message);throw new Error(message);}
 return data as T;
}
// Capabilities are server configuration flags; reuse them per account for a few minutes.
let capabilities:{owner:string;at:number;value:Promise<unknown>}|null=null;
export async function aiCapabilities<T>():Promise<T>{
 if(!supabase)return aiRequest<T>({action:'capabilities'});
 const {data}=await supabase.auth.getSession(),owner=data.session?.user.id??'';
 if(capabilities&&capabilities.owner===owner&&Date.now()-capabilities.at<300000)return capabilities.value as Promise<T>;
 const entry={owner,at:Date.now(),value:aiRequest<T>({action:'capabilities'})};
 capabilities=entry;
 entry.value.catch(()=>{if(capabilities===entry)capabilities=null;});
 return entry.value as Promise<T>;
}
export async function aiState<T>(action:string,args:unknown={}):Promise<T>{
 if(supabase && action==='undo')await requireSyncedPlanner();
 if(!supabase)throw new Error('Sign in to use Kaivo AI.');const {data,error,status}=await supabase.rpc('mobile_ai_client',{action,args});if(error)throw serverError(error,status);return data as T;
}
export async function mediaBytes(id:string){
 if(!supabase)throw new Error('Sign in again.');const {data}=await supabase.auth.getSession();
 if(!data.session)throw new Error('Sign in again.');
 const token=data.session.access_token;
 const response=await perf.time('api:mobile-ai-planner:media',()=>fetch(process.env.EXPO_PUBLIC_SUPABASE_URL+'/functions/v1/mobile-ai-planner',{method:'POST',headers:{Authorization:`Bearer ${token}`,apikey:process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,'Content-Type':'application/json'},body:JSON.stringify({action:'media',id})}),r=>String(r.status));
 if(!response.ok)throw new Error('Audio unavailable.');return {bytes:new Uint8Array(await response.arrayBuffer()),type:response.headers.get('content-type')??'audio/mp4'};
}
