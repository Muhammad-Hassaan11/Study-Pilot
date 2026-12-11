import { supabase } from '../supabase';
import { getNetworkStateAsync } from 'expo-network';
import { emptyAcademics } from '../../features/courses/model';
import { emptyPlanner } from '../../features/planner/model';
import { emptyGrading } from '../../features/grading/model';
import { emptyStudy } from '../../features/study/model';
import { profileDocument, type ProfileChange, type StudyChange } from './personal-domain';
import type { Profile } from '../../features/foundation/model';
import { SyncError, type SyncDomain, type SyncTransport } from './sync-model';

async function withDeadline<T>(request:(signal:AbortSignal)=>PromiseLike<T>):Promise<T>{
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),30_000);
  try{return await request(controller.signal);}finally{clearTimeout(timer);}
}

export function createSupabaseTransport(owner:string,active:()=>boolean): SyncTransport {
  async function authorized(){
    if(!active()||!supabase)throw new SyncError('28000','Sign in to sync.');
    const {data,error}=await supabase.auth.getSession();
    if(error||data.session?.user.id!==owner||!data.session.expires_at||data.session.expires_at<=Date.now()/1000)
      throw new SyncError('28000','Sign in to sync. Your local work is kept.');
    if(!active())throw new SyncError('28000','Account changed.');
  }
  return {
    async access(){
      const network=await getNetworkStateAsync();
      if(network.isConnected===false||network.isInternetReachable===false)return 'offline';
      try { await authorized();return 'online'; } catch {return 'auth';}
    },
    async push(op){
      await authorized();
      const saved=JSON.parse(op.payload_json);
      let change=saved;
      if(op.domain==='profile'){
        const p=saved as ProfileChange;
        change={expected_revision:p.revision,profile_name:p.draft.name,profile_university:p.draft.university,profile_timezone:p.draft.timezone,profile_appearance:p.draft.appearance};
        // Only send details the queued change knows about, so older queued edits never clear stored values.
        const d=p.draft as Partial<Profile>;
        if('degree' in d||'semester' in d||'bio' in d)change.profile_details={degree:d.degree??null,semester:d.semester??null,bio:d.bio??null};
      }else if(op.domain==='study')change=(saved as StudyChange).study;
      const {data,error,status}=await withDeadline(signal=>supabase!.rpc('mobile_offline_sync',{
        protocol_version:1,domain:op.domain,operation_id:op.operation_id,change,expected_owner:owner,
      }).abortSignal(signal));
      if(error)throw new SyncError(error.code||String(status),error.message);
      return data;
    },
    async pull(domain:SyncDomain){
      const network=await getNetworkStateAsync();
      if(network.isConnected===false||network.isInternetReachable===false)throw new SyncError('OFFLINE','Offline: showing downloaded data. Connect to refresh.');
      await authorized();
      if(domain==='profile'){
        const result=await withDeadline(signal=>supabase!.from('student_profiles').select('*').eq('id',owner).abortSignal(signal).single());
        if(result.error)throw new SyncError(result.error.code,result.error.message);
        return profileDocument(result.data,owner);
      }
      const {data,error,status}=await withDeadline(signal=>supabase!.from('mobile_'+domain).select('document').eq('owner',owner).abortSignal(signal).maybeSingle());
      if(error)throw new SyncError(error.code||String(status),error.message);
      return data?.document ?? (domain==='academics'?emptyAcademics(owner):domain==='planner'?emptyPlanner(owner):domain==='study'?emptyStudy(owner):emptyGrading(owner));
    },
  };
}
