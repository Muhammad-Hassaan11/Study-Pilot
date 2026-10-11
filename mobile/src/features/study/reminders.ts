import { enable } from '../rooms/notification-platform';
import { scheduleNotificationAsync } from 'expo-notifications/build/scheduleNotificationAsync';
import { cancelScheduledNotificationAsync } from 'expo-notifications/build/cancelScheduledNotificationAsync';
import { SchedulableTriggerInputTypes } from 'expo-notifications/build/Notifications.types';
export const enableReminder=async()=>await enable()==='granted';
export const cancelReminder=async(owner:string)=>{if(owner)await cancelScheduledNotificationAsync(`focus-${owner}`);};
export async function scheduleReminder(owner:string,expiry:number){if(expiry<=Date.now())return;await scheduleNotificationAsync({identifier:`focus-${owner}`,content:{title:'Focus session finished',body:'Open StudyPilot to review your study progress.'},trigger:{type:SchedulableTriggerInputTypes.DATE,date:new Date(expiry),channelId:'study-reminders'}});}
