import { View } from 'react-native';
import { Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
import type { CatalogEntry } from '../catalog';
import { ExerciseIcon } from '../icons';

export function ExerciseTile({
  entry,
  selected,
  onToggle,
}: {
  entry: CatalogEntry;
  selected: boolean;
  onToggle: () => void;
}) {
  const { colors } = useStudyTheme();
  return (
    <Touch
      label={`${entry.name}${selected ? ', selected' : ''}`}
      onPress={onToggle}
      selected={selected}
      style={{ width: '23%', alignItems: 'center', gap: 6 }}
    >
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: 36,
          backgroundColor: selected ? colors.tileSelectedBg : colors.tileMutedBg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ExerciseIcon
          iconKey={entry.iconKey}
          size={36}
          color={selected ? colors.tileSelectedFg : colors.tileMutedFg}
        />
        {selected && (
          <View
            style={{
              position: 'absolute',
              top: -2,
              right: -2,
              width: 22,
              height: 22,
              borderRadius: 11,
              backgroundColor: colors.success,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name="check" size={14} color={colors.onAccent} />
          </View>
        )}
      </View>
      <Txt variant="small" style={{ textAlign: 'center' }} numberOfLines={2}>
        {entry.name}
      </Txt>
    </Touch>
  );
}
