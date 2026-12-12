import { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Txt } from '@/components/ui';
import { useFoundation } from '@/features/foundation/provider';
import { chosenLabels, finalValues } from '@/features/onboarding/model';
import { useSteps } from '@/features/onboarding/provider';
import { sendDraft } from '@/features/onboarding/storage';
import { KMark } from '@/features/onboarding/ui';
import { takePendingInvite } from '@/features/rooms/invitation';
import { useStudyTheme } from '@/theme/provider';
import { fonts, layout } from '@/theme/tokens';

// The approved picture says the home screen is already shaped and that Settings can change the answers. Both become true
// with Tasks 4 and 6; use its words then.
const lines = { saving: 'Saving your answers…', yes: 'Your answers are saved.', later: 'Your answers are kept on this phone and will be sent later.' };

export default function DoneStep() {
  const { account, saveRole } = useFoundation(), { draft } = useSteps(), { colors } = useStudyTheme(), insets = useSafeAreaInsets();
  const [saved, setSaved] = useState<keyof typeof lines>('saving'), started = useRef(false), leaving = useRef(false);
  // One save for all answers. It never holds anyone here: when it fails, the answers stay on the phone and the next start sends them.
  useEffect(() => {
    if (started.current || !account) return;
    started.current = true;
    void sendDraft(account.id, draft, account.name, saveRole).then(() => setSaved('yes'), () => setSaved('later'));
  });
  async function leave() {
    if (leaving.current) return;
    leaving.current = true;
    const invite = await takePendingInvite().catch(() => '');
    router.replace(invite ? { pathname: '/join-room', params: { token: invite } } : '/overview');
  }
  const first = finalValues(draft, account?.name).name?.split(/\s+/)[0];
  const ring = (size: number, alpha: string) => ({ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.mint + alpha, alignItems: 'center' as const, justifyContent: 'center' as const });
  return <View style={{ flex: 1, backgroundColor: colors.background }}>
    <View style={{ flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingTop: insets.top }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: layout.inset, paddingVertical: 24 }}>
        <View style={ring(180, '40')}><View style={ring(148, '80')}><View style={ring(120, '')}><KMark size={54} stem={colors.focus} arm={colors.accent} dot={colors.gold} /></View></View></View>
        <Txt variant="title" accessibilityRole="header" style={{ fontSize: 29.5, letterSpacing: -0.3, textAlign: 'center', marginTop: 10 }}>{first ? `You're all set, ${first}!` : "You're all set!"}</Txt>
        <Txt variant="muted" accessibilityLiveRegion="polite" style={{ fontSize: 16.5, textAlign: 'center', marginTop: 10, maxWidth: 290 }}>{lines[saved]}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: 22 }}>
          {chosenLabels(draft).map(label => <View key={label} style={{ borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: 11, paddingVertical: 5 }}><Txt style={{ fontSize: 14.5, fontFamily: fonts.semibold }}>{label}</Txt></View>)}
        </View>
      </ScrollView>
      <View style={{ paddingHorizontal: layout.inset, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 16) }}>
        <Button title="Go to Kaivo →" onPress={() => void leave()} style={{ minHeight: 54, borderRadius: 16 }} />
      </View>
    </View>
  </View>;
}
