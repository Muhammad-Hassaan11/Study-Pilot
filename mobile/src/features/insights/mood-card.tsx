import { View } from 'react-native';
import { Card, Txt } from '@/components/ui';
import { useStudyTheme } from '@/theme/provider';
import { addDays, monday } from '../planner/time';
import type { WeekMood } from './mood';

const HEIGHT = 56;
const short = (date: string) => new Date(date + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** Six weekly bars (taller = more upbeat words). Weekly only, never per entry; hidden until there is a week of data. */
export function MoodCard({ weeks, today }: { weeks: WeekMood[]; today: string }) {
  const { colors } = useStudyTheme();
  if (!weeks.length) return null;
  const current = monday(today);
  const slots = Array.from({ length: 6 }, (_, i) => addDays(current, -7 * (5 - i)));
  const byWeek = new Map(weeks.map((w) => [w.weekStart, w]));
  const summary = weeks.map((w) => `week of ${short(w.weekStart)}: ${w.mean > 0.15 ? 'upbeat' : w.mean < -0.15 ? 'heavier' : 'mixed'}`).join(', ');
  return (
    <Card style={{ padding: 14, gap: 10 }}>
      <Txt variant="label">Your week, in words</Txt>
      <View accessible accessibilityLabel={`Weekly trend from your entries. ${summary}`} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: HEIGHT + 18 }}>
        {slots.map((start) => {
          const w = byWeek.get(start);
          const h = w ? 8 + Math.round(((w.mean + 1) / 2) * (HEIGHT - 8)) : 4;
          return (
            <View key={start} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>
              <View style={{ width: '70%', height: h, borderRadius: 6, backgroundColor: w ? colors.mintStrong : colors.border }} />
              <Txt variant="small" numberOfLines={1} style={{ fontSize: 10 }}>{short(start)}</Txt>
            </View>
          );
        })}
      </View>
      <Txt variant="small" style={{ fontSize: 12 }}>Based on words in your entries. Just a reflection, not a diagnosis.</Txt>
    </Card>
  );
}
