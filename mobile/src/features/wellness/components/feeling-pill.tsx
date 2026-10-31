import { View } from 'react-native';
import { Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
import type { Feeling } from '../model';

const LABELS: Record<Feeling, { label: string; glyph: string }> = {
  great: { label: 'Great', glyph: '😄' },
  good: { label: 'Good', glyph: '🙂' },
  okay: { label: 'Okay', glyph: '😐' },
  low: { label: 'Low', glyph: '🙁' },
  tired: { label: 'Tired', glyph: '😔' },
};

export function FeelingPill({
  feeling,
  selected,
  onPress,
}: {
  feeling: Feeling;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useStudyTheme();
  const bg = {
    great: colors.feelingGreatBg,
    good: colors.feelingGoodBg,
    okay: colors.feelingOkayBg,
    low: colors.feelingLowBg,
    tired: colors.feelingTiredBg,
  }[feeling];
  const info = LABELS[feeling];
  return (
    <Touch
      label={`${info.label}${selected ? ', selected' : ''}`}
      onPress={onPress}
      selected={selected}
      style={{ alignItems: 'center', gap: 6, flex: 1 }}
    >
      <View
        style={{
          width: selected ? 64 : 56,
          height: selected ? 64 : 56,
          borderRadius: 32,
          backgroundColor: bg,
          borderWidth: selected ? 2 : 0,
          borderColor: colors.accent,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Txt style={{ fontSize: 28 }}>{info.glyph}</Txt>
        {selected && (
          <View
            style={{
              position: 'absolute',
              top: -2,
              right: -2,
              width: 20,
              height: 20,
              borderRadius: 10,
              backgroundColor: colors.success,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name="check" size={12} color={colors.onAccent} />
          </View>
        )}
      </View>
      <Txt variant="small">{info.label}</Txt>
    </Touch>
  );
}
