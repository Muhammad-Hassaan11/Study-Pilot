import { View } from 'react-native';
import { Card, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function WeekRing({
  activeDays,
  goal = 3,
}: {
  activeDays: boolean[];
  goal?: number;
}) {
  const { colors } = useStudyTheme();
  const activeCount = activeDays.filter(Boolean).length;
  return (
    <Card style={{ padding: 18, gap: 16, backgroundColor: colors.mint }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="small">This week</Txt>
          <Txt variant="section" style={{ fontSize: 30, lineHeight: 34 }}>
            {activeCount} of {goal}
          </Txt>
          <Txt variant="muted">active days</Txt>
        </View>
        <View
          style={{
            width: 72,
            height: 72,
            borderRadius: 36,
            borderWidth: 4,
            borderColor: colors.success,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="smile" size={30} color={colors.success} />
        </View>
        <View style={{ width: 80, paddingLeft: 6 }}>
          <Txt variant="section" style={{ fontSize: 15, lineHeight: 20, color: colors.success }}>
            A calmer, brighter you.
          </Txt>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {DAYS.map((day, i) => {
          const on = activeDays[i];
          return (
            <View key={day} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <View
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  borderWidth: 2,
                  borderColor: colors.success,
                  backgroundColor: on ? colors.success : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {on && <Icon name="check" size={12} color={colors.onAccent} />}
              </View>
              <Txt variant="small">{day}</Txt>
            </View>
          );
        })}
      </View>
    </Card>
  );
}
