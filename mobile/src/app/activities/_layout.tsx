import { Stack } from 'expo-router';
import { ActivitiesProvider } from '@/features/activities/context';
export default function ActivityLayout() {
  return (
    <ActivitiesProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </ActivitiesProvider>
  );
}
