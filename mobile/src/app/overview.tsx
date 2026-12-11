// Overview (spec 028): header → greeting → next class ticket → Ask Kaivo → Keep an eye on → Later this week
// → Achievements → Your life. Sections with no data are hidden. Sections live in src/features/overview/.
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router } from 'expo-router';
import { Avatar, Screen, Touch, Txt } from '@/components/ui';
import { CapLogo, Icon } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
import { useFoundation } from '@/features/foundation/provider';
import { useCourses } from '@/features/courses/provider';
import { usePlanner } from '@/features/planner/provider';
import { usePlannerClock } from '@/features/planner/clock';
import { PlannerNotice } from '@/features/planner/components';
import { activePlanner } from '@/features/planner/active-planner';
import { occurrences } from '@/features/planner/model';
import { addDays, localParts } from '@/features/planner/time';
import { useClubs } from '@/features/clubs/provider';
import type { ClubEvent } from '@/features/clubs/model';
import { useNotifications } from '@/features/rooms/notifications';
import { OverviewOfflineStatus } from '@/features/study/offline-status';
import { greeting, keepAnEye, laterThisWeek, nextClass } from '@/features/overview/select';
import { NoTimetable, Ticket } from '@/features/overview/ticket';
import { AskBar } from '@/features/overview/ask-bar';
import { KeepAnEye } from '@/features/overview/keep-an-eye';
import { LaterWeek } from '@/features/overview/later-week';
import { AchievementsCard } from '@/features/overview/achievements-card';
import { UnlockToast } from '@/features/achievements/unlock-toast';
import { YourLife } from '@/features/overview/your-life';
import { useScreenReady } from '@/lib/perf';

export default function Overview() {
  const notifications = useNotifications();
  const unread = notifications.items.filter(item => !item.read).length;
  const { profile, account, visit } = useFoundation(), { colors } = useStudyTheme(), { data: academic } = useCourses(),
    planner = usePlanner(), clubs = useClubs();
  useScreenReady('overview', planner.ready);
  const now = usePlannerClock(), zone = profile?.timezone || 'UTC';
  useEffect(() => { visit('overview'); }, [visit]);

  // Plain expressions: the React Compiler memoizes them. Next class looks up to 60 days ahead (bounded; recomputed only when the day changes).
  const active = activePlanner(planner.data, academic.courses);
  const today = localParts(now, zone).date;
  const upcoming = occurrences(active, today, addDays(today, 60), zone);
  const next = nextClass(upcoming, now, zone);
  const course = (id: string | null | undefined) => academic.courses.find(c => c.id === id);
  const courseName = (id: string | null | undefined) => course(id)?.name ?? '';
  const deadlines = planner.data.deadlines;
  const clubEvents = clubs.clubs.map(c => c.nextEvent).filter((e): e is ClubEvent => !!e);
  const clubName = (e: ClubEvent) => clubs.clubs.find(c => c.id === e.club)?.name ?? '';
  const eye = keepAnEye({ deadlines: deadlines.filter(d => d.type !== 'Exam'), exams: deadlines.filter(d => d.type === 'Exam'), clubEvents, now, zone });
  const shown = new Set([eye.exam?.deadline.id, eye.dueTonight?.id].filter((id): id is string => !!id));
  const later = laterThisWeek(deadlines, now, zone, shown);
  const name = profile?.name.trim().split(/\s+/)[0];
  const nextCourse = course(next?.occurrence.courseId);

  return (
    <Screen tab="Overview" footer={<OverviewOfflineStatus footer />} overlay={<UnlockToast />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 }}>
        <CapLogo size={36} /><Txt variant="brand" numberOfLines={1} style={{ flex: 1, fontSize: 20 }}>Kaivo</Txt>
        <Touch label={`Notifications, ${unread} unread`} onPress={() => router.push('/notifications')} style={{ minHeight: 48, alignItems: 'center' }}><Icon name="bell" size={22} />{unread > 0 && <View style={{ position: 'absolute', top: 8, right: 8, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.danger }} />}</Touch>
        <Touch label="Open profile" onPress={() => router.push('/profile')} style={{ minHeight: 48 }}><Avatar name={profile?.name ?? ''} size={36} userId={account?.id} /></Touch>
      </View>
      <Txt variant="title" accessibilityRole="header" numberOfLines={2} style={{ fontSize: 26, marginBottom: 14 }}>
        {greeting(now, zone)}{name ? <>, <Txt variant="title" style={{ fontSize: 26, color: colors.focus }}>{name}</Txt></> : null}.
      </Txt>

      <View style={{ gap: 18 }}>
        <OverviewOfflineStatus />
        <PlannerNotice />
        {planner.loading && <ActivityIndicator />}
        {planner.ready && (next
          ? <Ticket next={next} name={nextCourse?.name || 'Scheduled class'} code={nextCourse?.code ?? ''} zone={zone} />
          : <NoTimetable hasSeries={active.series.length > 0} />)}
        <AskBar />
        {planner.ready && <KeepAnEye data={eye} now={now} zone={zone} courseName={courseName} clubName={clubName} />}
        {planner.ready && <LaterWeek items={later} now={now} zone={zone} courseName={courseName} />}
        <AchievementsCard />
        <YourLife now={now} zone={zone} />
      </View>
    </Screen>
  );
}
