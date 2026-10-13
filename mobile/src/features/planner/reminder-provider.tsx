import { useEffect,useState } from 'react';
import { AppState } from 'react-native';
import { router } from 'expo-router';
import { useFoundation } from '../foundation/provider';
import { useCourses } from '../courses/provider';
import { useNotifications } from '../rooms/notifications';
import { usePlanner } from './provider';
import { activePlanner } from './active-planner';
import { plannerReminders } from './reminder-schedule';
import * as platform from './schedule-platform';
import { Notice } from '@/components/ui';
export function PlannerReminderScheduler(){
 const {account,profile}=useFoundation(),planner=usePlanner(),courses=useCourses(),notifications=useNotifications();
 const [tick,setTick]=useState(0),[error,setError]=useState(''),owner=account?.id??'';
 useEffect(()=>{if(!owner||!planner.ready)return;return platform.onOpen((targetOwner,target)=>{if(targetOwner!==owner)return;const split=target.lastIndexOf(':');if(split>0&&planner.data.series.some(s=>s.id===target.slice(0,split)))router.push({pathname:'/class-editor',params:{id:target.slice(0,split),date:target.slice(split+1)}});else if(planner.data.deadlines.some(d=>d.id===target))router.push({pathname:'/deadline-editor',params:{id:target}});else router.push('/notifications');});},[owner,planner.ready,planner.data]);
 useEffect(()=>{const sub=AppState.addEventListener('change',s=>{if(s==='active')setTick(n=>n+1);});return()=>sub.remove();},[]);
 useEffect(()=>()=>{if(owner)void platform.cancelOwner(owner).catch(()=>{});},[owner]);
 useEffect(()=>{
  let current=true;if(!owner||!planner.ready||!courses.ready||!notifications.ready||!platform.supported)return;
  const desired=process.env.EXPO_PUBLIC_PLANNER_REMINDERS_ENABLED!=='false'&&notifications.preferences.device&&notifications.permission==='granted'?plannerReminders(activePlanner(planner.data,courses.data.courses),Date.now(),profile?.timezone||'UTC'):[];
  void platform.reconcile(owner,desired,()=>current).then(()=>{if(current)setError('');}).catch(()=>{if(current)setError('Reminders saved. Device scheduling needs retry; reopen the app to retry.');});return()=>{current=false;};
 },[owner,planner.data,planner.ready,courses.data,courses.ready,notifications.ready,notifications.preferences.device,notifications.permission,profile?.timezone,tick]);
 return error?<Notice error>{error}</Notice>:null;
}
