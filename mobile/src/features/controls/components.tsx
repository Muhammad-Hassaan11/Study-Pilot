import { useEffect, useRef, useState } from 'react';
import { View,Platform } from 'react-native';
import { router } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { isOnline } from '@/lib/network';
import { serverError } from '@/lib/network-error';
import { Button, Dialog, Field, Notice, Txt } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useCourses } from '../courses/provider';
import { usePlanner } from '../planner/provider';
import { useGrading } from '../grading/provider';
import { useStudy } from '../study/provider';
import { useRooms } from '../rooms/provider';
import { useFoundation } from '../foundation/provider';
import type { Course } from '../courses/model';
import type { Room } from '../rooms/model';
import { occurrenceOn } from '../planner/model';
import { Choices } from '../planner/components';
import { pendingOperations,previewOfflineArchive,saveOfflineArchive } from '@/lib/offline/sync-runtime';
import type { ArchiveReview } from '@/lib/offline/archive-review';

type Preview={token:string;kind:string;target:string;impact:Record<string,unknown>;args:Record<string,unknown>;review?:ArchiveReview};
function useControl(){
  const courses=useCourses(),planner=usePlanner(),grading=useGrading(),study=useStudy(),rooms=useRooms(),{account}=useFoundation();
  const [preview,setPreview]=useState<Preview|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[word,setWord]=useState('');
  const working=useRef(false),alive=useRef(true),operation=useRef('');
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[account?.id]);
  async function request(name:string,args:Record<string,unknown>){
    if(Platform.OS!=='web'&&account?.kind==='google'){
      if(name==='mobile_controls_preview'&&['course-archive','course-restore'].includes(String(args.kind))){
        const local=await previewOfflineArchive(account.id,String(args.target),args.kind==='course-archive');
        if(!alive.current)throw new Error('Account changed.');
        return {token:randomUUID(),kind:args.kind,target:args.target,args:args.args,...local};
      }
      if(name==='mobile_controls_commit'&&preview?.review){
        await saveOfflineArchive(account.id,preview.target,preview.kind==='course-archive',String(args.operation),preview.review);
        return {ok:true};
      }
    }
    if(!(await isOnline()))throw new Error('Needs internet. Nothing was changed.');
    if(!supabase||!alive.current||account?.kind!=='google')throw new Error('Sign in with Google to continue.');
    const kind=name==='mobile_controls_commit'?preview?.kind:args.kind;
    if(typeof kind==='string' && !kind.startsWith('room-') && (await pendingOperations(account.id)).length)
      throw new Error('Sync or review your pending study changes before applying this account control.');
    const {data:auth}=await supabase.auth.getSession();if(auth.session?.user.id!==account.id)throw new Error('Account changed. Reopen this action.');
    const result=await supabase.rpc(name,args);if(!alive.current)throw new Error('Account changed.');if(result.error)throw serverError(result.error,result.status);return result.data;
  }
  async function open(kind:string,target:string,args:Record<string,unknown>={}){if(working.current)return;working.current=true;setBusy(true);setError('');try{const value=await request('mobile_controls_preview',{kind,target,args});setPreview(value);setWord('');operation.current=randomUUID();}catch(e){if(alive.current)setError((e as Error).message);}finally{working.current=false;if(alive.current)setBusy(false);}}
  async function commit(){if(!preview||working.current)return;working.current=true;setBusy(true);setError('');try{await request('mobile_controls_commit',{token:preview.token,operation:operation.current,confirmation:word});if(!alive.current)return;setPreview(null);await Promise.all([courses.refresh(),planner.refresh(),grading.refresh(),study.refresh(),rooms.refresh()]);if(preview.kind==='course-delete')router.replace('/courses');if(preview.kind==='timetable')router.replace('/timetable');if(['room-delete','room-leave'].includes(preview.kind))router.replace('/rooms');}catch(e){if(alive.current)setError((e as Error).message);}finally{working.current=false;if(alive.current)setBusy(false);}}
  const deleting=preview?.kind.endsWith('-delete');
  const restoreConflicts=preview?.kind==='course-restore'&&Array.isArray(preview.impact.conflicts)?preview.impact.conflicts as {date:string}[]:[];
  const title=deleting?`Delete ${String(preview?.impact.name)}?`:preview?.kind==='course-archive'?'Archive course?':preview?.kind==='course-restore'?'Restore course?':preview?.kind==='timetable'?'Remove from timetable?':preview?.kind==='room-transfer'?'Offer ownership transfer?':preview?.kind==='room-accept'?'Accept room ownership?':'Leave room?';
  const dialog=<Dialog visible={!!preview} title={title} onClose={()=>{if(!busy)setPreview(null);}} actions={<View style={{gap:10}}>{preview&&Object.entries(preview.impact).filter(([key,value])=>['string','number'].includes(typeof value)&&!['effective','name'].includes(key)).map(([key,value])=><Txt key={key} variant="small">{key}: {String(value)}</Txt>)}{preview?.impact.effective!=null&&<Txt variant="small">Effective: {new Date(Number(preview.impact.effective)).toLocaleString(undefined,{timeZone:String(preview.impact.timezone||'UTC')})} · {String(preview.impact.timezone)}</Txt>}{!!preview?.impact.mark&&<Notice>Recorded attendance: {String((preview.impact.mark as {status:string}).status)}. {preview.args.preserve?'Preserve in history.':'Explicitly void this mark; the attendance total will be recalculated.'}</Notice>}{!!preview?.impact.activeFocus&&<Notice>The active Focus timer continues as General study. Earned study credit stays.</Notice>}{restoreConflicts.length>0&&<Notice error>{restoreConflicts.length} overlapping class dates in the next eight weeks. Resolve these in Timetable, then refresh this preview. First conflict: {restoreConflicts[0].date}.</Notice>}{deleting&&<Field label="Type DELETE to confirm" value={word} onChangeText={setWord} autoCapitalize="characters"/>}{!!error&&<Notice error>{error}</Notice>}<Button needsInternet={!preview?.review} title={deleting?'Permanently delete':'Confirm'} danger={deleting} busy={busy} disabled={(deleting&&word!=='DELETE')||restoreConflicts.length>0} onPress={()=>void commit()}/>{preview&&<Button title="Refresh impact preview" secondary disabled={busy} onPress={()=>void open(preview.kind,preview.target,preview.args)}/>}<Button title="Cancel" secondary disabled={busy} onPress={()=>setPreview(null)}/></View>}>
    {preview?.kind==='room-delete'?'This removes the room for everyone. Access is revoked immediately. Live file cleanup is scheduled within 24 hours. Backups follow the service retention schedule; downloaded copies cannot be recalled.':preview?.kind==='course-delete'?`Delete ${String(preview.impact.name)} and its linked academic records? This cannot be undone. This may change GPA. Earned study credit, shared rooms and institutional grading rules remain.`:preview?.kind==='course-archive'?'Reversible. Course history and earned grades remain. Active schedules, deadlines, selectors and reminders are suspended.':preview?.kind==='course-restore'?'Retained schedules and deadlines return. Overdue work reappears; removed classes stay removed. Review overlaps in the timetable before confirming.':preview?.kind==='room-transfer'?'The selected Google member must accept within seven days. You remain owner until acceptance.':preview?.kind==='timetable'?'Only the displayed scope is removed. The course, independent deadlines, marks and study history remain. Recorded attendance is preserved unless you explicitly chose to void it.':'Review the affected room before continuing.'}
  </Dialog>;
  return {open,busy,error,dialog};
}
export function CourseControls({course}:{course:Course}){const control=useControl();return <View style={{gap:10}}><Button title={course.archived?'Restore course':'Archive course'} secondary busy={control.busy} onPress={()=>void control.open(course.archived?'course-restore':'course-archive',course.id)}/><Button needsInternet title="Remove this subject from timetable" secondary disabled={control.busy} onPress={()=>void control.open('timetable',course.id,{scope:'subject'})}/><Button needsInternet title="Delete course" danger disabled={control.busy} onPress={()=>void control.open('course-delete',course.id)}/>{!!control.error&&<Notice error>{control.error}</Notice>}{control.dialog}</View>;}
export function TimetableRemoval({id,date}:{id:string;date:string}){const planner=usePlanner(),control=useControl(),[scope,setScope]=useState('single'),[preserve,setPreserve]=useState('preserve'),[open,setOpen]=useState(false),[now]=useState(Date.now);const series=planner.data.series.find(s=>s.id===id),occurrence=series?occurrenceOn(series,date):null,mark=planner.data.attendance?.[`${id}:${date}`];return <View style={{gap:10}}><Button title="Remove from timetable" secondary onPress={()=>setOpen(!open)}/>{open&&<><Choices label="Removal scope" value={scope} onChange={setScope} disabled={control.busy} options={[{id:'single',name:'This class only'},...(occurrence&&occurrence.startAt>now?[{id:'series',name:'This and future classes in this series'}]:[])]}/>{mark&&<Choices label={`Recorded attendance: ${mark.status}`} value={preserve} onChange={setPreserve} disabled={control.busy} options={[{id:'preserve',name:'Preserve in history'},{id:'void',name:'Void: this class did not occur'}]}/>}<Button needsInternet title="Preview timetable removal" busy={control.busy} onPress={()=>void control.open('timetable',id,{date,scope,preserve:preserve==='preserve'})}/></>}{!!control.error&&<Notice error>{control.error}</Notice>}{control.dialog}</View>;}
export function RoomControls({room}:{room:Room}){const {account}=useFoundation(),control=useControl(),[recipient,setRecipient]=useState('');const owner=room.ownerUserId===account?.id;return <View style={{gap:10}}>{!room.ownerUserId&&<Notice>Ownership needs an audited administrative review. Deletion and ownership transfer are disabled.</Notice>}{owner?<><Choices label="Transfer ownership to" value={recipient} onChange={setRecipient} disabled={control.busy} options={[{id:'',name:'Choose a member'},...room.members.filter(m=>m.id!==account?.id).map(m=>({id:m.id,name:m.name}))]}/><Button needsInternet title="Offer ownership transfer" secondary disabled={!recipient||control.busy} onPress={()=>void control.open('room-transfer',room.id,{recipient})}/><Button needsInternet title="Delete room" danger disabled={control.busy} onPress={()=>void control.open('room-delete',room.id)}/></>:<Button needsInternet title="Leave room" secondary busy={control.busy} onPress={()=>void control.open('room-leave',room.id)}/>}{room.transfer?.recipient===account?.id&&<Button needsInternet title="Accept room ownership" disabled={control.busy} onPress={()=>void control.open('room-accept',room.id)}/>}{!!control.error&&<Notice error>{control.error}</Notice>}{control.dialog}</View>;}
