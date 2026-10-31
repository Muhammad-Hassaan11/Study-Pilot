import { View } from 'react-native';
import { Card, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
import type { CatalogEntry } from '../catalog';

export function SelectedChips({
  selected,
  onRemove,
  readOnly = false,
}: {
  selected: CatalogEntry[];
  onRemove?: (id: string) => void;
  readOnly?: boolean;
}) {
  const { colors } = useStudyTheme();
  return (
    <Card style={{ padding: 16, gap: 12 }}>
      <Txt variant="section">
        Selected · <Txt style={{ color: colors.success }}>{selected.length} exercises</Txt>
      </Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {selected.length === 0 && (
          <Txt variant="muted">Tap the exercises you did above.</Txt>
        )}
        {selected.map((entry) => (
          <View
            key={entry.id}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingVertical: 8,
              paddingHorizontal: 12,
              borderRadius: 999,
              backgroundColor: colors.tileMutedBg,
            }}
          >
            <Txt variant="small" style={{ color: colors.tileMutedFg }}>
              {entry.name}
            </Txt>
            {!readOnly && onRemove && (
              <Touch
                label={`Remove ${entry.name}`}
                onPress={() => onRemove(entry.id)}
                style={{ padding: 2 }}
              >
                <Icon name="close" size={14} color={colors.tileMutedFg} />
              </Touch>
            )}
            {readOnly && <Icon name="check" size={14} color={colors.success} />}
          </View>
        ))}
      </View>
    </Card>
  );
}
