// Sign-in (spec 032, REQ-AUTH-001/002/004; previews/sign-in-onboarding.html). Google only for now: Microsoft and email are
// behind lib/flags.ts and come with Tasks 9 to 11, so Google is the wide button. Kaivo has no Terms or Privacy page yet,
// so the line that links to them is left out.
import { useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Button, Notice, Txt } from '@/components/ui';
import { GoogleMark } from '@/components/icon';
import { useFoundation } from '@/features/foundation/provider';
import { KMark } from '@/features/onboarding/ui';
import { authConfigured } from '@/lib/supabase';
import { useStudyTheme } from '@/theme/provider';
import { fonts, layout } from '@/theme/tokens';

// The brand tile keeps its colours in light and dark, like the app icon.
const TILE = '#063E2B', STEM = '#7BE59A', ARM = '#F2EFE6';

export default function SignIn() {
  const { account, legacy, google } = useFoundation(), { colors } = useStudyTheme(), insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  if (account || legacy) return <Redirect href="/" />;
  async function start() {
    setError(''); setBusy(true);
    // Closing Google's page ends here without an error.
    try { await google(); } catch (e) { setError(e instanceof Error ? e.message : 'Please try again.'); } finally { setBusy(false); }
  }
  return <View style={{ flex: 1, backgroundColor: colors.background }}>
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
      <Svg width="100%" height="100%">
        <Defs><RadialGradient id="sign-in-glow" cx="50%" cy="34%" rx="60%" ry="40%" fx="50%" fy="34%"><Stop offset="0" stopColor={colors.mint} stopOpacity={1} /><Stop offset="0.7" stopColor={colors.mint} stopOpacity={0} /></RadialGradient></Defs>
        <Rect width="100%" height="100%" fill="url(#sign-in-glow)" />
      </Svg>
    </View>
    <ScrollView importantForAccessibility={busy ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={busy}
      contentContainerStyle={{ flexGrow: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingHorizontal: layout.inset, paddingTop: insets.top + 24, paddingBottom: Math.max(insets.bottom + 12, 28) }}>
      <View style={{ flex: 1 }} />
      <View style={{ alignItems: 'center', paddingBottom: 24 }}>
        <View style={{ width: 112, height: 112, borderRadius: 34, backgroundColor: TILE, alignItems: 'center', justifyContent: 'center', boxShadow: `0 30px 60px ${TILE}59` }}><KMark size={62} stem={STEM} arm={ARM} dot={colors.gold} /></View>
        <Txt variant="hero" accessibilityRole="header" style={{ fontSize: 46, letterSpacing: -1.2, marginTop: 26 }}>Kaivo</Txt>
        <Txt variant="muted" style={{ fontSize: 17.5, textAlign: 'center', marginTop: 4 }}>Calm for busy days.</Txt>
      </View>
      <View style={{ flex: 2 }} />
      <View style={{ gap: 12 }}>
        {!!error && <Notice error>{error}</Notice>}
        {!authConfigured && <Notice error>Google sign-in is not configured. Contact the app operator, then retry.</Notice>}
        <Button needsInternet="You're offline. Connect to sign in." title="Continue with Google" disabled={!authConfigured || busy} onPress={() => void start()} icon={<GoogleMark />} style={{ minHeight: 54, borderRadius: 16 }} />
      </View>
    </ScrollView>
    {busy && <View accessibilityViewIsModal accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: colors.background + 'F5', alignItems: 'center', justifyContent: 'center', padding: layout.inset, gap: 8 }}>
      <ActivityIndicator size="large" color={colors.focus} style={{ marginBottom: 8 }} />
      <Txt style={{ fontFamily: fonts.bold, textAlign: 'center' }}>Signing in with Google…</Txt>
      <Txt variant="muted" style={{ fontSize: 15, textAlign: 'center' }}>{"You'll come right back to Kaivo."}</Txt>
    </View>}
  </View>;
}
