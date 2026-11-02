import { OverviewOfflineStatus } from '@/features/study/offline-status';
import { StudyNotice } from '@/features/study/components';
import { AiBanner, NextClassCard, QuickActions, SectionHead, StatPill, TodayCard, TogetherRow, WeekDeadlines, WellnessRow } from '@/features/study/overview';
import { useStudy } from '@/features/study/provider';
import { ClubNextRow } from '@/features/clubs/components';
import { activePlanner } from '@/features/planner/active-planner';
import { useNotifications } from '@/features/rooms/notifications';
import { useEffect, useMemo } from "react";
import { ActivityIndicator, View } from "react-native";
import { router } from "expo-router";
import { Avatar, Button, Card, Screen, Touch, Txt } from "@/components/ui";
import { CapLogo, Icon } from "@/components/icon";
import { useFoundation } from "@/features/foundation/provider";
import { useCourses } from "@/features/courses/provider";
import { usePlanner } from "@/features/planner/provider";
import { useStudyTheme } from "@/theme/provider";
import { usePlannerClock } from "@/features/planner/clock";
import { DeadlineRow, PlannerNotice } from "@/features/planner/components";
import { deadlineDate, occurrences, summary } from "@/features/planner/model";
import { addDays, localParts } from "@/features/planner/time";
import { useScreenReady } from "@/lib/perf";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : word.endsWith('s') ? 'es' : 's'}`;

export default function Overview() {
  const notifications=useNotifications();
  const unread=notifications.items.filter(item=>!item.read).length;
  const { profile, account, visit } = useFoundation(),
    { colors } = useStudyTheme(),
    { data: academic } = useCourses(),
    planner = usePlanner(),
    study = useStudy();
  useScreenReady("overview", planner.ready);
  const now = usePlannerClock(),
    zone = profile?.timezone || "UTC";
  useEffect(() => {
    visit("overview");
  }, [visit]);
  const active = useMemo(() => activePlanner(planner.data, academic.courses), [planner.data, academic.courses]);
  const info = useMemo(() => summary(active, now, zone), [active, now, zone]);
  // Classes still to come (or in progress) today.
  const today = useMemo(
    () => occurrences(active, info.today, info.today, zone).filter(o => !o.cancelled && !o.issue && o.endAt > now).sort((a, b) => a.startAt - b.startAt),
    [active, info.today, zone, now],
  );
  const week = info.upcoming.filter(d => deadlineDate(d, zone) <= addDays(info.today, 6)).slice(0, 6);
  const dueToday = info.upcoming.filter(d => deadlineDate(d, zone) === info.today).length;
  const next = info.next,
    course = academic.courses.find((c) => c.id === next?.courseId),
    name = profile?.name.trim().split(/\s+/)[0];
  const courseName = (id: string | null) => academic.courses.find(c => c.id === id)?.name || (id ? 'Course unavailable' : 'Personal');
  const hour = Number(localParts(now, zone).time.slice(0, 2));
  const greeting = `Good ${hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 17 ? 'afternoon' : 'evening'}${name ? ', ' + name : ''}`;
  const focusMinutes = Math.floor(study.summary.seconds / 60), goal = study.summary.goal;
  const date = new Date(now).toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: zone,
  });
  return (
    <Screen tab="Overview" footer={<OverviewOfflineStatus footer/>}>
      <View style={{flexDirection:"row",alignItems:"center",gap:8,marginBottom:16}}><CapLogo size={36}/><Txt variant="brand" numberOfLines={1} style={{flex:1,fontSize:20}}>StudyPilot</Txt>
      <Touch label={`Notifications, ${unread} unread`} onPress={()=>router.push('/notifications')} style={{minHeight:48,alignItems:'center'}}><Icon name="bell" size={22}/>{unread>0&&<View style={{position:'absolute',top:8,right:8,width:7,height:7,borderRadius:4,backgroundColor:colors.danger}}/>}</Touch>
      <Touch label="Open profile" onPress={()=>router.push('/profile')} style={{minHeight:48}}><Avatar name={profile?.name??''} size={36} userId={account?.id}/></Touch></View>
      <Txt variant="small" numberOfLines={1} style={{ letterSpacing: 1.5, textTransform: "uppercase", fontSize: 11, marginBottom: 4 }}>{date}</Txt>
      <Txt variant="title" accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ fontSize: 26 }}>{greeting}</Txt>
      <Txt variant="muted" numberOfLines={1} style={{ fontSize: 13, marginTop: 2, marginBottom: 16 }}>
        {planner.ready ? `${plural(today.length, 'class')} and ${plural(dueToday, 'deadline')} left today` : 'A fresh start, at your own pace.'}
      </Txt>
      <View style={{ gap: 16 }}>
        <OverviewOfflineStatus />
        <PlannerNotice />
        {planner.loading && <ActivityIndicator />}
        {planner.ready && (
          <>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <StatPill icon="calendar" value={String(info.classesToday)} label="Classes today" onPress={() => router.navigate({ pathname: "/timetable", params: { date: info.today, course: "" } })} />
              <StatPill icon="document" value={String(info.weekDeadlines.length)} label="Due this week" onPress={() => router.navigate({ pathname: "/deadlines", params: { week: info.week, status: "Pending" } })} />
              <StatPill icon="clock" value={`${focusMinutes}/${goal}m`} label="Focus today" ring={goal ? focusMinutes / goal : 0} onPress={() => router.navigate("/focus")} />
            </View>
            {next ? <NextClassCard next={next} name={course?.name || "Scheduled class"} code={course?.code || ""} now={now} zone={zone} />
              : <Card style={{ padding: 14, gap: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Icon name="calendar" size={18} /><Txt variant="label" numberOfLines={1} style={{ flex: 1, fontSize: 15 }}>No class in the next seven days</Txt></View>
                  <Button title="Add class" secondary onPress={() => router.push("/class-editor")} />
                </Card>}
            <View style={{ gap: 8 }}>
              <SectionHead title="Today" action="Timetable" onPress={() => router.navigate({ pathname: "/timetable", params: { date: info.today, course: "" } })} />
              <TodayCard items={today.slice(0, 3)} courseName={courseName} now={now} zone={zone} />
            </View>
          </>
        )}
        <StudyNotice />
        {planner.ready && (
          <>
            {!!info.overdue.length && (
              <View style={{ gap: 8 }}>
                <Txt variant="section" numberOfLines={1} style={{ color: colors.danger, fontSize: 18 }}>Overdue · {info.overdue.length}</Txt>
                {info.overdue.slice(0, 3).map((item) => <DeadlineRow key={item.id} item={item} now={now} zone={zone} />)}
                {info.overdue.length > 3 && <Button title={`View all ${info.overdue.length} overdue`} secondary onPress={()=>router.navigate({pathname:'/deadlines',params:{week:'',status:'Pending'}})}/>}
              </View>
            )}
            <View style={{ gap: 8 }}>
              <SectionHead title="This week" action="See all" onPress={() => router.navigate({ pathname: "/deadlines", params: { week: "", status: "Pending" } })} />
              <WeekDeadlines items={week} courseName={courseName} today={info.today} zone={zone} />
            </View>
          </>
        )}
        <AiBanner />
        <View style={{ gap: 8 }}>
          <SectionHead title="Quick actions" />
          <QuickActions />
        </View>
        <View style={{ gap: 8 }}>
          <SectionHead title="Together" action="Rooms" onPress={() => router.push("/rooms")} />
          <TogetherRow />
          <ClubNextRow />
        </View>
        <WellnessRow />
      </View>
    </Screen>
  );
}
