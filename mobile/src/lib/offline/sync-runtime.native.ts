import { randomUUID } from 'expo-crypto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { openOfflineDatabase, writeOffline } from './database.native';
import { createSqlSyncStore } from './sync-store';
import { createSyncWorker, type SyncDomain, type SyncState, type SyncOperation } from './sync-model';
import { canonical, parseSyncDocument } from './sync-domain';
import { createSupabaseTransport } from './sync-transport';
import { emitOfflineChange, offlineLease } from './sync-session';
import { importStudy, readStudy } from './study-storage';
import { studyDocument, type StudyChange } from './personal-domain';
import type { Operation } from '../../features/study/model';
import { archiveImpact,archiveVersions,type ArchiveWorkspace,type ArchiveReview } from './archive-review';
import { createPullGate } from './pull-gate';
import { perf } from '../perf';

// Concurrent refreshes of a domain share one pull; a pull that succeeded within this window is not repeated.
const pulls=createPullGate({freshFor:15000,now:()=>Date.now()});

export async function previewOfflineArchive(owner:string,target:string,archived:boolean){
  const {active}=await services(owner);
  return writeOffline(async tx=>{
    const w={} as ArchiveWorkspace;
    for(const domain of ['academics','planner','grading','study'] as const){
      const row=await tx.getFirstAsync<{projected_json:string}>("SELECT projected_json FROM domain_documents WHERE owner=? AND domain=? AND download_state='complete'",owner,domain);
      if(!row)throw new Error('Connect once to download all personal sections before reviewing this action.');
      Object.assign(w,{[domain]:parseSyncDocument(owner,domain,JSON.parse(row.projected_json))});
    }
    if(!active())throw new Error('Account changed.');
    return {review:archiveVersions(w),impact:archiveImpact(w,target,archived,Date.now())};
  });
}
export async function saveOfflineArchive(owner:string,target:string,archived:boolean,operation:string,review:ArchiveReview){
  const change={operation,id:target,kind:'archive',revision:review.academics,archived,review};
  await saveOfflineChange(owner,'academics',change);
}

export async function loadOfflineStudy(owner:string,legacy:string|null){
  const {active}=await services(owner);
  await importStudy(writeOffline,owner,legacy,active);
  const value=await readStudy(await openOfflineDatabase(),owner);
  if(!active())throw new Error('Study account changed.');
  return value;
}
export async function saveOfflineStudy(owner:string,op:Operation){
  const {store}=await services(owner);
  const value=await readStudy(await openOfflineDatabase(),owner);
  if(!value)throw new Error('Connect once to download Focus before saving offline.');
  const change:StudyChange={operation:op.id,id:op.sessionId,kind:op.kind,revision:studyDocument(value.data,owner).revision,study:op};
  await store.enqueue('study',change);
  emitOfflineChange(owner,'study');void requestSync(owner);
}

