import { View } from 'react-native';
import { useStudyTheme } from '@/theme/provider';

/** Seven small bars, Monday first. days is indexed by weekday, Sunday first, in metres. */
export function WeekBars({ days, today, height }: { days: number[]; today: number; height: number }) {
  const { colors } = useStudyTheme(), order = [1, 2, 3, 4, 5, 6, 0], most = Math.max(1, ...days);
  return <View accessible={false} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height }}>
    {order.map(day => <View key={day} style={{ width: Math.round(height / 3.6), height: days[day] ? Math.max(8, Math.round(days[day] / most * height)) : 5, borderRadius: 4, backgroundColor: !days[day] ? colors.border : day === today ? colors.success : colors.mintStrong }} />)}
  </View>;
}
