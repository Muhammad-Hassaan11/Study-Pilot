import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Button, Card, Dialog, Notice, PageHeader, Screen, Txt } from '@/components/ui';
import { useFoundation } from '@/features/foundation/provider';
import { getSyncState, pendingOperations, requestSync, resolveSyncReview, reviewSyncChange, subscribeSync, lastUploadedAt } from '@/lib/offline/sync-runtime';
import type { SyncOperation } from '@/lib/offline/sync-model';
import type { SyncDocument } from '@/lib/offline/sync-domain';

const fieldNames:Record<string,string>={name:'Name',title:'Title',code:'Code',date:'Date',time:'Time',start:'Start',end:'End',room:'Room',location:'Location',notes:'Notes',done:'Completed',archived:'Archived',status:'Status',value:'Value',credits:'Credits',color:'Color',from:'Effective from',days:'Days',timezone:'Timezone',cancelled:'Cancelled',type:'Type',dueKind:'Schedule',university:'University',appearance:'Appearance',goal:'Daily goal (minutes)',reminder:'Reminder',courseName:'Course',kind:'Action',active:'Active seconds',assessments:'Assessments',bands:'Grade bands',target:'Target',earned:'Earned',possible:'Possible',weight:'Weight',minimum:'Minimum',points:'Points',letter:'Letter',ruleId:'Rule',unsupported:'Unsupported',study:'Focus change',session:'Session'};
function Fields({value}:{value:unknown}){
  const data=value&&typeof value==='object'?value as Record<string,unknown>:{};
  return <>{Object.entries(data).filter(([key])=>key in fieldNames).map(([key,v])=><View key={key}><Txt variant="small">{fieldNames[key]}: {v&&typeof v==='object'?'':typeof v==='boolean'?(v?'Yes':'No'):String(v??'Not set')}</Txt>{v&&typeof v==='object'?(Array.isArray(v)?v.map((item,index)=>typeof item==='object'?<Fields key={index} value={item}/>:<Txt key={index} variant="small">{String(item)}</Txt>):<Fields value={v}/>):null}</View>)}</>;
}
function remoteTarget(doc:SyncDocument,op:SyncOperation):unknown {
  if('appearance' in doc)return doc;
  if('sessions' in doc)return op.operation_kind==='preferences'?{goal:doc.goal,reminder:doc.reminder}:doc.sessions.find(s=>s.id===op.entity_id);
  if('periods' in doc)return op.operation_kind==='period'?doc.periods.find(p=>p.id===op.entity_id):op.operation_kind==='defaultAttendance'?{value:doc.defaultAttendance}:doc.courses.find(c=>c.id===op.entity_id);
  if('deadlines' in doc)return ['deadline','complete'].includes(op.operation_kind)?doc.deadlines.find(d=>d.id===op.entity_id):doc.series.find(s=>s.id===op.entity_id)?.versions.at(-1);
  return op.operation_kind==='goal'?doc.goals[op.entity_id]:doc.courses[op.entity_id];
}
export default function SyncStatus(){
  const {account}=useFoundation(),owner=account?.id??'';
  const [state,setState]=useState(getSyncState),[items,setItems]=useState<SyncOperation[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [review,setReview]=useState<{op:SyncOperation;remote:SyncDocument}|null>(null);
  const [uploaded,setUploaded]=useState<number|null>(null);
  const load=useCallback(async()=>{if(owner){setItems(await pendingOperations(owner));setUploaded(await lastUploadedAt(owner));}},[owner]);
  useEffect(()=>{let alive=true;void Promise.all([pendingOperations(owner),lastUploadedAt(owner)]).then(([value,at])=>{if(alive){setItems(value);setUploaded(at);}}).catch(e=>{if(alive)setError(String(e));});
    const unsubscribe=subscribeSync(value=>{if(alive){setState(value);void load().catch(e=>setError(String(e)));}});
    return()=>{alive=false;unsubscribe();};},[owner,load]);
  async function act(work:()=>Promise<void>){setBusy(true);setError('');try{await work();await load();}catch(e){setError(e instanceof Error?e.message:'Please retry.');}finally{setBusy(false);}}
  const change=review?JSON.parse(review.op.payload_json):null;
  const remote=review?remoteTarget(review.remote,review.op):null;
  return <Screen><PageHeader title="Sync status" back={()=>router.back()}/><View style={{gap:14}}>
    <Notice>{items.length?`${items.length} changes are saved on this device and waiting to sync.`:'No pending changes on this device.'}</Notice>
    <Txt variant="small">{uploaded?`Last uploaded change: ${new Date(uploaded).toLocaleString()}`:'No changes uploaded from this installation yet.'}</Txt>
    <Txt variant="muted">{state.status==='protocol'?'Cloud sync needs a compatible server update. Your changes are saved here; the app will retry automatically.':state.status==='auth'?'Sign in again to sync your saved work.':state.status==='offline'?'Changes sync automatically when internet returns and the app is open.':state.status==='syncing'?'Syncing…':state.message??''}</Txt>
    <Button title="Sync now" busy={busy || state.status==='syncing'} onPress={()=>void act(()=>requestSync(owner))}/>
    {!!error&&<Notice error>{error}</Notice>}
    {items.map(op=>{const payload=JSON.parse(op.payload_json);return <Card key={op.operation_id} style={{padding:16,gap:8}}>
      <Txt variant="label">{payload.draft?.title||payload.draft?.name||`${op.domain}: ${op.operation_kind}`}</Txt>
      <Txt variant="muted">{op.state==='conflict'?'Changed on another device':op.state==='rejected'?'Needs review':'Waiting to sync'}</Txt>
      {!!op.last_error&&<Txt variant="small">{op.last_error}</Txt>}
      {['conflict','rejected'].includes(op.state)&&<Button title="Review change" secondary disabled={busy} onPress={()=>void act(async()=>setReview({op,remote:await reviewSyncChange(owner,op.operation_id)}))}/>}
    </Card>;})}
  </View><Dialog visible={!!review} title="Review saved change" onClose={()=>setReview(null)} actions={<View style={{gap:10}}>
    <Txt variant="label">Your saved change</Txt><Fields value={change?.draft??change}/>
    <Txt variant="label">Current cloud record</Txt>{remote?<Fields value={remote}/>:<Txt>No current record. It may have been removed or not yet created.</Txt>}
    {review?.op.operation_kind==='archive'?<Notice>Discard this outdated confirmation, then reopen the course and review a fresh archive or restore impact preview.</Notice>:<Button title="Apply my change" disabled={busy} onPress={()=>void act(async()=>{if(review){await resolveSyncReview(owner,review.op.operation_id,'local',review.remote);setReview(null);}})}/>}
    <Button title="Discard my change" danger disabled={busy} onPress={()=>void act(async()=>{if(review){await resolveSyncReview(owner,review.op.operation_id,'remote',review.remote);setReview(null);}})}/>
    <Button title="Cancel" secondary disabled={busy} onPress={()=>setReview(null)}/>
    {!!error&&<Notice error>{error}</Notice>}
  </View>}>Applying uses the cloud version shown here. Discarding may leave dependent changes needing review.</Dialog></Screen>;
}
