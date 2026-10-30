import { useEffect, useMemo, useState } from "react";
import { activePlanner } from '@/features/planner/active-planner';
import { ScrollView, View, useWindowDimensions } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import {
  Brand,
  Button,
  Card,
  Notice,
  Screen,
  Touch,
  Txt,
} from "@/components/ui";
import { useStudyTheme } from "@/theme/provider";
import { useFoundation } from "@/features/foundation/provider";
import { useCourses } from "@/features/courses/provider";
import { validDate } from "@/features/courses/model";
import { usePlanner } from "@/features/planner/provider";
import {
  PlannerGate,
  PlannerNotice,
  DeadlineRow,
  Chips,
} from "@/features/planner/components";
import { usePlannerClock } from "@/features/planner/clock";
import { occurrences, type Occurrence } from "@/features/planner/model";
import {
  addDays,
  dateLabel,
  localParts,
  minutes,
  monday,
} from "@/features/planner/time";
import { useScreenReady } from "@/lib/perf";
export default function Timetable() {
  const planner = usePlanner(),
    courses = useCourses();
  useScreenReady("timetable", planner.ready && courses.ready);
  return (
    <PlannerGate>
      <Calendar />
    </PlannerGate>
  );
}
function Calendar() {
  const { data } = usePlanner(),
    { data: academic } = useCourses(),
    { profile, visit } = useFoundation(),
    { colors } = useStudyTheme();
  const now = usePlannerClock(),
    zone = profile?.timezone || "UTC",
    today = localParts(now, zone).date;
  const params = useLocalSearchParams<{ date?: string; course?: string }>();
  const selected = params.date && validDate(params.date) ? params.date : today,
    courseFilter = params.course;
  const select = (date: string) => router.setParams({ date });
  const [mode, setMode] = useState("Day");
  const [includeArchived, setIncludeArchived] = useState(false);
  useEffect(() => {
    visit("timetable");
  }, [visit]);
  const week = monday(selected);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(week, i)), [week]);
  // Expanded once per week/timezone/data change, not on every minute tick. `week` follows `selected`,
  // which follows `today`, so crossing midnight or changing week or timezone still recomputes.
  const byDate = useMemo(() => {
    const all = occurrences(includeArchived || courseFilter ? data : activePlanner(data, academic.courses), week, addDays(week, 6), zone).filter(
      (o) => !courseFilter || o.courseId === courseFilter,
    );
    const grouped = new Map<string, Occurrence[]>();
    for (const o of all) {
      const date = o.issue ? o.date : localParts(o.startAt, zone).date;
      grouped.set(date, [...(grouped.get(date) ?? []), o]);
    }
    return grouped;
  }, [data, academic.courses, includeArchived, courseFilter, week, zone]);
  const courseById = useMemo(() => new Map(academic.courses.map((c) => [c.id, c])), [academic.courses]);
  const onDate = (date: string) => byDate.get(date) ?? [];
  const open = (o: Occurrence) =>
    router.push({
      pathname: "/class-editor",
      params: { id: o.seriesId, date: o.date },
    });
  const add = () =>
    router.push({
      pathname: "/class-editor",
      params: { date: selected, course: params.course || "" },
    });
  return (
    <Screen tab="Timetable" scrollPerf="timetable">
      <Brand />
      <View style={{ gap: 20 }}>
        {data.deadlines.filter(d=>d.type==='Exam'&&!d.done&&d.date===selected&&(!d.courseId||academic.courses.some(c=>c.id===d.courseId&&!c.archived))).map(d=><DeadlineRow key={d.id} item={d} now={now} zone={zone}/>)}
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <Txt variant="title" accessibilityRole="header">
            Timetable
          </Txt>
          <Button title="+ Add class" secondary onPress={add} />
        </View>
        <Button title="Import from photo" secondary onPress={() => router.push('/timetable-import')} />
        <PlannerNotice />
        {!courseFilter && <Touch label="Include archived courses" selected={includeArchived} onPress={() => setIncludeArchived(!includeArchived)}><Txt>{includeArchived ? '✓ ' : ''}Include archived courses</Txt></Touch>}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Touch
            label="Previous week"
            onPress={() => select(addDays(selected, -7))}
          >
            <Txt style={{ fontSize: 26 }}>‹</Txt>
          </Touch>
          <Txt variant="section">
            {dateLabel(selected, { month: "long", year: "numeric" })}
          </Txt>
          <Touch label="Next week" onPress={() => select(addDays(selected, 7))}>
            <Txt style={{ fontSize: 26, textAlign: "right" }}>›</Txt>
          </Touch>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 2 }}
        >
          {days.map((date) => (
            <Touch
              key={date}
              label={dateLabel(date)}
              selected={date === selected}
              onPress={() => select(date)}
              style={{
                minWidth: 44,
                padding: 6,
                gap: 3,
                alignItems: "center",
                backgroundColor:
                  date === selected ? colors.accent : "transparent",
              }}
            >
              <Txt
                variant="small"
                style={{
                  color: date === selected ? colors.onAccent : colors.ink,
                }}
              >
                {dateLabel(date, { weekday: "short" })}
              </Txt>
              <Txt
                style={{
                  color: date === selected ? colors.onAccent : colors.ink,
                }}
              >
                {Number(date.slice(8))}
              </Txt>
              <Txt
                style={{
                  fontSize: 10,
                  color: date === selected ? colors.onAccent : colors.secondary,
                }}
              >
                {dateLabel(date, { month: "short" })}
              </Txt>
            </Touch>
          ))}
        </ScrollView>
        <Chips options={["Day", "Week"]} value={mode} onChange={setMode} />
        <Touch label="Go to today" onPress={() => select(today)}>
          <Txt>
            Today · {dateLabel(today, { day: "numeric", month: "short" })}
          </Txt>
        </Touch>
        {!!params.course && (
          <Button
            title="Show all courses"
            secondary
            onPress={() => router.setParams({ course: "" })}
          />
        )}
        {(mode === "Day" ? [selected] : days).map((date) => {
          const list = onDate(date);
          return (
            <View key={date} style={{ gap: 12 }}>
              <Txt variant="label">
                {dateLabel(date)} ·{" "}
                {list.filter((o) => !o.cancelled && !o.issue).length} classes
              </Txt>
              {mode === "Day" && !!list.length && (
                <Timeline
                  items={list}
                  date={date}
                  now={now}
                  zone={zone}
                  open={open}
                  courseById={courseById}
                />
              )}
              <View style={{ gap: 10 }}>
                {list.map((o) => {
                  const course = courseById.get(o.courseId);
                  return (
                  <Card
                    key={o.id}
                    style={{
                      borderLeftWidth: 5,
                      borderLeftColor: course?.color || colors.mintStrong,
                    }}
                  >
                    <Touch
                      label={
                        "Open " +
                        (course?.name || "class") +
                        ", " +
                        o.date +
                        ", " +
                        o.start
                      }
                      onPress={() => open(o)}
                      style={{ padding: 14, gap: 4 }}
                    >
                      <Txt variant="section">
                        {course?.name || "Course unavailable"}
                      </Txt>
                      <Txt>
                        {o.issue
                          ? o.start + " – " + o.end
                          : localParts(o.startAt, zone).time +
                            " – " +
                            localParts(o.endAt, zone).time}
                      </Txt>
                      <Txt variant="small">
                        {course?.code}{" "}
                        · {o.room || "Room not added"}
                      </Txt>
                      {o.cancelled && <Txt>Cancelled</Txt>}
                      {o.conflict && (
                        <Notice error>
                          Schedule conflict · overlaps another class
                        </Notice>
                      )}
                      {!!o.issue && (
                        <Notice error>
                          {o.issue} Open this occurrence to resolve it.
                        </Notice>
                      )}
                    </Touch>
                  </Card>
                  );
                })}
              </View>
              {!list.length && (
                <Card style={{ padding: 20, gap: 10 }}>
                  <Txt variant="section">No classes</Txt>
                  <Button
                    title="Add class"
                    secondary
                    onPress={() =>
                      router.push({
                        pathname: "/class-editor",
                        params: { date },
                      })
                    }
                  />
                </Card>
              )}
            </View>
          );
        })}
        <Txt variant="small">
          Class times use your study timezone: {zone}. Cancelled classes are
          labelled and excluded from counts.
        </Txt>
      </View>
    </Screen>
  );
}
function Timeline({
  items,
  date,
  now,
  zone,
  open,
  courseById,
}: {
  items: Occurrence[];
  date: string;
  now: number;
  zone: string;
  open: (o: Occurrence) => void;
  courseById: ReadonlyMap<string, ReturnType<typeof useCourses>["data"]["courses"][number]>;
}) {
  const { colors } = useStudyTheme(),
    { fontScale } = useWindowDimensions();
  const valid = items.filter((o) => !o.issue && !o.cancelled);
  if (!valid.length) return null;
  const minute = (instant: number) => {
    const p = localParts(instant, zone);
    return p.date > date ? 1440 : p.date < date ? 0 : minutes(p.time);
  };
  const start = Math.max(
      0,
      Math.floor(Math.min(...valid.map((o) => minute(o.startAt))) / 60) * 60 -
        60,
    ),
    end = Math.min(
      1440,
      Math.ceil(Math.max(...valid.map((o) => minute(o.endAt))) / 60) * 60 + 60,
    ),
    scale = 1.2;
  const lanes: number[] = [];
  const placed = valid.map((o) => {
    let lane = lanes.findIndex((end) => end <= o.startAt);
    if (lane < 0) lane = lanes.length;
    lanes[lane] = o.endAt;
    return { o, lane };
  });
  const current = localParts(now, zone),
    currentMinute = minutes(current.time);
  return (
    <View>
      <Txt variant="small">Time scale · full class details below</Txt>
      <ScrollView horizontal contentContainerStyle={{ minWidth: "100%" }}>
        <View
          style={{
            height: (end - start) * scale + 25,
            minWidth: 300,
            width: Math.max(300, lanes.length * 135 + 55),
          }}
        >
          {Array.from(
            { length: (end - start) / 60 + 1 },
            (_, i) => start + i * 60,
          ).map((m) => (
            <View
              key={m}
              style={{
                position: "absolute",
                top: (m - start) * scale,
                left: 0,
                right: 0,
                borderTopWidth: 1,
                borderTopColor: colors.border,
              }}
            >
              <Txt variant="small">
                {String(Math.floor(m / 60)).padStart(2, "0")}:00
              </Txt>
            </View>
          ))}
          {placed.map(({ o, lane }) => (
            <Touch
              key={o.id}
              label={
                (courseById.get(o.courseId)?.name ||
                  "Class") +
                ", " +
                o.start +
                " to " +
                o.end
              }
              onPress={() => open(o)}
              style={{
                position: "absolute",
                top: (minute(o.startAt) - start) * scale,
                height: (minute(o.endAt) - minute(o.startAt)) * scale,
                minHeight: 0,
                left:
                  55 +
                  lane *
                    ((Math.max(300, lanes.length * 135 + 55) - 55) /
                      lanes.length),
                width:
                  (Math.max(300, lanes.length * 135 + 55) - 55) / lanes.length -
                  5,
                backgroundColor: colors.mint,
                borderLeftWidth: 4,
                borderLeftColor:
                  courseById.get(o.courseId)?.color ||
                  colors.success,
                padding: 8,
                overflow: "hidden",
              }}
            >
              <Txt
                numberOfLines={1}
                style={{ fontSize: 14 / Math.max(1, fontScale * 0.6) }}
              >
                {courseById.get(o.courseId)?.name}
              </Txt>
            </Touch>
          ))}
          {current.date === date &&
            currentMinute >= start &&
            currentMinute <= end && (
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  top: (currentMinute - start) * scale,
                  left: 0,
                  right: 0,
                  borderTopWidth: 2,
                  borderTopColor: colors.focus,
                }}
              >
                <Txt
                  variant="small"
                  style={{
                    backgroundColor: colors.background,
                    alignSelf: "flex-start",
                    color: colors.focus,
                  }}
                >
                  Now {current.time}
                </Txt>
              </View>
            )}
        </View>
      </ScrollView>
    </View>
  );
}
