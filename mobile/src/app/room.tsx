import { RoomControls } from '@/features/controls/components';
import { useRef, useState } from 'react';
import { NextRoomReminder, RoomTabs } from '@/features/rooms/collaboration-components';
import { ActivityIndicator, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { copyInviteText } from '@/features/rooms/clipboard';
import * as Linking from 'expo-linking';
import { randomUUID } from 'expo-crypto';
import { Avatar, Brand, Button, Card, Dialog, Notice, PageHeader, Screen, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
import { useRooms } from '@/features/rooms/provider';
import { RoomProgress, RoomsNotice } from '@/features/rooms/components';
import { boardSummary, deadlineCountdown, dueWarning, statuses, statusTasks, type Room, type RoomTask, type TaskStatus } from '@/features/rooms/model';
import { usePlannerClock } from '@/features/planner/clock';
import { dueLabel, exactDue } from '@/features/planner/time';
export default function RoomBoard() {
  const {id} = useLocalSearchParams<{id:string}>(), rooms=useRooms();
  const room=rooms.rooms.find(r=>r.id===id);
  if (!room) return <Screen tab="Rooms"><PageHeader title="Project room" back={()=>router.replace('/rooms')}/><RoomsNotice/>{rooms.loading?<ActivityIndicator/>:<Notice>This room is unavailable. You must be a current member to open it.</Notice>}</Screen>;
  return <Board key={id} id={id} room={room}/>;
}
function Board({id,room}:{id:string;room:Room}){
  const rooms=useRooms(),{colors}=useStudyTheme(),now=usePlannerClock();
  const [status,setStatus]=useState<TaskStatus>('To do'), [menu,setMenu]=useState(false), [error,setError]=useState(''), [copy,setCopy]=useState(''), [fallback,setFallback]=useState(''), [busy,setBusy]=useState(false), [confirm,setConfirm]=useState<RoomTask|null>(null);
  const working=useRef(false), attempt=useRef<{key:string;operation:string}|null>(null);
  async function complete(task:RoomTask, acknowledged=false) {
    if(working.current || !room) return;
    if(dueWarning(task.due,room.due,now)&&!acknowledged){setConfirm(task);return;}
    const args={room:id,id:task.id,revision:task.revision,title:task.title,due:new Date(task.due).toISOString(),timezone:task.timezone,owner:task.owner,status:'Done',acknowledgeDue:acknowledged};
    const key=JSON.stringify(args);
    if(attempt.current?.key!==key)attempt.current={key,operation:randomUUID()};
    working.current=true;setBusy(true);setError('');
    try{await rooms.request('task',{...args,operation:attempt.current.operation});setConfirm(null);await rooms.refresh();}
    catch(e){setError((e as Error).message);}finally{working.current=false;setBusy(false);}
  }
  async function copyInvite(){
    if(working.current)return;
    working.current=true;setBusy(true);setCopy('');setFallback('');setError('');
    try{
      const {token}=await rooms.request<{token:string}>('invite',{room:id});
      const url=Linking.createURL('join-room',{queryParams:{token}});
      try{await copyInviteText(url);setCopy('Invite link copied.');}
      catch{setFallback(url);setCopy('Could not copy. Select and copy the invitation below.');}
    }catch(e){setError((e as Error).message);}finally{working.current=false;setBusy(false);}
  }
  const progress=boardSummary(room.tasks), tasks=statusTasks(room.tasks,status);
  return <Screen tab="Rooms"><Brand/><View style={{gap:18}}>
    <View style={{flexDirection:'row',justifyContent:'space-between'}}><Touch label="Project rooms" onPress={()=>router.replace('/rooms')}><Txt>‹ Project rooms</Txt></Touch><Touch label="Room actions" onPress={()=>setMenu(true)}><Icon name="more"/></Touch></View>
    <View style={{gap:6}}><Txt variant="title">{room.name}</Txt><Txt variant="muted">{room.subject}</Txt></View>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:8,alignItems:'center'}}>{room.members.map(member=><View key={member.id} accessibilityLabel={member.name}><Avatar name={member.name} size={36}/>{room.ownerUserId===member.id&&<Txt variant="small">Owner</Txt>}</View>)}<Txt>{room.members.length} member{room.members.length===1?'':'s'}</Txt></View>
    <View style={{flexDirection:'row',gap:8,alignItems:'center'}}><Icon name="people"/><Txt>Everyone can edit</Txt></View>
    <Button title="Copy invite link" secondary busy={busy} onPress={()=>void copyInvite()}/>
    {!!copy&&<Notice>{copy}</Notice>}{!!fallback&&<Txt selectable>{fallback}</Txt>}
    <Card style={{padding:18,gap:10,backgroundColor:colors.accent}}><View style={{flexDirection:'row',gap:12,alignItems:'center'}}><Icon name="calendar" color={colors.onAccent}/><View style={{flex:1,gap:4}}><Txt style={{color:colors.onAccent}}>Final submission · {exactDue(room.due,room.timezone)}</Txt><Txt style={{color:colors.onAccent}}>{deadlineCountdown(room.due,now,room.timezone)}</Txt></View></View></Card>
    <Card style={{padding:18}}><RoomProgress room={room}/></Card>
    <NextRoomReminder room={room}/><RoomTabs room={id} active="Board"/>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{statuses.map(value=><Touch key={value} label={`${value} (${progress.counts[value]})`} selected={status===value} onPress={()=>setStatus(value)} style={{padding:10,backgroundColor:status===value?colors.mint:colors.surface}}><Txt>{value} ({progress.counts[value]})</Txt></Touch>)}</View>
    {!!error&&<Notice error>{error}</Notice>}
    {!tasks.length&&<Notice>{progress.total===0?'No tasks yet. Add the first piece of shared work.':`No ${status.toLowerCase()} tasks. Choose another status to see more work.`}</Notice>}
    {tasks.map(task=><Card key={task.id} style={{padding:12}}><View style={{flexDirection:'row',alignItems:'center',gap:8}}>
      {task.status!=='Done'?<Touch label={`Complete ${task.title}`} disabled={busy} onPress={()=>void complete(task)}><View style={{width:22,height:22,borderRadius:6,borderWidth:1,borderColor:colors.ink,alignSelf:'center'}}/></Touch>:<Txt accessibilityLabel="Done">✓</Txt>}
      <Touch label={`Open task ${task.title}`} onPress={()=>router.push({pathname:'/room-task-editor',params:{room:id,id:task.id}})} style={{flex:1,gap:4}}><Txt variant="label">{task.title}</Txt><View style={{flexDirection:'row',gap:6,alignItems:'center'}}>{!!task.owner&&<Avatar name={room.members.find(m=>m.id===task.owner)?.name??''} size={26}/>}<Txt variant="small">{room.members.find(m=>m.id===task.owner)?.name||(task.owner?'Former member':'Unassigned')} · {dueLabel(task.due,now,task.timezone)}</Txt></View></Touch>
      <Touch label={`Edit or change status: ${task.title}`} onPress={()=>router.push({pathname:'/room-task-editor',params:{room:id,id:task.id}})}><Icon name="more"/></Touch>
    </View></Card>)}
    <Txt variant="section">Room settings</Txt><RoomControls room={room}/>
    <Button title="+ Add task" onPress={()=>router.push({pathname:'/room-task-editor',params:{room:id}})}/>
  </View><Dialog visible={menu} title="Room actions" onClose={()=>setMenu(false)} actions={<><Button title="View activity" onPress={()=>{setMenu(false);router.push({pathname:'/room-activity',params:{id}});}}/><Button title="Close" secondary onPress={()=>setMenu(false)}/></>}>Every member can edit shared tasks.</Dialog>
    <Dialog visible={!!confirm} title="Confirm due time" onClose={()=>setConfirm(null)} actions={<><Button title="Complete task anyway" busy={busy} onPress={()=>{if(confirm)void complete(confirm,true);}}/><Button title="Cancel" secondary disabled={busy} onPress={()=>setConfirm(null)}/></>}>{confirm?dueWarning(confirm.due,room.due,now):''}</Dialog>
  </Screen>;
}
