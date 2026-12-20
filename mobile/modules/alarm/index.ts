// Deadline alarms (spec 035). Android only; every call is a safe no-op where the native module is missing
// (web, iOS, builds made before this module existed).
import { requireOptionalNativeModule } from 'expo-modules-core';

export type NativeAlarm = { id: string; at: number; title: string };
type Native = {
  canScheduleExact(): boolean;
  openExactSetting(): void;
  sync(alarms: NativeAlarm[], ringable: string[]): Promise<number>;
  cancelAll(): Promise<void>;
  stop(id: string): Promise<void>;
  snooze(id: string, title: string): Promise<void>;
  ringingTitle(id: string): string | null;
};
const native = requireOptionalNativeModule<Native>('DeadlineAlarm');

export const alarmsAvailable = !!native;
export function canScheduleExact(): boolean {
  if (!native) return true;
  try { return native.canScheduleExact(); } catch { return true; }
}
export function openExactSetting() { try { native?.openExactSetting(); } catch { /* setting unavailable */ } }
// `ringable`: deadlines that may keep ringing or snoozing; a showing alarm for any other is silenced.
export async function syncAlarms(alarms: NativeAlarm[], ringable: string[]) { if (native) await native.sync(alarms, ringable); }
export async function cancelAllAlarms() { if (native) await native.cancelAll(); }
export async function stopAlarm(id: string) { if (native) await native.stop(id); }
export async function snoozeAlarm(id: string, title: string) { if (native) await native.snooze(id, title); }
export function ringingTitle(id: string): string | null {
  try { return native?.ringingTitle(id) ?? null; } catch { return null; }
}
