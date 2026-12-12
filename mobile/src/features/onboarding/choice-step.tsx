import { View } from 'react-native';
import { Button } from '@/components/ui';
import type { Action } from './model';
import { useSteps } from './provider';
import { OptionCard, StepFrame, useAfterTap, useScreenReader } from './ui';

/** A question with one answer. A tap chooses and moves on; with a screen reader on, Continue does. */
export function ChoiceStep({ step, title, detail, options, chosen, choose }: {
  step: 'role' | 'context'; title: string; detail: string; chosen: string | null; choose: (id: string) => Action;
  options: { id: string; emoji: string; title: string; detail: string }[];
}) {
  const { dispatch } = useSteps(), reader = useScreenReader();
  const next = () => dispatch({ type: 'next' }), soon = useAfterTap(next);
  return <StepFrame step={step} title={title} detail={detail} footer={reader && <Button title="Continue" disabled={!chosen} onPress={next} style={{ minHeight: 54, borderRadius: 16 }} />}>
    <View accessibilityRole="radiogroup" accessibilityLabel={title} style={{ gap: 10 }}>
      {options.map(o => <OptionCard key={o.id} emoji={o.emoji} title={o.title} detail={o.detail} on={chosen === o.id} onPress={() => { dispatch(choose(o.id)); if (!reader) soon(); }} />)}
    </View>
  </StepFrame>;
}
