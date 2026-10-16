import { cancelReminder, scheduleReminder } from './reminders';
import { createReminderQueue } from './reminder-queue';
export const reconcileReminder=createReminderQueue(cancelReminder,scheduleReminder);
export const cancelFocusReminders=(owner:string)=>reconcileReminder(owner,null);
