import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { append, type Fix } from './model';
import { update } from './storage';
const task = 'studypilot-activities-location';
const activeKey = task + '.session';
export const fix = (p: Location.LocationObject): Fix => ({
  lat: p.coords.latitude,
  lon: p.coords.longitude,
  time: p.timestamp,
  accuracy: p.coords.accuracy ?? Infinity,
});
let subscription: Location.LocationSubscription | undefined;
let generation = 0;
export let foregroundSession = '';
export let trackingMessage = '';
export async function watchFix(onFix: (p: Fix) => void, onError: () => void) {
  if (Platform.OS === 'web') {
    const geo = navigator.geolocation;
    if (!geo) throw Error('Location is unavailable in this browser.');
    const watchId = geo.watchPosition(
      (p) =>
        onFix({
          lat: p.coords.latitude,
          lon: p.coords.longitude,
          accuracy: p.coords.accuracy,
          time: p.timestamp,
        }),
      onError,
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
    );
    return { remove: () => geo.clearWatch(watchId) };
  }
  return Location.watchPositionAsync(
    {
      accuracy: Location.Accuracy.High,
      timeInterval: 2500,
      distanceInterval: 0,
    },
    (p) => onFix(fix(p)),
    onError,
  );
}
async function ingest(owner: string, id: string, locations: Fix[]) {
  await update(owner, (b) => {
    if (b.draft?.id !== id || b.draft.state !== 'recording') return b;
    const d = locations.reduce(append, b.draft);
    return d === b.draft ? b : { ...b, draft: d };
  });
}
if (Platform.OS !== 'web' && !TaskManager.isTaskDefined(task))
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(
    task,
    async ({ data, error }) => {
      if (error || !data) return;
      const raw = await AsyncStorage.getItem(activeKey);
      if (raw) {
        const { owner, id } = JSON.parse(raw);
        await ingest(owner, id, data.locations.map(fix));
      }
    },
  );
export async function stopTracking(pausedSession = '') {
  generation++;
  subscription?.remove();
  subscription = undefined;
  foregroundSession = pausedSession;
  trackingMessage = '';
  await AsyncStorage.removeItem(activeKey);
  if (
    Platform.OS !== 'web' &&
    (await TaskManager.isAvailableAsync()) &&
    (await Location.hasStartedLocationUpdatesAsync(task))
  )
    await Location.stopLocationUpdatesAsync(task);
}
export async function track(owner: string, id: string) {
  await stopTracking();
  const version = generation;
  const options = {
    accuracy: Location.Accuracy.High,
    timeInterval: 2500,
    distanceInterval: 3,
  };
  if (Platform.OS !== 'web' && (await TaskManager.isAvailableAsync())) {
    const perm = await Location.getBackgroundPermissionsAsync().catch(
      () => null,
    );
    if (version !== generation) return;
    if (perm?.granted) {
      await AsyncStorage.setItem(activeKey, JSON.stringify({ owner, id }));
      try {
        await Location.startLocationUpdatesAsync(task, {
          ...options,
          activityType: Location.ActivityType.Fitness,
          showsBackgroundLocationIndicator: true,
          foregroundService: {
            notificationTitle: 'Recording activity',
            notificationBody: 'Kaivo is recording your route.',
          },
        });
        if (version === generation) foregroundSession = id;
        return;
      } catch {
        await AsyncStorage.removeItem(activeKey);
      }
    }
  }
  trackingMessage = 'Keep Activities open to record this route.';
  const sub = await watchFix(
    (p) => {
      if (version === generation)
        void ingest(owner, id, [p]).catch(() => {
          trackingMessage = 'Unable to save GPS points on this device.';
        });
    },
    () => {
      trackingMessage = 'GPS signal unavailable';
    },
  );
  if (version === generation) {
    subscription = sub;
    foregroundSession = id;
  } else sub.remove();
}
