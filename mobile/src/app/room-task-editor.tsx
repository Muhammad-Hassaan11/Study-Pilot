import { useRef, useState } from 'react';
import { ActivityIndicator, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Card, Dialog, Field, Notice, PageHeader, Screen, Txt } from '@/components/ui';
import { useRooms } from '@/features/rooms/provider';
import { RoomsNotice, TimeFields } from '@/features/rooms/components';
import { dueWarning, statuses, validateTask, type Room, type RoomTask, type TaskDraft, type TaskStatus } from '@/features/rooms/model';
import { exactDue, localParts, resolveLocal } from '@/features/planner/time';
import { Choices } from '@/features/planner/components';
import { useDraftGuard } from '@/features/courses/components';
export default function TaskEditorRoute(){
  const params=useLocalSearchParams<{room:string;id?:string}>(), rooms=useRooms();
  const room=rooms.rooms.find(r=>r.id===params.room);
  // Keep editor mounted on transient refresh failures so safe drafts survive. Hide its private content.
  const [retained,setRetained]=useState<Room|null>(room??null);
  const next=room??(rooms.ready||rooms.error.startsWith('Access ended')?null:retained);
  if(next!==retained)setRetained(next);
  if(!next)return <Screen><PageHeader title="Task" back={()=>router.back()}/><RoomsNotice/>{rooms.loading?<ActivityIndicator/>:<Notice>This room is unavailable.</Notice>}</Screen>;
  return <TaskEditor key={`${params.room}:${params.id??'new'}`} room={next} id={params.id} accessible={!!room}/>;
}
function TaskEditor({room,id:existingId,accessible}:{room:Room;id?:string;accessible:boolean}){
  const rooms=useRooms(), existing=room.tasks.find(t=>t.id===existingId);
  const [id]=useState(()=>existingId??randomUUID());
  const [draft,setDraft]=useState<TaskDraft>(()=>existing?{title:existing.title,owner:existing.owner??'',status:existing.status,...localParts(existing.due,existing.timezone),timezone:existing.timezone,fold:resolveFold(existing)}:{title:'',owner:'',status:'To do',date:'',time:'',timezone:room.timezone,fold:''});
  const [baseline,setBaseline]=useState(JSON.stringify(draft)),[revision,setRevision]=useState(existing?.revision??0),[saved,setSaved]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState(''),[errors,setErrors]=useState<Record<string,string>>({}),[warning,setWarning]=useState('');
  const busy=useRef(false),attempt=useRef<{key:string;operation:string;draft:string}|null>(null),fields=useRef<Record<string,TextInput|null>>({});
  const guard=useDraftGuard(JSON.stringify(draft)!==baseline,saving);
  const current=room.tasks.find(t=>t.id===id), conflict=!!current&&current.revision!==revision;
  const missing=!!existingId&&!current;
  function change(value:Partial<TaskDraft>){setDraft(old=>({...old,...value}));setSaved(false);}
  async function save(acknowledgeDue=false){
    if(busy.current||!accessible||missing||conflict)return;
    const invalid=validateTask(draft,room);setErrors(invalid);
    if(Object.keys(invalid).length){const name=['title','date','time','timezone'].find(key=>invalid[key])??'title';fields.current[name]?.focus();return;}
    const due=resolveLocal(draft.date,draft.time,draft.timezone,draft.fold), notice=dueWarning(due,room.due,Date.now());
    if(notice&&!acknowledgeDue){setWarning(notice);return;}
    const args={room:room.id,id,revision,title:draft.title.trim(),owner:draft.owner||null,status:draft.status,due:new Date(due).toISOString(),timezone:draft.timezone,acknowledgeDue};
    const key=JSON.stringify(args);if(attempt.current?.key!==key)attempt.current={key,operation:randomUUID(),draft:JSON.stringify(draft)};
    await retrySave();
  }
  async function retrySave(){
    if(busy.current||!accessible||missing||!attempt.current)return;
    const pending=attempt.current,args=JSON.parse(pending.key);
    busy.current=true;setSaving(true);setError('');
    try{
      const result=await rooms.request<Room>('task',{...args,operation:pending.operation});
      const accepted=result.tasks.find(t=>t.id===id);
      if(!accepted||accepted.revision!==args.revision+1){setError('Your earlier save succeeded, but newer changes exist. Review current saved values.');await rooms.refresh();return;}
      setRevision(accepted.revision);setBaseline(pending.draft);setSaved(JSON.stringify(draft)===pending.draft);setWarning('');await rooms.refresh();
    }catch(e){setError((e as Error).message);await rooms.refresh();}finally{busy.current=false;setSaving(false);}
  }
  if(!accessible)return <Screen><PageHeader title="Task unavailable" back={()=>router.back()}/><RoomsNotice/><Notice>Private content is hidden until current membership is verified. Your unsaved draft is kept.</Notice>{guard}</Screen>;
  if(missing)return <Screen><PageHeader title="Task unavailable" back={()=>router.back()}/><Notice>This task is unavailable and cannot be recreated by saving an old draft.</Notice>{guard}</Screen>;
  return <Screen><PageHeader title={existingId?'Edit task':'Add task'} back={()=>router.back()} onCancel={()=>router.back()}/><View style={{gap:18}}>
    <Field ref={input=>{fields.current.title=input;}} label="Task title" value={draft.title} error={errors.title} editable={!saving} onChangeText={title=>change({title})}/>
    <Choices label="Owner" value={draft.owner} disabled={saving} options={[{id:'',name:'Unassigned'},...room.members.map(m=>({id:m.id,name:m.name}))]} onChange={owner=>change({owner})}/>{!!errors.owner&&<Notice error>{errors.owner}</Notice>}
    <Choices label="Status" value={draft.status} disabled={saving} options={statuses.map(s=>({id:s,name:s}))} onChange={status=>change({status:status as TaskStatus})}/>
    <TimeFields value={draft} disabled={saving} errors={errors} register={(name,input)=>{fields.current[name]=input;}} onChange={change}/>
    {current?.status==='Done'&&<Notice>Completed by {room.members.find(m=>m.id===current.completedBy)?.name||'Former member'}. Credited owner: {room.members.find(m=>m.id===current.creditedOwner)?.name||(current.creditedOwner?'Former member':'Unassigned')}. Changing the owner does not rewrite completion credit.</Notice>}
    {!!error&&<><Notice error>{error}</Notice><Button needsInternet title="Retry last save" secondary busy={saving} onPress={()=>void retrySave()}/><Button title="Reload saved data (keep draft)" secondary onPress={()=>void rooms.refresh()}/></>}
    {conflict&&current&&<Card style={{padding:16,gap:12}}><Txt variant="label">Current saved values</Txt><Txt>{current.title} · {current.status}</Txt><Txt>{exactDue(current.due,current.timezone)}</Txt><Txt>Owner: {room.members.find(m=>m.id===current.owner)?.name||'Unassigned'}</Txt><Notice>Your draft is unchanged. Review these values before saving over them.</Notice><Button title="Use my draft with this revision" secondary onPress={()=>{setRevision(current.revision);attempt.current=null;setError('');}}/></Card>}
    {saved&&<Notice>Task saved.</Notice>}
    <Button needsInternet="Needs internet. Your text is kept." title={saving?'Saving…':'Save task'} busy={saving} disabled={conflict||(saved&&baseline===JSON.stringify(draft))} onPress={()=>void save()}/>
    {saved&&<Button title="Done" secondary onPress={()=>router.back()}/>}
  </View>{guard}<Dialog visible={!!warning} title="Confirm due time" onClose={()=>setWarning('')} actions={<><Button title="Save with this due time" busy={saving} onPress={()=>void save(true)}/><Button title="Keep editing" secondary disabled={saving} onPress={()=>setWarning('')}/></>}>{warning}</Dialog></Screen>;
}
function resolveFold(task:RoomTask):TaskDraft['fold']{
  const parts=localParts(task.due,task.timezone);
  return resolveLocal(parts.date,parts.time,task.timezone,'earlier')===task.due?'earlier':'later';
}
