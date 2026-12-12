// Classroom: one home for everything about classes (owner request 2026-12-10). It replaces the separate
// Study and Plan rows in More. The screens it opens are unchanged: Courses, Timetable, Deadlines,
// Exam Datesheet, Study Notes and Focus.
import { useMemo } from 'react';
import { View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Card, Row, Screen, Touch, Txt } from '@/components/ui';
import { CapLogo, Icon, type IconName } from '@/components/icon';
import { useFoundation } from '@/features/foundation/provider';
import { useCourses } from '@/features/courses/provider';
import { usePlanner } from '@/features/planner/provider';
import { usePlannerClock } from '@/features/planner/clock';
import { activePlanner } from '@/features/planner/active-planner';
import { deadlineDate, summary } from '@/features/planner/model';
import { addDays } from '@/features/planner/time';
import { useStudy } from '@/features/study/provider';
import { NextClassCard } from '@/features/study/overview';
import { useStudyTheme } from '@/theme/provider';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export default function Classroom() {
  const { colors } = useStudyTheme();
  const { profile } = useFoundation(), { data: academic } = useCourses(), planner = usePlanner(), study = useStudy();
  const now = usePlannerClock(), zone = profile?.timezone || 'UTC';
  const active = useMemo(() => activePlanner(planner.data, academic.courses), [planner.data, academic.courses]);
  const info = useMemo(() => summary(active, now, zone), [active, now, zone]);
  const week = info.upcoming.filter(d => deadlineDate(d, zone) <= addDays(info.today, 6));
  const exams = info.upcoming.filter(d => d.type === 'Exam');
  const nextExam = exams[0];
  const next = info.next, course = academic.courses.find(c => c.id === next?.courseId);
  const focusMinutes = Math.floor(study.summary.seconds / 60);
  const courseCount = academic.courses.length;

  const tiles: [IconName, string, string, Href][] = [
    ['book', 'Courses', courseCount ? plural(courseCount, 'course') : 'Add your courses', '/courses'],
    ['calendar', 'Timetable', next ? 'Your week of classes' : 'Set up your week', '/timetable'],
    ['check', 'Deadlines', week.length ? `${week.length} this week` : 'Nothing due soon', '/deadlines'],
    ['cap', 'Exams', nextExam ? nextExam.title : 'No upcoming exams', '/exams'],
    ['document', 'Notes', 'Lecture material', '/notes'],
    ['target', 'Focus', focusMinutes ? `${focusMinutes} min today` : 'Start a session', '/focus'],
  ];

  return <Screen tab="Classroom" decorated={false}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 }}>
      <Touch label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/workspace'))} style={{ width: 44, alignItems: 'flex-start' }}><Icon name="back" size={22} /></Touch>
      <View style={{ flex: 1 }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><CapLogo size={28} /><Txt variant="brand" style={{ fontSize: 18 }}>Kaivo</Txt></View>
    </View>
    <View style={{ gap: 4, marginBottom: 18 }}>
      <Txt variant="title" accessibilityRole="header" style={{ fontSize: 34, lineHeight: 40 }}>Classroom</Txt>
      <Txt variant="muted" style={{ fontSize: 15 }}>Classes, deadlines and exams, all in one place.</Txt>
    </View>

    <View style={{ gap: 16 }}>
      {next
        ? <NextClassCard next={next} name={course?.name ?? 'Class'} code={course?.code ?? ''} now={now} zone={zone} />
        : <Card style={{ padding: 18, gap: 4 }}><Txt variant="section">No more classes today</Txt><Txt variant="muted">Enjoy the free time, or plan ahead below.</Txt></Card>}

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Stat icon="calendar" value={String(week.length)} label="Due this week" />
        <Stat icon="check" value={nextExam ? deadlineDate(nextExam, zone).slice(5).split('-').reverse().join('/') : '—'} label="Next exam" />
        <Stat icon="clock" value={`${focusMinutes}m`} label="Focus today" />
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {tiles.map(([icon, title, hint, href]) => <Touch key={title} label={`${title}, ${hint}`} onPress={() => router.push(href)} style={{ width: '31.5%' }}>
          <Card style={{ padding: 12, gap: 10, minHeight: 124 }}>
            <View style={{ width: 38, height: 38, borderRadius: 11, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={21} /></View>
            <View style={{ gap: 2 }}>
              <Txt variant="section" numberOfLines={1} style={{ fontSize: 15.5 }}>{title}</Txt>
              <Txt variant="small" numberOfLines={2} style={{ fontSize: 12 }}>{hint}</Txt>
            </View>
          </Card>
        </Touch>)}
      </View>

      <Card><Row icon="cap" title="University LMS" onPress={() => router.push('/lms' as never)} last /></Card>
    </View>
  </Screen>;
}

function Stat({ icon, value, label }: { icon: IconName; value: string; label: string }) {
  return <Card style={{ flex: 1, paddingVertical: 12, paddingHorizontal: 12, gap: 4 }}>
    <Icon name={icon} size={22} />
    <Txt variant="section" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 22 }}>{value}</Txt>
    <Txt variant="small" numberOfLines={1} style={{ fontSize: 11.5 }}>{label}</Txt>
  </Card>;
}
