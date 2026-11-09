import { getAllScheduledNotificationsAsync } from 'expo-notifications/build/getAllScheduledNotificationsAsync';
import { scheduleNotificationAsync } from 'expo-notifications/build/scheduleNotificationAsync';
import { cancelScheduledNotificationAsync } from 'expo-notifications/build/cancelScheduledNotificationAsync';
import { SchedulableTriggerInputTypes } from 'expo-notifications/build/Notifications.types';
import type { ScheduledReminder } from '../planner/reminder-schedule';
import { createReminderReconciler } from '../planner/reminder-reconciler';
export const HISAAB_REMINDER_LIMIT = 7;
export const supported = true;
const scheduler = createReminderReconciler({
  family: 'hisaab',
  limit: HISAAB_REMINDER_LIMIT,
  list: getAllScheduledNotificationsAsync,
  cancel: cancelScheduledNotificationAsync,
  async schedule(owner, r) {
    // Generic copy: a lock screen must never show amounts, names or notes.
    await scheduleNotificationAsync({ identifier: r.id, content: { title: 'StudyPilot', body: 'Day’s done? Your 1-minute Hisaab report is waiting.', data: { owner, target: r.target } }, trigger: { type: SchedulableTriggerInputTypes.DATE, date: new Date(r.at), channelId: 'study-reminders' } });
  },
});
export function reconcile(owner: string, desired: ScheduledReminder[], current: () => boolean) {
  return scheduler.reconcile(owner, desired, current);
}
export const cancelOwner = scheduler.cancelOwner;
