import { useEffect, useState } from "react";
import { activePlanner } from '@/features/planner/active-planner';
import { useCourses } from '@/features/courses/provider';
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Brand, Button, Card, Screen, Touch, Txt } from "@/components/ui";
import { useFoundation } from "@/features/foundation/provider";
import { usePlanner } from "@/features/planner/provider";
import {
  Chips,
  DeadlineRow,
  PlannerGate,
  PlannerNotice,
} from "@/features/planner/components";
import { usePlannerClock } from "@/features/planner/clock";
import { addDays, localParts } from "@/features/planner/time";
import { validDate } from "@/features/courses/model";
export default function Deadlines() {
  return (
    <PlannerGate>
      <List />
    </PlannerGate>
  );
}
function List() {
  const {data: academic} = useCourses();
  const [includeArchived, setIncludeArchived] = useState(false);
  const { data } = usePlanner(),
    { profile, visit } = useFoundation();
  const now = usePlannerClock(),
    zone = profile?.timezone || "UTC";
  const params = useLocalSearchParams<{ week?: string; status?: string }>();
  const status = params.status === "Done" ? "Done" : "Pending",
    week = params.week && validDate(params.week) ? params.week : "";
  const setStatus = (status: string) => router.setParams({ status });
  const [filter, setFilter] = useState("All");
  useEffect(() => {
    visit("deadlines");
  }, [visit]);
  const types: Record<string, string> = {
    Assignments: "Assignment",
    Quizzes: "Quiz",
    Exams: "Exam",
    Projects: "Project",
  };
  const items = (includeArchived ? data : activePlanner(data, academic.courses)).deadlines
    .filter(
      (d) =>
        d.done === (status === "Done") &&
        (filter === "All" || d.type === types[filter]) &&
        (!week ||
          (localParts(d.due, zone).date >= week &&
            localParts(d.due, zone).date <= addDays(week, 6))),
    )
    .sort((a, b) => a.due - b.due || a.id.localeCompare(b.id));
  const groups =
    status === "Done"
      ? [{ title: "Completed", items }]
      : [
          { title: "Overdue", items: items.filter((d) => d.due < now) },
          { title: "Upcoming", items: items.filter((d) => d.due >= now) },
        ];
  return (
    <Screen tab="Deadlines">
      <Brand />
      <View style={{ gap: 20 }}>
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
            Deadlines
          </Txt>
          <Button
            title="+ Add"
            secondary
            onPress={() => router.push("/deadline-editor")}
          />
        </View>
        <PlannerNotice />
        <Touch label="Include archived courses" selected={includeArchived} onPress={() => setIncludeArchived(!includeArchived)}><Txt>{includeArchived ? '✓ ' : ''}Include archived courses</Txt></Touch>
        <Chips
          options={["Pending", "Done"]}
          value={status}
          onChange={setStatus}
        />
        <Chips
          options={["All", "Assignments", "Quizzes", "Exams", "Projects"]}
          value={filter}
          onChange={setFilter}
        />
        {!!week && (
          <>
            <Txt variant="small">
              Week: {week} – {addDays(week, 6)} · {zone}
            </Txt>
            <Button
              title="Clear week filter"
              secondary
              onPress={() => {
                router.setParams({ week: "" });
              }}
            />
          </>
        )}
        {groups
          .filter((g) => g.items.length)
          .map((g) => (
            <View key={g.title} style={{ gap: 12 }}>
              <Txt variant="section">
                {g.title} · {g.items.length}
              </Txt>
              {g.items.map((item) => (
                <DeadlineRow key={item.id} item={item} now={now} zone={zone} />
              ))}
            </View>
          ))}
        {!items.length && (
          <Card style={{ padding: 22, gap: 10 }}>
            <Txt variant="section">
              {data.deadlines.length
                ? "No matching deadlines"
                : "A little room to plan."}
            </Txt>
            <Txt variant="muted">
              {data.deadlines.length
                ? "Try another filter or switch Pending and Done."
                : "Add your first assignment, quiz, exam, or project."}
            </Txt>
          </Card>
        )}
        <Txt variant="small">
          Tap the circle when you finish. Done items can be reopened. Times use{" "}
          {zone}.
        </Txt>
      </View>
    </Screen>
  );
}
