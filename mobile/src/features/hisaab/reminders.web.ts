import type { ScheduledReminder } from '../planner/reminder-schedule';
export const supported = false;
export async function cancelOwner(_owner: string) {}
export async function reconcile(_owner: string, _desired: ScheduledReminder[], _current: () => boolean) { return { deferred: 0, scheduled: [] as string[] }; }
