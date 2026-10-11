import { gradingKey } from '../grading/model';
import { notificationKey } from '../rooms/notification-model';
import { plannerKey } from '../planner/model';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { DEVICE_KEY, parseDeviceProfile } from '../foundation/model';
import { academicKey, applyChange, parseAcademics, type Change } from './model';

let pending: Promise<unknown> = Promise.resolve();
// Native: serialize one app runtime. Web: coordinate all tabs with the same lock.
export function deviceTransaction<T>(work: () => Promise<T>): Promise<T> {
  if (Platform.OS === 'web') {
    if (!navigator.locks) return Promise.reject(new Error('This browser cannot safely save device data. Use a current browser on localhost or HTTPS.'));
    return navigator.locks.request('studypilot-device-workspace', work);
  }
  const result = pending.then(work, work);
  pending = result.catch(() => {});
  return result;
}
export async function readDeviceAcademics(owner: string) {
  const raw = await AsyncStorage.getItem(DEVICE_KEY);
  const profile = parseDeviceProfile(raw);
  if (profile?.id !== owner || (raw && JSON.parse(raw).active === false)) throw new Error('Your device workspace changed. Reopen your workspace.');
  return parseAcademics(await AsyncStorage.getItem(academicKey(owner)), owner);
}
export function saveDeviceAcademics(owner: string, change: Change) {
  return deviceTransaction(async () => {
    const current = await readDeviceAcademics(owner);
    const next = applyChange(current, change);
    await AsyncStorage.setItem(academicKey(owner), JSON.stringify(next));
    return next;
  });
}
export function deleteDeviceWorkspace(owner: string) {
  return deviceTransaction(async () => {
    const current = parseDeviceProfile(await AsyncStorage.getItem(DEVICE_KEY));
    if (current?.id !== owner) throw new Error('Your workspace changed. Reopen it before deleting.');
    // Remove academic bytes before the identity; failures leave the account accessible.
    await AsyncStorage.removeItem(notificationKey(owner));
    await AsyncStorage.removeItem(`studypilot.study.v1.${owner}`);
    await AsyncStorage.removeItem(gradingKey(owner));
    await AsyncStorage.removeItem(plannerKey(owner));
    await AsyncStorage.removeItem(academicKey(owner));
    await AsyncStorage.removeItem(DEVICE_KEY);
  });
}
