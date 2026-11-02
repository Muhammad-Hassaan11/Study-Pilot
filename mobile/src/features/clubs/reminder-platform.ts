import { getAllScheduledNotificationsAsync } from 'expo-notifications/build/getAllScheduledNotificationsAsync';
import { scheduleNotificationAsync } from 'expo-notifications/build/scheduleNotificationAsync';
import { cancelScheduledNotificationAsync } from 'expo-notifications/build/cancelScheduledNotificationAsync';
import { SchedulableTriggerInputTypes } from 'expo-notifications/build/Notifications.types';
import type { ScheduledReminder } from '../planner/reminder-schedule';
import { createReminderReconciler } from '../planner/reminder-reconciler';
export const CLUB_REMINDER_LIMIT = 10;
export const supported = true;
const scheduler = createReminderReconciler({
  family: 'club',
  limit: CLUB_REMINDER_LIMIT,
  list: getAllScheduledNotificationsAsync,
  cancel: cancelScheduledNotificationAsync,
  async schedule(owner, r) {
    // Generic copy: a lock screen must never show a private club or event title.
    await scheduleNotificationAsync({ identifier: r.id, content: { title: 'StudyPilot reminder', body: 'Open StudyPilot to view your current reminders.', data: { owner, target: r.target } }, trigger: { type: SchedulableTriggerInputTypes.DATE, date: new Date(r.at), channelId: 'study-reminders' } });
  },
});
export function reconcile(owner: string, desired: ScheduledReminder[], current: () => boolean) {
  return scheduler.reconcile(owner, desired, current);
}
export const cancelOwner = scheduler.cancelOwner;
