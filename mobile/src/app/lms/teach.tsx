import { View } from 'react-native';
import { router } from 'expo-router';
import { Screen, Txt } from '@/components/ui';
import { ClassCode } from '@/features/lms/class-card';
import { DemoMenu } from '@/features/lms/home-menu';
import { useLms } from '@/features/lms/provider';
import { draftRow, publishedRow } from '@/features/lms/teach';
import type { LmsDraft } from '@/features/lms/types';
import { CardList, HomeFailed, LmsRow, PageTitle, Placeholder, Section, typeIcon } from '@/features/lms/ui';
import { useRead } from '@/features/lms/use-read';

const NEW: { type: LmsDraft['type']; title: string; detail: string; href: string }[] = [
  { type: 'assignment', title: 'Assignment', detail: 'Students upload their work', href: '/lms/create?type=assignment' },
  { type: 'quiz', title: 'Quiz', detail: 'Questions with a time limit', href: '/lms/create-quiz' },
  { type: 'project', title: 'Project', detail: 'Work for one group or everyone', href: '/lms/create?type=project' },
];

// `navigate`, not `push`: a fast second tap must not open a second form of the same draft.
export default function LmsTeach() {
  const { zone, source } = useLms();
  const { result, now, reload } = useRead('teach', async (source) => {
    const [courses, drafts, items, room] = await Promise.all([source.courses('teach'), source.drafts(), source.recent(), source.classroom.state()]);
    return { courses, drafts, items, room };
  });
  if (result.state === 'loading') return <Placeholder label="Opening your page" back={false} cards={[3, 3]} />;
  if (result.state === 'failed') return <HomeFailed title="Your page could not be opened" retry={reload} trailing={<DemoMenu />} />;

  const { courses, drafts, items, room } = result.value, course = (id: string) => courses.find((c) => c.id === id);
  return <Screen decorated={false} onRefresh={source?.classroom.refresh.bind(source.classroom)}>
    <PageTitle title="What do you want to create?" trailing={<DemoMenu />} />
    <View style={{ marginTop: 18 }}><CardList>{NEW.map((n) => <LmsRow key={n.type} icon={typeIcon[n.type]} title={n.title} detail={n.detail} status={{ kind: 'go' }}
      label={`New ${n.type}. ${n.detail}.`} onPress={() => router.navigate(n.href as never)} />)}</CardList></View>
    <ClassCode room={room} />
    {drafts.length > 0 && <Section title="Drafts"><CardList>{drafts.map((d) => {
      const { status, ...row } = draftRow(d, course(d.courseId));
      return <LmsRow key={d.id} {...row} status={{ kind: 'text', text: status, urgent: false }}
        onPress={() => router.navigate(`/lms/${d.type === 'quiz' ? 'create-quiz' : 'create'}?draft=${encodeURIComponent(d.id)}` as never)} />;
    })}</CardList></Section>}
    <Section title="Published">
      {items.length === 0 ? <Txt variant="muted" style={{ fontSize: 15, paddingVertical: 8 }}>What you publish shows here.</Txt> : <CardList>{items.map((i) => {
        const { status, ...row } = publishedRow(i, course(i.courseId), now, zone);
        return <LmsRow key={i.id} {...row} status={{ kind: 'text', text: status, urgent: false }} onPress={() => router.navigate(`/lms/published/${encodeURIComponent(i.id)}` as never)} />;
      })}</CardList>}
      <Txt variant="muted" style={{ fontSize: 13.5 }}>Checking submissions and grading stay on the LMS website.</Txt>
    </Section>
  </Screen>;
}
