import { getAllScheduledNotificationsAsync } from 'expo-notifications/build/getAllScheduledNotificationsAsync';
import { scheduleNotificationAsync } from 'expo-notifications/build/scheduleNotificationAsync';
import { cancelScheduledNotificationAsync } from 'expo-notifications/build/cancelScheduledNotificationAsync';
import { SchedulableTriggerInputTypes } from 'expo-notifications/build/Notifications.types';
import { setNotificationHandler } from 'expo-notifications/build/NotificationsHandler';
import { addNotificationResponseReceivedListener, getLastNotificationResponseAsync, clearLastNotificationResponseAsync } from 'expo-notifications/build/NotificationsEmitter';
import type { ScheduledReminder } from './reminder-schedule';
export const supported=true;
export function onOpen(open:(owner:string,target:string)=>void){
 let active=true;
 const receive=(response:Awaited<ReturnType<typeof getLastNotificationResponseAsync>>)=>{const data=response?.notification.request.content.data;if(active&&typeof data?.owner==='string'&&typeof data?.target==='string'){open(data.owner,data.target);void clearLastNotificationResponseAsync();}};
 const listener=addNotificationResponseReceivedListener(receive);void getLastNotificationResponseAsync().then(receive);
 return()=>{active=false;listener.remove();};
}
let queue:Promise<unknown>=Promise.resolve();
function serialized(task:()=>Promise<void>){const next=queue.catch(()=>{}).then(task);queue=next;return next;}
export function reconcile(owner:string,desired:ScheduledReminder[],current:()=>boolean){return serialized(()=>reconcileNow(owner,desired,current));}
async function reconcileNow(owner:string,desired:ScheduledReminder[],current:()=>boolean){
 if(!current())return;
 setNotificationHandler({handleNotification:async()=>({shouldPlaySound:false,shouldSetBadge:false,shouldShowBanner:true,shouldShowList:true})});
 const all=await getAllScheduledNotificationsAsync(),prefix=`planning:${owner}:`;
 for(const old of all.filter(n=>n.identifier.startsWith('planning:')&&!n.identifier.startsWith(prefix))){if(!current())return;await cancelScheduledNotificationAsync(old.identifier);}
 const unrelated=all.filter(n=>!n.identifier.startsWith('planning:')).length;
 const selected=desired.slice(0,Math.max(0,Math.min(50,60-unrelated))),ids=new Set(selected.map(r=>r.id));
 for(const old of all.filter(n=>n.identifier.startsWith(prefix)&&!ids.has(n.identifier))){if(!current())return;await cancelScheduledNotificationAsync(old.identifier);}
 const existing=new Set(all.map(n=>n.identifier));
 for(const r of selected){if(!current())return;if(existing.has(r.id))continue;await scheduleNotificationAsync({identifier:r.id,content:{title:'StudyPilot reminder',body:'Open StudyPilot to view your current reminders.',data:{owner,target:r.target}},trigger:{type:SchedulableTriggerInputTypes.DATE,date:new Date(r.at),channelId:'study-reminders'}});if(!current())await cancelScheduledNotificationAsync(r.id);}
}
export function cancelOwner(owner:string){return serialized(async()=>{for(const n of await getAllScheduledNotificationsAsync())if(n.identifier.startsWith(`planning:${owner}:`))await cancelScheduledNotificationAsync(n.identifier);});}
