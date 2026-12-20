// Hands the wanted deadline alarms to the native module (spec 035). Does nothing where the module is missing.
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { alarmsAvailable, canScheduleExact, cancelAllAlarms, openExactSetting, ringingTitle, snoozeAlarm, stopAlarm, syncAlarms } from '../../../modules/alarm';
import type { DeadlineAlarm } from './alarms';

export const alarmsSupported = alarmsAvailable;
export { canScheduleExact, openExactSetting, ringingTitle };

// Native calls run one after another, so a sign-out clear never races a later sync.
let queue: Promise<unknown> = Promise.resolve();
const run = <T,>(job: () => Promise<T>) => { const next = queue.then(job, job); queue = next.catch(() => {}); return next; };

export function reconcileAlarms(desired: DeadlineAlarm[], ringable: string[]) {
  if (!alarmsAvailable) return Promise.resolve();
  return run(async () => { await syncAlarms(desired, ringable); if (desired.length) await explainExactOnce(); });
}
// The alarm screen's actions; queued so they never race a sync.
export function stopRinging(id: string) { return alarmsAvailable ? run(() => stopAlarm(id)) : Promise.resolve(); }
export function snoozeRinging(id: string, title: string) { return alarmsAvailable ? run(() => snoozeAlarm(id, title)) : Promise.resolve(); }
export function clearAlarms() { return alarmsAvailable ? run(cancelAllAlarms) : Promise.resolve(); }

const TOLD = 'studypilot:deadline-alarms:exact-told';
async function explainExactOnce() {
  if (canScheduleExact() || (await AsyncStorage.getItem(TOLD))) return;
  await AsyncStorage.setItem(TOLD, '1');
  Alert.alert('Allow alarms on time', 'Deadline alarms may ring a few minutes late until you allow "Alarms & reminders" for Kaivo.', [
    { text: 'Not now', style: 'cancel' },
    { text: 'Open setting', onPress: openExactSetting },
  ]);
}
