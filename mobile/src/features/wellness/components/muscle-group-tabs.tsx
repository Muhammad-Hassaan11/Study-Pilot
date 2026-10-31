import { ScrollView, View } from 'react-native';
import { Touch, Txt } from '@/components/ui';
import { useStudyTheme } from '@/theme/provider';
import { MUSCLE_GROUPS, type MuscleGroup } from '../catalog';
import { GroupIcon } from '../icons';

export function MuscleGroupTabs({
  active,
  onChange,
}: {
  active: MuscleGroup;
  onChange: (group: MuscleGroup) => void;
}) {
  const { colors } = useStudyTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 10, paddingVertical: 6 }}
    >
      {MUSCLE_GROUPS.map((group) => {
        const selected = group.id === active;
        return (
          <Touch
            key={group.id}
            label={`${group.label} exercises`}
            selected={selected}
            onPress={() => onChange(group.id)}
            style={{
              paddingVertical: 12,
              paddingHorizontal: 14,
              borderRadius: 14,
              alignItems: 'center',
              minWidth: 72,
              gap: 6,
              backgroundColor: selected ? colors.tileSelectedBg : colors.tileMutedBg,
            }}
          >
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <GroupIcon
                group={group.id}
                size={24}
                color={selected ? colors.tileSelectedFg : colors.tileMutedFg}
              />
            </View>
            <Txt
              variant="small"
              style={{ color: selected ? colors.tileSelectedFg : colors.tileMutedFg }}
            >
              {group.label}
            </Txt>
          </Touch>
        );
      })}
    </ScrollView>
  );
}

