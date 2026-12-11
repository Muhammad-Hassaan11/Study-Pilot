// "Later this week" (spec 028 REQ-OV-050..053). Day column comes from effectiveDay (00:00 counts as the night before).
import { View } from 'react-native';
import { router } from 'expo-router';
import { Touch, Txt } from '@/components/ui';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { SectionHead } from '@/features/study/overview';
import { dateLabel } from '@/features/planner/time';
import { dueLabel, effectiveDay, type LaterItem } from './select';

export function LaterWeek({ items, now, zone, courseName }: { items: LaterItem[]; now: number; zone: string; courseName: (id: string) => string }) {
  const { colors } = useStudyTheme();
  if (!items.length) return null;
  const tone = { danger: colors.danger, amber: colors.amber, focus: colors.focus };
  return <View style={{ gap: 10 }}>
    <SectionHead title="Later this week" action="Deadlines" onPress={() => router.navigate('/deadlines')} />
    {items.map(({ deadline: d, daysLeft, tone: t }) => {
      const day = effectiveDay(d, zone), c = tone[t], label = dueLabel(d, zone, now);
      const detail = [d.location?.trim() || courseName(d.courseId), label.split(' · ').slice(1).join(' · ')].filter(Boolean).join(' · ');
      const left = `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`;
      return <Touch key={d.id} label={`${d.title}, ${label}, ${left} left`} onPress={() => router.push({ pathname: '/deadline-editor', params: { id: d.id } })} style={{ borderRadius: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'stretch', gap: 12 }}>
          <View style={{ width: 44, alignItems: 'center', paddingTop: 4 }}>
            <Txt style={{ fontSize: 10, letterSpacing: 1, fontFamily: fonts.bold, color: colors.secondary }}>{dateLabel(day, { weekday: 'short' }).toUpperCase()}</Txt>
            <Txt style={{ fontSize: 20, fontFamily: fonts.display }}>{Number(day.slice(8))}</Txt>
          </View>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 16, paddingVertical: 11, paddingHorizontal: 13, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderLeftWidth: 5, borderLeftColor: c }}>
            <View style={{ flex: 1 }}>
              <Txt numberOfLines={1} style={{ fontSize: 14, fontFamily: fonts.semibold }}>{d.title}</Txt>
              <Txt variant="small" numberOfLines={1} style={{ fontSize: 11.5 }}>{detail}</Txt>
            </View>
            <Txt style={{ fontSize: 11, fontFamily: fonts.bold, color: t === 'amber' ? colors.ink : c }}>{left}</Txt>
          </View>
        </View>
      </Touch>;
    })}
  </View>;
}
