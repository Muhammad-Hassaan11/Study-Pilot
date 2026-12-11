// "Your life" 2x2 (spec 028 REQ-OV-070..072). Each line is an action prompt or a real fact; never an invented number.
import { View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Touch, Txt } from '@/components/ui';
import { Icon, type IconName } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { SectionHead } from '@/features/study/overview';
import { useJournalPassive } from '@/features/journal/provider';
import { useCareerPassive } from '@/features/career/provider';
import { dateLabel, localParts } from '@/features/planner/time';
import type { CareerApplication } from '@/features/career/model';

// Upcoming, uncompleted next steps on Interview-stage applications within a week: "1 interview Fri".
function interviewLine(apps: CareerApplication[], now: number, zone: string) {
  const times = apps.filter(a => !a.archived && !a.draft && a.status === 'Interview' && a.nextStep && !a.nextStep.complete)
    .map(a => Date.parse(a.nextStep!.at)).filter(t => Number.isFinite(t) && t >= now && t < now + 7 * 86400000).sort((a, b) => a - b);
  if (!times.length) return '';
  const day = dateLabel(localParts(times[0], zone).date, { weekday: 'short' });
  return `${times.length} interview${times.length === 1 ? '' : 's'} ${localParts(times[0], zone).date === localParts(now, zone).date ? 'today' : day}`;
}

export function YourLife({ now, zone }: { now: number; zone: string }) {
  const { colors } = useStudyTheme();
  const journal = useJournalPassive(), career = useCareerPassive();
  const today = localParts(now, zone).date;
  const wroteToday = !!journal?.entries.some(e => !e.draft && e.date === today);
  const tiles: { name: string; icon: IconName; line: string; href: Href; bg: string }[] = [
    { name: 'Hisaab', icon: 'wallet', line: "Log today's spend", href: '/hisaab', bg: colors.goldSoft },
    { name: 'Activities', icon: 'chart', line: 'Evening run?', href: '/activities', bg: colors.mint },
    { name: 'Journal', icon: 'book', line: wroteToday ? 'Written today ✓' : 'How was today?', href: '/journal', bg: colors.muted },
    { name: 'Career', icon: 'briefcase', line: (career ? interviewLine(career.applications, now, zone) : '') || 'Track an application', href: '/career', bg: colors.muted },
  ];
  return <View style={{ gap: 10 }}>
    <SectionHead title="Your life" action="More" onPress={() => router.navigate('/workspace')} />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {tiles.map(t => <Touch key={t.name} label={`${t.name}, ${t.line}`} onPress={() => router.push(t.href)} style={{ flexBasis: '47%', flexGrow: 1, borderRadius: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 13, borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
          <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}><Icon name={t.icon} size={18} /></View>
          <View style={{ flex: 1 }}>
            <Txt numberOfLines={1} style={{ fontSize: 13.5, fontFamily: fonts.semibold }}>{t.name}</Txt>
            <Txt variant="small" numberOfLines={2} style={{ fontSize: 11.5 }}>{t.line}</Txt>
          </View>
        </View>
      </Touch>)}
    </View>
  </View>;
}
