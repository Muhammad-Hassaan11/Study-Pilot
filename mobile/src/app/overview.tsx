import { OverviewOfflineStatus } from '@/features/study/offline-status';
import { StudyNotice } from '@/features/study/components';
import { TogetherOverview, UpcomingDeadline } from '@/features/study/overview';
import { activePlanner } from '@/features/planner/active-planner';
import { useNotifications } from '@/features/rooms/notifications';
import { useEffect, useMemo } from "react";
import { ActivityIndicator, View } from "react-native";
import { router } from "expo-router";
import {
  Avatar,
  Button,
  Card,
  Screen,
  Touch,
  Txt,
} from "@/components/ui";
import { CapLogo, Icon, Orbit } from "@/components/icon";
import { useFoundation } from "@/features/foundation/provider";
import { useCourses } from "@/features/courses/provider";
import { usePlanner } from "@/features/planner/provider";
import { useStudyTheme } from "@/theme/provider";
import { usePlannerClock } from "@/features/planner/clock";
import { DeadlineRow, PlannerNotice } from "@/features/planner/components";
import { summary } from "@/features/planner/model";
import { localParts } from "@/features/planner/time";
import { useScreenReady } from "@/lib/perf";
export default function Overview() {
  const notifications=useNotifications();
  const unread=notifications.items.filter(item=>!item.read).length;
  const { profile, visit } = useFoundation(),
    { colors } = useStudyTheme(),
    { data: academic } = useCourses(),
    planner = usePlanner();
  useScreenReady("overview", planner.ready);
  const now = usePlannerClock(),
    zone = profile?.timezone || "UTC";
  useEffect(() => {
    visit("overview");
  }, [visit]);
  const info = useMemo(
    () => summary(activePlanner(planner.data, academic.courses), now, zone),
    [planner.data, academic.courses, now, zone],
  );
  const next = info.next,
    course = academic.courses.find((c) => c.id === next?.courseId),
    name = profile?.name.trim().split(/\s+/)[0];
  const date = new Date(now).toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: zone,
  });
  return (
    <Screen tab="Overview" footer={<OverviewOfflineStatus footer/>}>
      <View style={{flexDirection:"row",alignItems:"center",gap:8,marginBottom:24}}><CapLogo/><Txt variant="brand" style={{flex:1,fontSize:24}}>StudyPilot</Txt>
      <Touch label={`Notifications, ${unread} unread`} onPress={()=>router.push('/notifications')} style={{minHeight:48,alignItems:'center'}}><Icon name="bell"/>{unread>0&&<View style={{position:'absolute',top:6,right:7,width:7,height:7,borderRadius:4,backgroundColor:colors.danger}}/>}</Touch>
      <Touch label="Open profile" onPress={()=>router.push('/profile')} style={{minHeight:48}}><Avatar name={profile?.name??''}/></Touch></View>
      <Txt
        variant="small"
        style={{
          letterSpacing: 1.7,
          textTransform: "uppercase",
          marginBottom: 7,
        }}
      >
        {date}
      </Txt>
      <Txt variant="hero" accessibilityRole="header">
        Your day,{"\n"}in focus.
      </Txt>
      <Txt
        variant="muted"
        style={{ fontSize: 18, marginTop: 8, marginBottom: 24 }}
      >
        {name
          ? "Good " + (Number(localParts(now,zone).time.slice(0,2))>=5 && Number(localParts(now,zone).time.slice(0,2))<12 ? "morning" : Number(localParts(now,zone).time.slice(0,2))>=12 && Number(localParts(now,zone).time.slice(0,2))<17 ? "afternoon" : "evening") + ", " + name + "."
          : "A fresh start, at your own pace."}
      </Txt>
      <View style={{ gap: 20 }}>
        <OverviewOfflineStatus />
        <PlannerNotice />
        {planner.loading && <ActivityIndicator />}
        {planner.ready && (
          <>
            {next ? (
              <Card
                style={{
                  padding: 22,
                  backgroundColor: colors.accent,
                  gap: 12,
                  borderWidth: 0,
                }}
              >
                <Orbit />
                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    gap: 8,
                  }}
                >
                  <Txt
                    variant="small"
                    style={{ color: colors.onAccent, letterSpacing: 2 }}
                  >
                    NEXT CLASS
                  </Txt>
                  <Txt style={{ color: colors.onAccent, borderWidth:1, borderColor:colors.onAccent, borderRadius:16, paddingHorizontal:10, paddingVertical:3 }}>
                    {next.startAt <= now
                      ? "In progress"
                      : "In " +
                        Math.ceil((next.startAt - now) / 60000) +
                        " min"}
                  </Txt>
                </View>
                <Txt
                  variant="section"
                  style={{ color: colors.onAccent, fontSize: 30 }}
                >
                  {course?.name || "Scheduled class"}
                </Txt>
                <Txt style={{ color: colors.onAccent }}>
                  {localParts(next.startAt, zone).time} –{" "}
                  {localParts(next.endAt, zone).time}
                </Txt>
                <Txt style={{ color: colors.onAccent }}>
                  {next.room || "Room not added"}
                </Txt>
                <View style={{borderTopWidth:1,borderTopColor:colors.onAccent,paddingTop:12,flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:10}}>
                  <Txt style={{color:colors.onAccent,borderWidth:1,borderColor:colors.onAccent,borderRadius:8,paddingHorizontal:10,paddingVertical:5}}>{course?.code || "No course code"}</Txt>
                  <Touch label="View class" onPress={()=>router.push({pathname:'/class-editor',params:{id:next.seriesId,date:next.date}})} style={{width:48,height:48,borderRadius:24,alignItems:'center',backgroundColor:colors.mint}}><Icon name="arrow" color={colors.accent}/></Touch>
                </View>
              </Card>
            ) : (
              <Card style={{ padding: 22, gap: 12 }}>
                <Icon name="calendar" />
                <Txt variant="section">A little space in your day.</Txt>
                <Txt variant="muted">
                  No upcoming class in the next seven days.
                </Txt>
                <Button
                  title="Add class"
                  onPress={() => router.push("/class-editor")}
                />
              </Card>
            )}
            <View style={{ flexDirection: "row", gap: 12 }}>
              <Touch
                label={info.classesToday + " classes today"}
                onPress={() =>
                  router.navigate({
                    pathname: "/timetable",
                    params: { date: info.today, course: "" },
                  })
                }
                style={{ flex: 1, gap: 3 }}
              >
                <Txt variant="hero">{String(info.classesToday).padStart(2,"0")}</Txt>
                <Txt variant="small">Classes today</Txt>
              </Touch>
              <Touch
                label={info.weekDeadlines.length + " deadlines this week"}
                onPress={() =>
                  router.navigate({
                    pathname: "/deadlines",
                    params: { week: info.week, status: "Pending" },
                  })
                }
                style={{
                  flex: 1,
                  gap: 3,
                  borderLeftWidth: 1,
                  borderLeftColor: colors.border,
                  paddingLeft: 20,
                }}
              >
                <Txt variant="hero">{String(info.weekDeadlines.length).padStart(2,"0")}</Txt>
                <Txt variant="small">Deadlines this week</Txt>
              </Touch>
            </View>
          </>
        )}
        <StudyNotice />
        {planner.ready && (
          <>
            {!!info.overdue.length && (
              <View style={{ gap: 10 }}>
                <Txt variant="section" style={{ color: colors.danger }}>
                  Overdue · {info.overdue.length}
                </Txt>
                {info.overdue.slice(0, 3).map((item) => (
                  <DeadlineRow
                    key={item.id}
                    item={item}
                    now={now}
                    zone={zone}
                  />
                ))}
                <Button title={`View all ${info.overdue.length} overdue deadlines`} secondary onPress={()=>router.navigate({pathname:'/deadlines',params:{week:'',status:'Pending'}})}/>
              </View>
            )}
            <View style={{ gap: 10 }}>
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Txt variant="section">Coming up</Txt>
                <Touch
                  label="View all deadlines"
                  onPress={() =>
                    router.navigate({
                      pathname: "/deadlines",
                      params: { week: "", status: "Pending" },
                    })
                  }
                >
                  <Txt>View all ↗</Txt>
                </Touch>
              </View>
              {info.upcoming.slice(0, 2).map((item) => (
                <UpcomingDeadline key={item.id} item={item} now={now} zone={zone} />
              ))}
              {!info.upcoming.length && (
                <Card style={{ padding: 18, gap: 12 }}>
                  <Txt variant="muted">
                    No upcoming deadlines. Make a little plan for what’s next.
                  </Txt>
                  <Button
                    title="Add deadline"
                    secondary
                    onPress={() => router.push("/deadline-editor")}
                  />
                </Card>
              )}
            </View>
          </>
        )}
        <TogetherOverview />
        <Button title="Plan with StudyPilot AI" secondary onPress={()=>router.push("/ai-planner")}/>
        <Card style={{ padding: 18, gap: 12 }}>
          <Txt variant="section">Build your semester</Txt>
          <Txt variant="muted">
            Your courses, classes, and deadlines in one place.
          </Txt>
          <Button
            title="My courses"
            secondary
            onPress={() => router.push("/courses")}
          />
        </Card>

      </View>
    </Screen>
  );
}
