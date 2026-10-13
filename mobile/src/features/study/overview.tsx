import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Avatar, Button, Card, Notice, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
import { supabase } from '@/lib/supabase';
import { useRooms } from '../rooms/provider';
import { type Room, boardSummary } from '../rooms/model';
import { type Reminder } from '../rooms/collaboration';
import { useFoundation } from '../foundation/provider';
import { usePlannerClock } from '../planner/clock';
import { deadlineDate, deadlineLabel, type Deadline } from '../planner/model';
import { useCourses } from '../courses/provider';
import { dateLabel } from '../planner/time';

export function UpcomingDeadline({item,now,zone}:{item:Deadline;now:number;zone:string}){
  const courses=useCourses(),{colors}=useStudyTheme(),date=deadlineDate(item,zone);
  return <Touch label={`${item.title}, ${deadlineLabel(item,now,zone)}`} onPress={()=>router.push({pathname:'/deadline-editor',params:{id:item.id}})} style={{flexDirection:'row',alignItems:'center',gap:14,minHeight:72}}><View style={{backgroundColor:colors.mint,borderRadius:12,padding:10,minWidth:54,alignItems:'center'}}><Txt variant="small">{dateLabel(date,{month:'short'}).toLocaleUpperCase()}</Txt><Txt variant="section">{Number(date.slice(-2))}</Txt></View><View style={{flex:1,gap:3}}><Txt variant="label">{item.title}</Txt><Txt variant="small">{courses.data.courses.find(c=>c.id===item.courseId)?.name||(item.courseId?'Course unavailable':'Personal')}</Txt><Txt variant="small">{deadlineLabel(item,now,zone)}</Txt></View><Icon name="chevron" size={18}/></Touch>;
}
type OverviewRoom=Room & {lastActivity:number;nextEvent:Reminder|null};
export function TogetherOverview(){
  const rooms=useRooms(),{account,profile}=useFoundation(),{colors}=useStudyTheme(),now=usePlannerClock();
  const [items,setItems]=useState<OverviewRoom[]>([]),[error,setError]=useState(''),[version,setVersion]=useState(0),[loading,setLoading]=useState(true);
  const ids=rooms.rooms.map(r=>r.id).sort().join(','),minute=Math.floor(now/60000);
  useEffect(()=>{
    let alive=true;
    const timer=setTimeout(()=>{
      setItems([]);
      if(!rooms.available||!rooms.ready){setLoading(false);return;}
      setLoading(true);
      void (async()=>{try{const result=await supabase!.rpc('mobile_overview_rooms');if(result.error)throw new Error(result.error.message);if(alive){setItems(result.data);setError('');}}catch(e){if(alive)setError((e as Error).message);}finally{if(alive)setLoading(false);}})();
    },0);
    return()=>{alive=false;clearTimeout(timer);};
  },[account?.id,rooms.available,rooms.ready,ids,minute,version]);
  const selected=[...items].filter(r=>rooms.rooms.some(current=>current.id===r.id)).sort((a,b)=>(a.nextEvent?Date.parse(a.nextEvent.due):Infinity)-(b.nextEvent?Date.parse(b.nextEvent.due):Infinity)||b.lastActivity-a.lastActivity||a.id.localeCompare(b.id))[0];
  const room=rooms.rooms.find(r=>r.id===selected?.id),progress=room?boardSummary(room.tasks):null;
  return <View style={{gap:12}}><Txt variant="section">Together, on track</Txt>{!!(error||rooms.error)&&<><Notice error>{error||rooms.error}</Notice><Button title="Retry room overview" secondary onPress={()=>{setVersion(v=>v+1);void rooms.refresh();}}/></>}{loading?<Txt variant="muted">Loading your rooms…</Txt>:room&&progress?<Card style={{padding:20,gap:14}}><Touch label={`Open ${room.name}`} onPress={()=>router.push({pathname:'/room',params:{id:room.id}})}><Txt variant="section">{room.name}</Txt></Touch><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{room.members.map(m=><View key={m.id} accessible accessibilityLabel={m.name||'Room member'}><Avatar name={m.name} size={36}/></View>)}</View><Txt>{progress.total?`${progress.done} of ${progress.total} tasks complete · ${progress.percent}%`:'No tasks yet'}</Txt><View accessibilityRole="progressbar" accessibilityLabel="Room task completion" accessibilityValue={{min:0,max:100,now:progress.percent??0}} style={{height:7,borderRadius:4,backgroundColor:colors.border}}><View style={{height:7,borderRadius:4,width:`${progress.percent??0}%`,backgroundColor:colors.mintStrong}}/></View>{selected?.nextEvent&&<Txt variant="small">Next practice · {new Date(selected.nextEvent.due).toLocaleString(undefined,{weekday:'long',hour:'2-digit',minute:'2-digit',timeZone:profile?.timezone||'UTC'})}</Txt>}<Button title="Open room" secondary onPress={()=>router.push({pathname:'/room',params:{id:room.id}})}/></Card>:!error&&!rooms.error&&<Card style={{padding:18,gap:12}}><Txt variant="muted">{rooms.available?'Bring your next project together in a room.':'Connect an account to study together in private rooms.'}</Txt><Button title="View project rooms" secondary onPress={()=>router.push('/rooms')}/></Card>}</View>;
}
