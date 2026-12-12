import { View } from 'react-native';
import { router, Stack } from 'expo-router';
import { Card, Screen, Touch } from '@/components/ui';
import { Icon } from '@/components/icon';
import { LmsProvider, useLms } from '@/features/lms/provider';
import { useStudyTheme } from '@/theme/provider';

export default function LmsLayout() {
  return <LmsProvider><Shell /></LmsProvider>;
}

// Every LMS screen belongs to one side. A screen of the other side, or any screen without a demo, falls back to
// index, which opens this account's home or the connect page. New screens must be added here (a test checks it).
function Shell() {
  const { ready, view } = useLms(), { colors } = useStudyTheme();
  if (!ready) return <Opening />;
  return <Stack screenOptions={{ headerShown: false, animation: 'none', contentStyle: { backgroundColor: colors.background } }}>
    <Stack.Screen name="index" />
    <Stack.Protected guard={view === 'learn'}>
      <Stack.Screen name="courses" />
      <Stack.Screen name="join" />
      <Stack.Screen name="course/[id]" />
      <Stack.Screen name="item/[id]" />
      <Stack.Screen name="slides/[id]" />
      <Stack.Screen name="submit/[id]" />
      <Stack.Screen name="quiz/[id]" />
    </Stack.Protected>
    <Stack.Protected guard={view === 'teach'}>
      <Stack.Screen name="teach" />
      <Stack.Screen name="create" />
      <Stack.Screen name="create-quiz" />
      <Stack.Screen name="published/[id]" />
    </Stack.Protected>
  </Stack>;
}

// Usually a moment. Back works here too, in case the phone's storage does not answer.
function Opening() {
  const { colors } = useStudyTheme();
  const line = (width: `${number}%`, height: number) => <View style={{ width, height, borderRadius: 8, backgroundColor: colors.muted }} />;
  return <Screen decorated={false}>
    <Touch label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/classroom' as never))} style={{ alignSelf: 'flex-start', marginLeft: -10, alignItems: 'center' }}><Icon name="back" size={22} /></Touch>
    <View accessible accessibilityLabel="Opening University LMS" style={{ gap: 28, marginTop: 8 }}>
      <View style={{ gap: 10 }}>{line('60%', 30)}{line('90%', 16)}</View>
      <Card style={{ borderRadius: 18 }}>{[0, 1, 2].map((n) => <View key={n} style={{ minHeight: 64, padding: 16, gap: 8, justifyContent: 'center', borderTopWidth: n ? 1 : 0, borderTopColor: colors.border }}>{line('50%', 14)}{line('75%', 11)}</View>)}</Card>
    </View>
  </Screen>;
}
