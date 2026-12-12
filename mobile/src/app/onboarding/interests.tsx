import { useWindowDimensions, View } from 'react-native';
import { Button, Touch, Txt } from '@/components/ui';
import { useSteps } from '@/features/onboarding/provider';
import { Pictogram, StepFrame, Tick } from '@/features/onboarding/ui';
import { configFor, topics } from '@/features/role/config';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';

export default function InterestsStep() {
  const { draft, dispatch } = useSteps(), { colors } = useStudyTheme(), { fontScale } = useWindowDimensions();
  const count = draft.interests.length, on = (id: string) => draft.interests.includes(id), tick = (id: string) => dispatch({ type: 'tick', id });
  const group = (title: string, top: number) => <Txt accessibilityRole="header" variant="muted" style={{ fontSize: 13.5, letterSpacing: 1.3, fontFamily: fonts.bold, marginTop: top, marginBottom: 8 }}>{title}</Txt>;
  return <StepFrame step="interests" title="What are you into?" detail="Tick everything that fits."
    footer={<Button title="Finish" disabled={!count} onPress={() => dispatch({ type: 'next' })} style={{ minHeight: 54, borderRadius: 16 }} />}>
    {group('IN KAIVO', 0)}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {configFor(draft.role).boxes.map(b => <Touch key={b.id} role="checkbox" checked={on(b.id)} label={`${b.title}. ${b.detail}`} onPress={() => tick(b.id)}
        style={{ flexBasis: fontScale > 1.3 ? '100%' : '46%', flexGrow: 1, minHeight: 96, borderRadius: 18, borderWidth: 1.5, borderColor: on(b.id) ? colors.focus : colors.border, backgroundColor: on(b.id) ? colors.mint + '59' : colors.surface, padding: 12 }}>
        <View style={{ flex: 1, justifyContent: 'space-between', gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Pictogram size={24}>{b.emoji}</Pictogram><Tick on={on(b.id)} size={22} /></View>
          <View><Txt style={{ fontSize: 16, lineHeight: 19.5, fontFamily: fonts.bold }}>{b.title}</Txt><Txt variant="muted" style={{ fontSize: 13.5 }}>{b.detail}</Txt></View>
        </View>
      </Touch>)}
    </View>
    {group('TOPICS YOU LIKE', 18)}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {topics.map(t => <Touch key={t.id} role="checkbox" checked={on(t.id)} label={t.title} onPress={() => tick(t.id)}
        style={{ borderRadius: 999, borderWidth: 1.5, borderColor: on(t.id) ? colors.mintStrong : colors.border, backgroundColor: on(t.id) ? colors.mint : colors.surface, paddingHorizontal: 13, paddingVertical: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Tick on={on(t.id)} size={16} /><Pictogram size={14}>{t.emoji}</Pictogram><Txt style={{ fontSize: 15.5, fontFamily: fonts.semibold }}>{t.title}</Txt></View>
      </Touch>)}
    </View>
    <Txt variant="muted" accessibilityLiveRegion="polite" style={{ fontSize: 14.5, textAlign: 'center', marginTop: 12 }}>{count ? `${count} selected` : 'Pick at least 1'}</Txt>
  </StepFrame>;
}
