// Keeps the widget's snapshot in step with the signed-in account's deadlines (spec 033). Renders nothing.
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { useFoundation } from '../foundation/provider';
import { useCourses } from '../courses/provider';
import { usePlanner } from '../planner/provider';
import { activePlanner } from '../planner/active-planner';
import { buildSnapshot, signedOutSnapshot } from './model';
import { clearOtherOwner, publishSnapshot, readSnapshot } from './storage';

export function WidgetHost() {
  const { account, profile } = useFoundation(), planner = usePlanner(), courses = useCourses();
  const owner = account?.id ?? '', zone = profile?.timezone || 'UTC';
  // Another account or signing out: drop the old snapshot at once, before this account's data is ready.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    void clearOtherOwner(owner, signedOutSnapshot()).catch(() => {});
  }, [owner]);
  // Add, edit, done, delete and sync all end up in planner.data.
  useEffect(() => {
    if (Platform.OS !== 'android' || !owner || !planner.ready || !courses.ready || planner.data.owner !== owner) return;
    const active = activePlanner(planner.data, courses.data.courses);
    void publishSnapshot(buildSnapshot(owner, active.deadlines, courses.data.courses, zone)).catch(() => {});
  }, [owner, zone, planner.ready, planner.data, courses.ready, courses.data.courses]);
  // Coming back to the app redraws, so the colours are right even between Android's 30-minute updates.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = AppState.addEventListener('change', state => { if (state === 'active') void readSnapshot().then(publishSnapshot).catch(() => {}); });
    return () => sub.remove();
  }, []);
  return null;
}
