import { useState } from 'react';
import { View } from 'react-native';
import { Avatar, Button, Field, Notice, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useFoundation } from '@/features/foundation/provider';
import { draftName, NAME_MAX } from '@/features/onboarding/model';
import { useSteps } from '@/features/onboarding/provider';
import { StepFrame } from '@/features/onboarding/ui';
import { changeProfilePhoto, useUserPhoto } from '@/features/profile/photos';
import { useOffline } from '@/lib/network';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';

export default function NameStep() {
  const { account } = useFoundation(), { draft, dispatch } = useSteps(), { colors } = useStudyTheme(), offline = useOffline();
  const photo = useUserPhoto(account?.id), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const name = draftName(draft, account?.name), ready = !!name.trim();
  const title = photo ? 'Change photo' : 'Add a photo', detail = busy ? 'Saving your photo…' : offline ? 'Needs internet.' : 'Optional · helps friends find you';
  async function choose() {
    if (!account) return;
    setBusy(true); setError('');
    // Optional: whatever happens here, the step can go on.
    try { await changeProfilePhoto(account.id, false); } catch (e) { setError(e instanceof Error ? e.message : 'Your photo could not be changed.'); } finally { setBusy(false); }
  }
  const next = () => { if (ready) dispatch({ type: 'next' }); };
  return <StepFrame step="name" title="First, what should we call you?" detail="This is how you'll appear in clubs and rooms."
    footer={<Button title="Continue" disabled={!ready} onPress={next} style={{ minHeight: 54, borderRadius: 16 }} />}>
    <View style={{ gap: 20 }}>
      <Touch label={title} hint={detail} disabled={busy || offline} onPress={() => void choose()}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <View>
            <Avatar name={name} size={84} userId={account?.id} />
            <View style={{ position: 'absolute', right: -2, bottom: -2, width: 28, height: 28, borderRadius: 14, borderWidth: 3, borderColor: colors.background, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" size={12} color={colors.onAccent} /></View>
          </View>
          <View style={{ flex: 1, gap: 1 }}>
            <Txt style={{ fontSize: 17, fontFamily: fonts.bold }}>{title}</Txt>
            <Txt variant="muted" style={{ fontSize: 15 }}>{detail}</Txt>
          </View>
        </View>
      </Touch>
      {!!error && <Notice error>{error}</Notice>}
      <Field label="Full name" placeholder="Your name" value={name} maxLength={NAME_MAX} autoCapitalize="words" autoComplete="name" textContentType="name" returnKeyType="next" onSubmitEditing={next} onChangeText={value => dispatch({ type: 'name', name: value })} />
    </View>
  </StepFrame>;
}
