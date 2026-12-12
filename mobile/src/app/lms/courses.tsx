import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Card, Screen, Touch, Txt } from '@/components/ui';
import { ClassRow } from '@/features/lms/class-card';
import { DemoMenu } from '@/features/lms/home-menu';
import { useLms } from '@/features/lms/provider';
import type { LmsItem } from '@/features/lms/types';
import { CardList, HomeFailed, LmsRow, MainButton, PageTitle, Placeholder, Section, useStacked } from '@/features/lms/ui';
import { useRead } from '@/features/lms/use-read';
import { courseTitle, dueNext, dueText, filterCourses, itemHref, spoken, type CourseFilter } from '@/features/lms/view';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';

const CHIPS_ABOVE = 5;
const EMPTY: Record<CourseFilter, string> = { all: 'You have no courses yet.', week: 'Nothing is due this week.', labs: 'You have no labs.' };

export default function LmsCourses() {
  const { zone, source } = useLms();
  const { result, now, reload } = useRead('courses', async (source) => {
    const [courses, room] = await Promise.all([source.courses('learn'), source.classroom.state()]);
    const open = await Promise.all(courses.filter((c) => c.dueCount > 0).map((c) => source.course(c.id, 'learn')));
    return { courses, room, items: open.flatMap((c) => c.weeks.flatMap((w) => w.items)) };
  });
  const [chosen, setChosen] = useState<CourseFilter>('all');
  if (result.state === 'loading') return <Placeholder label="Opening your courses" back={false} cards={[2, 5]} />;
  if (result.state === 'failed') return <HomeFailed title="Your courses could not be opened" retry={reload} trailing={<DemoMenu />} />;

  const { courses, items, room } = result.value;
  const next = dueNext(items, now), course = next && courses.find((c) => c.id === next.courseId);
  const chips = courses.length > CHIPS_ABOVE, filter = chips ? chosen : 'all', shown = filterCourses(courses, filter, now, zone);
  return <Screen decorated={false} onRefresh={source?.classroom.refresh.bind(source.classroom)}>
    <PageTitle title="Your courses" trailing={<DemoMenu />} />
    <DueNext item={next} course={course ? courseTitle(course) : ''} now={now} zone={zone} />
    <ClassRow room={room} />
    <Section title="My courses">
      {chips && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Chip title={`All ${courses.length}`} selected={filter === 'all'} onPress={() => setChosen('all')} />
        <Chip title="Due this week" selected={filter === 'week'} onPress={() => setChosen('week')} />
        <Chip title="Labs" selected={filter === 'labs'} onPress={() => setChosen('labs')} />
      </View>}
      {shown.length === 0 ? <Txt variant="muted" style={{ fontSize: 15, paddingVertical: 8 }}>{EMPTY[filter]}</Txt>
        : <CardList>{shown.map((c) => <LmsRow key={c.id} title={courseTitle(c)} detail={c.teacher}
          status={c.dueCount ? { kind: 'text', text: `${c.dueCount} due`, urgent: false } : { kind: 'done' }}
          label={`${spoken(courseTitle(c))}, ${c.teacher}, ${c.dueCount ? `${c.dueCount} due` : 'nothing due'}.`}
          onPress={() => router.push(`/lms/course/${encodeURIComponent(c.id)}` as never)} />)}</CardList>}
    </Section>
  </Screen>;
}

function DueNext({ item, course, now, zone }: { item: LmsItem | null; course: string; now: number; zone: string }) {
  const { colors } = useStudyTheme(), stacked = useStacked();
  const title = item ? item.title : 'Nothing is due';
  const detail = item?.due != null ? `${course} · ${dueText(item.due, now, zone)}` : 'New work will show here.';
  return <Card style={{ borderRadius: 18, padding: 18, marginTop: 18 }}>
    <View accessible accessibilityLabel={item ? `Due next: ${title}, ${spoken(detail)}.` : `${title}. ${detail}`} style={{ gap: 4 }}>
      {item && <Txt style={{ fontSize: 13, fontFamily: fonts.semibold, color: colors.focus }}>Due next</Txt>}
      <Txt variant="section" style={{ fontSize: stacked ? 17 : 20 }}>{title}</Txt>
      <Txt variant="muted" style={{ fontSize: 13.5 }}>{detail}</Txt>
    </View>
    {item && <View style={{ marginTop: 16 }}><MainButton title="Open" label={`Open ${item.title}`} onPress={() => router.push(itemHref(item) as never)} /></View>}
  </Card>;
}

function Chip({ title, selected, onPress }: { title: string; selected: boolean; onPress: () => void }) {
  const { colors } = useStudyTheme();
  return <Touch label={title} selected={selected} onPress={onPress}
    style={{ borderRadius: 22, paddingHorizontal: 14, borderWidth: 1, borderColor: selected ? colors.focus : colors.border, backgroundColor: selected ? colors.mint : colors.surface }}>
    <Txt style={{ fontSize: 13.5, fontFamily: fonts.semibold }}>{title}</Txt>
  </Touch>;
}
