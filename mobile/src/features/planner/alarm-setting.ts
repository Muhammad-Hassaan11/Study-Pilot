// "Ring at deadline time" switch (spec 035). Device-local, on by default.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

const KEY = 'studypilot:deadline-alarms:on';
const listeners = new Set<(on: boolean) => void>();

export async function readAlarmSetting() { return (await AsyncStorage.getItem(KEY)) !== 'false'; }
export async function writeAlarmSetting(on: boolean) {
  await AsyncStorage.setItem(KEY, on ? 'true' : 'false');
  listeners.forEach(l => l(on));
}
export function useAlarmSetting(): [boolean | null, (on: boolean) => void] {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    void readAlarmSetting().then(v => { if (alive) setOn(v); }).catch(() => { if (alive) setOn(true); });
    listeners.add(setOn);
    return () => { alive = false; listeners.delete(setOn); };
  }, []);
  return [on, next => { setOn(next); void writeAlarmSetting(next).catch(() => {}); }];
}
