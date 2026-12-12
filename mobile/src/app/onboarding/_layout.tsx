import { Stack } from 'expo-router';
import { StepsProvider } from '@/features/onboarding/provider';
import { useStudyTheme } from '@/theme/provider';

export default function OnboardingLayout() {
  const { colors } = useStudyTheme();
  return <StepsProvider><Stack screenOptions={{ headerShown: false, gestureEnabled: false, animation: 'none', contentStyle: { backgroundColor: colors.background } }} /></StepsProvider>;
}
