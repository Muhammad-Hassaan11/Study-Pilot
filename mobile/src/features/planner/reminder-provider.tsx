import { useEffect,useRef,useState } from 'react';
import { AppState, View } from 'react-native';
import { router } from 'expo-router';
import { useFoundation } from '../foundation/provider';
import { useCourses } from '../courses/provider';
import { useNotifications } from '../rooms/notifications';
import { usePlanner } from './provider';
import { activePlanner } from './active-planner';
import { plannerReminders } from './reminder-schedule';
import * as platform from './schedule-platform';
import { Button, Notice } from '@/components/ui';
import { offlineLease } from '@/lib/offline/sync-session';
import { perf } from '@/lib/perf';
import { DUE_GRACE } from '../rooms/reminder-alerts';
export function PlannerReminderScheduler(){
 const {account,profile}=useFoundation(),planner=usePlanner(),courses=useCourses(),notifications=useNotifications();
 const [tick,setTick]=useState(0),[error,setError]=useState(''),[deferred,setDeferred]=useState(0),owner=account?.id??'';
 const previousOwner=useRef(owner);
 useEffect(()=>{if(!owner||!planner.ready)return;return platform.onOpen((targetOwner,target)=>{if(targetOwner!==owner)return;if(target==='hisaab-report'){router.push('/hisaab-report' as never);return;}if(target.startsWith('club-event:')){router.push({pathname:'/club-events' as never,params:{id:target.split(':')[1]}});return;}const split=target.lastIndexOf(':');if(split>0&&planner.data.series.some(s=>s.id===target.slice(0,split)))router.push({pathname:'/class-editor',params:{id:target.slice(0,split),date:target.slice(split+1)}});else if(planner.data.deadlines.some(d=>d.id===target))router.push({pathname:'/deadline-editor',params:{id:target}});else router.push('/notifications');});},[owner,planner.ready,planner.data]);
 useEffect(()=>{const sub=AppState.addEventListener('change',s=>{if(s==='active')setTick(n=>n+1);});return()=>sub.remove();},[]);
 useEffect(()=>{const previous=previousOwner.current;previousOwner.current=owner;if(previous&&previous!==owner)void platform.cancelOwner(previous).catch(()=>setError('Previous account reminders could not be cleared. Retry signing out.'));},[owner]);
 useEffect(()=>{
  let current=true;if(!owner||!planner.ready||!courses.ready||!notifications.ready||notifications.permission==='unknown'||!platform.supported)return;
  const owns=account?.kind==='google'?offlineLease(owner):()=>true;
  const started=perf.now();
  const desired=process.env.EXPO_PUBLIC_PLANNER_REMINDERS_ENABLED!=='false'&&notifications.preferences.device&&notifications.permission==='granted'?plannerReminders(activePlanner(planner.data,courses.data.courses),Date.now()-DUE_GRACE,profile?.timezone||'UTC'):[];
  perf.record('work:planner-reminders',perf.now()-started,`${desired.length}`);
  void platform.reconcile(owner,desired,()=>current&&owns()).then(result=>{if(current&&owns()){setError('');setDeferred(result.deferred);}}).catch(()=>{if(current&&owns())setError('Your study changes are saved. Device reminders could not be updated. Retry scheduling.');});return()=>{current=false;};
 },[owner,account?.kind,planner.data,planner.ready,courses.data,courses.ready,notifications.ready,notifications.preferences.device,notifications.permission,profile?.timezone,tick]);
 return error||deferred?<View style={{gap:8}}>{!!error&&<Notice error>{error}</Notice>}{deferred>0&&<Notice>{deferred} later reminders are waiting for device capacity. Reopen the app to schedule the next reminders.</Notice>}<Button title="Retry reminders" secondary onPress={()=>setTick(n=>n+1)}/></View>:null;
}