let worker: ReturnType<typeof createSyncWorker> | undefined;
let runningOwner='';
let activeWorker: (()=>boolean) | undefined;
let syncState: SyncState={status:'idle',pending:0};
const listeners=new Set<(state:SyncState)=>void>();
function publish(state:SyncState){syncState=state;for(const listener of listeners)listener(state);}
async function services(owner:string){
  const active=offlineLease(owner);
  const db=await openOfflineDatabase();
  if(!active())throw new Error('Your account changed. Reopen this action.');
  // Import before any worker can download Focus and replace the legacy journal.
  await importStudy(writeOffline,owner,await AsyncStorage.getItem(`studypilot.study.v1.${owner}`),active);
  return {active,store:createSqlSyncStore({owner,read:db,transaction:writeOffline,active,uuid:randomUUID}),transport:createSupabaseTransport(owner,active)};
}
export function getSyncState(){return syncState;}
export function subscribeSync(listener:(state:SyncState)=>void){listeners.add(listener);return ()=>{listeners.delete(listener);};}
export function stopSync(){worker?.stop();worker=undefined;runningOwner='';activeWorker=undefined;publish({status:'idle',pending:0});}
let starting: Promise<void> | undefined;
let rerun=false,reconnected=false;
// retryNow: try waiting changes at once (the phone is back online, or the student tapped Sync now).
export function requestSync(owner:string,retryNow=false): Promise<void>{
  if(retryNow)reconnected=true;
  if(process.env.EXPO_PUBLIC_OFFLINE_SYNC_ENABLED==='false')return services(owner).then(async({store})=>{
    publish({status:'idle',pending:await store.pending(),message:'Cloud sync is paused in this app build. Changes remain saved on this device.'});
  });
  if(starting){
    rerun=true;
    const lease=offlineLease(owner);
    return starting.then(()=>{if(lease()&&(runningOwner!==owner||!activeWorker?.()))return requestSync(owner);});
  }
  const lease=offlineLease(owner);
  starting=(async()=>{
    do {
    rerun=false;
    if(!worker||runningOwner!==owner||!activeWorker?.()){
      stopSync();const {store,transport,active}=await services(owner);
      activeWorker=active;runningOwner=owner;
      worker=createSyncWorker({owner,store,transport,validate:(domain,value)=>parseSyncDocument(owner,domain,value),publish:state=>{
        if(active()){publish(state);if(['synced','review','waiting'].includes(state.status))emitOfflineChange(owner,null);}
      }});
    }
    const now=reconnected;reconnected=false;
    await worker.run(now);
    } while(rerun&&lease());
  })().catch(error=>{if(lease())publish({status:'error',pending:syncState.pending,message:error instanceof Error?error.message:'Sync could not start.'});}).finally(()=>{starting=undefined;});
  return starting;
}
export async function saveOfflineChange(owner:string,domain:SyncDomain,change:{operation:string;id:string;kind:string;revision:number}){
  const {store}=await services(owner);
  const data=await store.enqueue(domain,change);
  emitOfflineChange(owner,domain);
  void requestSync(owner);
  return data;
}
export async function refreshOfflineDomain(owner:string,domain:SyncDomain){
  const {store,transport,active}=await services(owner);
  await pulls.run(`${owner}:${domain}`,async()=>{
    const document=await perf.time(`rpc:pull:${domain}`,()=>transport.pull(domain));
    if(!active())throw new Error('Account changed.');
    await store.merge(domain,document);
  });
  if(!active())throw new Error('Account changed.');
  // Always read the current projection, so local edits made after the pull are never hidden.
  const db=await openOfflineDatabase();
  const row=await db.getFirstAsync<{projected_json:string}>('SELECT projected_json FROM domain_documents WHERE owner=? AND domain=?',owner,domain);
  if(!row)throw new Error('This section has not been downloaded.');
  return parseSyncDocument(owner,domain,JSON.parse(row.projected_json));
}
export async function pendingOperations(owner:string):Promise<SyncOperation[]>{return (await services(owner)).store.list();}
export async function lastUploadedAt(owner:string):Promise<number|null>{
  const {active}=await services(owner);
  const row=await (await openOfflineDatabase()).getFirstAsync<{at:number|null}>('SELECT MAX(accepted_at) AS at FROM sync_receipts WHERE owner=?',owner);
  if(!active())throw new Error('Account changed.');return row?.at??null;
}
export async function reviewSyncChange(owner:string,operationId:string){
  const {store,transport}=await services(owner);
  const op=(await store.list()).find(o=>o.operation_id===operationId);
  if(!op)throw new Error('This change was already handled.');
  return parseSyncDocument(owner,op.domain,await transport.pull(op.domain));
}
export async function resolveSyncReview(owner:string,operationId:string,choice:'local'|'remote',expectedRemote:unknown){
  // Do not race a push already in flight. A review only applies to a rejected
  // operation, but its dependants might otherwise be selected concurrently.
  if(starting)await starting;
  const {store,transport}=await services(owner);
  const op=(await store.list()).find(o=>o.operation_id===operationId);
  if(!op)throw new Error('This change was already handled.');
  const fresh=await transport.pull(op.domain);
  if(canonical(fresh)!==canonical(expectedRemote))throw new Error('Cloud data changed again. Refresh the review before choosing.');
  await store.resolve(operationId,choice,fresh);
  emitOfflineChange(owner,op.domain);void requestSync(owner);
}
