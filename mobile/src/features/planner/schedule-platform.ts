import { getAllScheduledNotificationsAsync } from 'expo-notifications/build/getAllScheduledNotificationsAsync';
import { scheduleNotificationAsync } from 'expo-notifications/build/scheduleNotificationAsync';
import { cancelScheduledNotificationAsync } from 'expo-notifications/build/cancelScheduledNotificationAsync';
import { SchedulableTriggerInputTypes } from 'expo-notifications/build/Notifications.types';
import { setNotificationHandler } from 'expo-notifications/build/NotificationsHandler';
import { addNotificationResponseReceivedListener, getLastNotificationResponseAsync, clearLastNotificationResponseAsync } from 'expo-notifications/build/NotificationsEmitter';
import type { ScheduledReminder } from './reminder-schedule';
import { createReminderReconciler } from './reminder-reconciler';
export const supported=true;
export function onOpen(open:(owner:string,target:string)=>void){
 let active=true;
 const receive=(response:Awaited<ReturnType<typeof getLastNotificationResponseAsync>>)=>{const data=response?.notification.request.content.data;if(active&&typeof data?.owner==='string'&&typeof data?.target==='string'){open(data.owner,data.target);void clearLastNotificationResponseAsync();}};
 const listener=addNotificationResponseReceivedListener(receive);void getLastNotificationResponseAsync().then(receive);
 return()=>{active=false;listener.remove();};
}
const scheduler=createReminderReconciler({
 list:getAllScheduledNotificationsAsync,
 cancel:cancelScheduledNotificationAsync,
 async schedule(owner,r){
  await scheduleNotificationAsync({identifier:r.id,content:{title:'Kaivo reminder',body:'Open Kaivo to view your current reminders.',data:{owner,target:r.target}},trigger:{type:SchedulableTriggerInputTypes.DATE,date:new Date(r.at),channelId:'study-reminders'}});
 },
});
export function reconcile(owner:string,desired:ScheduledReminder[],current:()=>boolean){
 setNotificationHandler({handleNotification:async()=>({shouldPlaySound:false,shouldSetBadge:false,shouldShowBanner:true,shouldShowList:true})});
 return scheduler.reconcile(owner,desired,current);
}
export const cancelOwner=scheduler.cancelOwner;
// Workout reminders (spec mobile/024 FR-R1/R2): their own identifier family, so the planner never cancels them.
const workouts=createReminderReconciler({
 family:'workout',limit:8,
 list:getAllScheduledNotificationsAsync,
 cancel:cancelScheduledNotificationAsync,
 async schedule(owner,r){
  await scheduleNotificationAsync({identifier:r.id,content:{title:r.title,body:'Time to move. Open Kaivo to log it.',data:{owner,target:'wellness'}},trigger:{type:SchedulableTriggerInputTypes.DATE,date:new Date(r.at),channelId:'study-reminders'}});
 },
});
export function reconcileWorkouts(owner:string,desired:ScheduledReminder[],current:()=>boolean){return workouts.reconcile(owner,desired,current);}
