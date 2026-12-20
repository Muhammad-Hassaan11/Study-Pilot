import { useEffect,useRef,useState } from 'react';
import { AppState, View } from 'react-native';
import { router } from 'expo-router';
import { useFoundation } from '../foundation/provider';
import { useCourses } from '../courses/provider';
import { useNotifications } from '../rooms/notifications';
import { allFeaturesOn, filterPlanner } from '../rooms/notification-model';
import { usePlanner } from './provider';
import { activePlanner } from './active-planner';
import { plannerReminders } from './reminder-schedule';
import * as platform from './schedule-platform';
import { deadlineAlarms, ringableDeadlines } from './alarms';
import { alarmsSupported, clearAlarms, reconcileAlarms } from './alarm-platform';
import { useAlarmSetting } from './alarm-setting';
import { Button, Notice } from '@/components/ui';
import { offlineLease } from '@/lib/offline/sync-session';
import { perf } from '@/lib/perf';
import { DUE_GRACE } from '../rooms/reminder-alerts';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSmartSettings } from '../smart/use-smart-settings';
import { trackDeadlines, trackOpen } from '../insights/storage';
import { onWorkoutReminderChange, parseWorkoutReminder, workoutReminderKey, workoutReminders } from '../wellness/reminders';
export function PlannerReminderScheduler(){
 const {account,profile}=useFoundation(),planner=usePlanner(),courses=useCourses(),notifications=useNotifications();
 const [tick,setTick]=useState(0),[error,setError]=useState(''),[deferred,setDeferred]=useState(0),owner=account?.id??'';
 const previousOwner=useRef(owner);
 const [alarmOn]=useAlarmSetting();
 const smart=useSmartSettings(),trackEffort=smart.value?.effort===true,trackTimes=smart.value?.reminderTime===true;
 useEffect(()=>{if(!owner||!planner.ready)return;return platform.onOpen((targetOwner,target)=>{if(targetOwner!==owner)return;if(trackTimes)void trackOpen(owner,profile?.timezone||'UTC',Date.now());if(target==='wellness'){router.push('/wellness' as never);return;}if(target==='hisaab-report'){router.push('/hisaab-report' as never);return;}if(target.startsWith('club-event:')){router.push({pathname:'/club-events' as never,params:{id:target.split(':')[1]}});return;}const split=target.lastIndexOf(':');if(split>0&&planner.data.series.some(s=>s.id===target.slice(0,split)))router.push({pathname:'/class-editor',params:{id:target.slice(0,split),date:target.slice(split+1)}});else if(planner.data.deadlines.some(d=>d.id===target))router.push({pathname:'/deadline-editor',params:{id:target}});else router.push('/notifications');});},[owner,planner.ready,planner.data,profile?.timezone,trackTimes]);
 // Personal estimates (spec 029): note when deadlines are first seen and completed, in a local side store.
 useEffect(()=>{if(!owner||!planner.ready||!trackEffort)return;void trackDeadlines(owner,planner.data.deadlines,Date.now());},[owner,planner.ready,planner.data.deadlines,trackEffort]);
 useEffect(()=>{const sub=AppState.addEventListener('change',s=>{if(s==='active')setTick(n=>n+1);});return()=>sub.remove();},[]);
 useEffect(()=>{const previous=previousOwner.current;previousOwner.current=owner;if(previous&&previous!==owner)void platform.reconcileWorkouts(previous,[],()=>true).catch(()=>{});if(previous&&previous!==owner)void platform.cancelOwner(previous).catch(()=>setError('Previous account reminders could not be cleared. Retry signing out.'));},[owner]);
 useEffect(()=>{
  let current=true;if(!owner||!planner.ready||!courses.ready||!notifications.ready||notifications.permission==='unknown'||!platform.supported)return;
  const owns=account?.kind==='google'?offlineLease(owner):()=>true;
  const started=perf.now();
  const active=activePlanner(planner.data,courses.data.courses);
  const desired=process.env.EXPO_PUBLIC_PLANNER_REMINDERS_ENABLED!=='false'&&notifications.preferences.device&&notifications.permission==='granted'?filterPlanner(plannerReminders(active,Date.now()-DUE_GRACE,profile?.timezone||'UTC'),{...allFeaturesOn(),classes:notifications.features.classes,deadlines:notifications.features.deadlines},new Set(active.deadlines.map(d=>d.id))):[];
  perf.record('work:planner-reminders',perf.now()-started,`${desired.length}`);
  void platform.reconcile(owner,desired,()=>current&&owns()).then(result=>{if(current&&owns()){setError('');setDeferred(result.deferred);}}).catch(()=>{if(current&&owns())setError('Your study changes are saved. Device reminders could not be updated. Retry scheduling.');});return()=>{current=false;};
 },[owner,account?.kind,planner.data,planner.ready,courses.data,courses.ready,notifications.ready,notifications.preferences.device,notifications.features.classes,notifications.features.deadlines,notifications.permission,profile?.timezone,tick]);
 // Deadline alarms (spec 035): ring at the due time until stopped. Cleared on sign-out or another account.
 useEffect(()=>{if(alarmsSupported&&!owner)void clearAlarms().catch(()=>{});},[owner]);
 useEffect(()=>{
  if(!alarmsSupported||!owner||!planner.ready||!courses.ready||!notifications.ready||alarmOn===null)return;
  const active=activePlanner(planner.data,courses.data.courses);
  const on=alarmOn&&notifications.permission==='granted';
  const desired=deadlineAlarms(active.deadlines,Date.now(),profile?.timezone||'UTC',on);
  void reconcileAlarms(desired,ringableDeadlines(active.deadlines,on)).catch(()=>{});
 },[owner,planner.data,planner.ready,courses.data,courses.ready,notifications.ready,notifications.permission,alarmOn,profile?.timezone,tick]);
 // Workout reminders (FR-R1/R2): 14 days ahead, topped up when the app opens, following the device setting.
 const [workoutTick,setWorkoutTick]=useState(0);
 useEffect(()=>onWorkoutReminderChange(()=>setWorkoutTick(n=>n+1)),[]);
 useEffect(()=>{
  let current=true;if(!owner||!notifications.ready||notifications.permission==='unknown'||!platform.supported)return;
  const zone=profile?.timezone||'UTC';
  void AsyncStorage.getItem(workoutReminderKey(owner)).then(raw=>{
   if(!current)return;
   const allowed=notifications.preferences.device&&notifications.features.workout&&notifications.permission==='granted';
   const desired=allowed&&raw?workoutReminders(owner,parseWorkoutReminder(JSON.parse(raw)),Date.now(),zone):[];
   return platform.reconcileWorkouts(owner,desired,()=>current);
  }).catch(()=>{});
  return()=>{current=false;};
 },[owner,notifications.ready,notifications.preferences.device,notifications.features.workout,notifications.permission,profile?.timezone,tick,workoutTick]);
 return error||deferred?<View style={{gap:8}}>{!!error&&<Notice error>{error}</Notice>}{deferred>0&&<Notice>{deferred} later reminders are waiting for device capacity. Reopen the app to schedule the next reminders.</Notice>}<Button title="Retry reminders" secondary onPress={()=>setTick(n=>n+1)}/></View>:null;
}
