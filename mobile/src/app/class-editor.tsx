import { ReminderRulesEditor } from '@/features/planner/reminder-editor';
import { TimetableRemoval } from '@/features/controls/components';
import { useCallback, useMemo, useRef, useState } from "react";
import { TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { randomUUID } from "expo-crypto";
import {
  Button,
  Card,
  Field,
  Notice,
  PageHeader,
  Screen,
  Touch,
  Txt,
} from "@/components/ui";
import { useFoundation } from "@/features/foundation/provider";
import { useCourses } from "@/features/courses/provider";
import { validDate } from "@/features/courses/model";
import { usePlanner } from "@/features/planner/provider";
import {
  Choices,
  Chips,
  PlannerGate,
  PlannerNotice,
} from "@/features/planner/components";
import { usePlannerEditor } from "@/features/planner/editor-state";
import {
  occurrenceOn,
  occurrences,
  validateClass,
  type ClassDraft,
  type PlannerChange,
  type Series,
} from "@/features/planner/model";
import { addDays, localParts, weekday } from "@/features/planner/time";
import { useStudyTheme } from "@/theme/provider";
export default function ClassEditor() {
  return (
    <PlannerGate>
      <Editor />
    </PlannerGate>
  );
}
function Editor() {
  const params = useLocalSearchParams<{
      id?: string;
      date?: string;
      course?: string;
    }>(),
    { data } = usePlanner(),
    { data: academics, selectedPeriod } = useCourses(),
    { profile } = useFoundation(),
    { colors } = useStudyTheme();
  const [id] = useState(() => params.id || randomUUID()),
    series = data.series.find((s) => s.id === id);
  const [date] = useState(() =>
    params.date && validDate(params.date)
      ? params.date
      : localParts(Date.now(), profile?.timezone || "UTC").date,
  );
  const occurrence = series ? occurrenceOn(series, date) : null;
  const [scope, setScope] = useState("This occurrence");
  const [draft, setDraft] = useState<ClassDraft>(() => {
    const v = occurrence ?? series?.versions.at(-1);
    if (v)
      return {
        recurrence: v.recurrence, until: v.until, instructor: v.instructor, reminderRules: v.reminderRules,
        courseId: v.courseId,
        periodId: v.periodId,
        days: v.days,
        start: v.start,
        end: v.end,
        timezone: v.timezone,
        room: v.room,
        fold: v.fold,
        cancelled: v.cancelled,
      };
    const course =
      academics.courses.find((c) => c.id === params.course) ??
      academics.courses.find(
        (c) => c.periodId === selectedPeriod && !c.archived,
      ) ??
      academics.courses[0];
    return {
      courseId: course?.id || "",
      periodId: course?.periodId || selectedPeriod,
      days: [weekday(date)],
      start: "10:00",
      end: "11:30",
      timezone: profile?.timezone || "UTC",
      room: "",
      fold: "",
      cancelled: false,
    };
  });
  const [from, setFrom] = useState(() =>
    series
      ? [
          addDays(localParts(Date.now(), draft.timezone).date, 1),
          series.versions.at(-1)!.from,
          date,
        ]
          .sort()
          .at(-1)!
      : date,
  );
  const [errors, setErrors] = useState<Record<string, string>>({}),
    [confirmed, confirm] = useState("");
  const finish = useCallback(
    () =>
      router.replace({
        pathname: "/timetable",
        params: { date: series && scope === "This occurrence" ? date : from },
      }),
    [series, scope, date, from],
  );
  const editor = usePlannerEditor({ draft, from, scope }, finish, id),
    fields = useRef<Record<string, TextInput | null>>({});
  const single = !!series && scope === "This occurrence";
  const update = <K extends keyof ClassDraft>(key: K, value: ClassDraft[K]) => {
    confirm("");
    setDraft((d) => ({ ...d, [key]: value }));
  };
  const back = () =>
    router.canGoBack() ? router.back() : router.replace("/timetable");
  const fingerprint = JSON.stringify({ draft, from, scope });
  const conflicts = useMemo(() => {
    if (Object.keys(validateClass(draft, academics)).length || !validDate(from))
      return [];
    const candidate: Series =
      single && series
        ? {
            ...series,
            exceptions: [
              ...series.exceptions.filter((e) => e.date !== date),
              {
                date,
                start: draft.start,
                end: draft.end,
                instructor: draft.instructor, reminderRules: draft.reminderRules,
            room: draft.room,
                fold: draft.fold,
                cancelled: draft.cancelled,
              },
            ],
          }
        : {
            id,
            versions: [
              ...(series?.versions.filter((v) => v.from < from) ?? []),
              {
                ...draft,
                from,
                periodStart:
                  academics.periods.find((p) => p.id === draft.periodId)
                    ?.start || "",
                periodEnd:
                  academics.periods.find((p) => p.id === draft.periodId)?.end ||
                  "",
              },
            ],
            exceptions: series?.exceptions ?? [],
          };
    const start = single ? date : from;
    return occurrences(
      {
        ...data,
        series: [...data.series.filter((s) => s.id !== id), candidate],
      },
      start,
      single ? date : addDays(start, 56),
      draft.timezone,
    ).filter((o) => o.seriesId === id && (o.conflict || o.issue));
  }, [draft, academics, from, single, series, date, id, data]);
  async function submit() {
    const e = validateClass(draft, academics);
    if (!single && !validDate(from))
      e.from = "Use a real date in YYYY-MM-DD format.";
    setErrors(e);
    if (Object.keys(e).length) {
      fields.current[Object.keys(e)[0]]?.focus();
      return;
    }
    if (conflicts.length && confirmed !== fingerprint) {
      editor.setError(
        "Review the scheduling warning and confirm below before saving.",
      );
      return;
    }
    const change: PlannerChange = single
      ? {
          kind: "occurrence",
          id,
          draft: {
            date,
            start: draft.start,
            end: draft.end,
            instructor: draft.instructor, reminderRules: draft.reminderRules,
            room: draft.room,
            fold: draft.fold,
            cancelled: draft.cancelled,
          },
          operation: "",
          revision: data.revision,
        }
      : {
          kind: "class",
          id,
          from,
          draft,
          operation: "",
          revision: data.revision,
        };
    await editor.submit(change);
  }
  if (params.id && (!series || !occurrence))
    return (
      <Screen>
        <PageHeader title="Class unavailable" back={back} />
        <Notice>
          This occurrence is unavailable in your current workspace.
        </Notice>
      </Screen>
    );
  if (!academics.courses.length)
    return (
      <Screen>
        <PageHeader title="Add class" back={back} />
        <Notice>
          Add an academic period and course before scheduling a class.
        </Notice>
        <Button title="My courses" onPress={() => router.push("/courses")} />
      </Screen>
    );
  const field = (
    key: "room" | "start" | "end" | "timezone" | "until" | "instructor",
    label: string,
    hint?: string,
  ) => (
    <Field
      ref={(r) => {
        fields.current[key] = r;
      }}
      label={label}
      value={draft[key] ?? ""}
      onChangeText={(v) => update(key, v)}
      error={errors[key]}
      hint={hint}
      editable={!editor.saving && !(single && key === "timezone")}
      autoCapitalize="none"
    />
  );
  return (
    <Screen
      footer={
        <Button
          title="Save class"
          busy={editor.saving}
          disabled={editor.conflict}
          onPress={() => void submit()}
        />
      }
    >
      <PageHeader
        title={series ? "Edit class" : "Add class"}
        back={back}
        onCancel={back}
      />
      <View style={{ gap: 21 }}>
        <PlannerNotice />
        {series&&<TimetableRemoval id={series.id} date={date}/>}
        {series && (
          <>
            <Txt variant="label">
              {date} · {draft.timezone}
            </Txt>
            <Chips
              options={["This occurrence", "Future recurrence"]}
              value={scope}
              onChange={(value) => {
                if (editor.saving) return;
                setScope(value);
                confirm("");
                const v =
                  value === "Future recurrence"
                    ? series.versions.at(-1)!
                    : occurrence!;
                setDraft({
                  recurrence: v.recurrence, until: v.until, instructor: v.instructor, reminderRules: v.reminderRules,
        courseId: v.courseId,
                  periodId: v.periodId,
                  days: v.days,
                  start: v.start,
                  end: v.end,
                  timezone: v.timezone,
                  room: v.room,
                  fold: v.fold,
                  cancelled: v.cancelled,
                });
              }}
            />
            <Notice>
              {single
                ? "Change or cancel only this dated session. Past and in-progress sessions are preserved."
                : "Changes apply from the date below. Earlier sessions and explicit single-session exceptions are preserved."}
            </Notice>
          </>
        )}
        <Choices
          label="Course"
          options={academics.courses.map((c) => ({
            id: c.id,
            name: c.name + (c.archived ? " · Archived" : ""),
          }))}
          value={draft.courseId}
          disabled={!!series || editor.saving}
          onChange={(value) => {
            const c = academics.courses.find((c) => c.id === value)!;
            setDraft((d) => ({ ...d, courseId: value, periodId: c.periodId }));
            confirm("");
          }}
        />
        <ReminderRulesEditor value={draft.reminderRules} onChange={rules=>update('reminderRules',rules)} timezone={draft.timezone} disabled={editor.saving} />
        {field("room", "Room (optional)", "Up to 160 characters")}
        {field("instructor", "Instructor (optional)")}
        {!single&&<Choices label="Recurrence" options={[{id:'once',name:'Once'},{id:'weekly',name:'Weekly'}]} value={draft.recurrence??'weekly'} onChange={v=>update('recurrence',v as 'once'|'weekly')}/>}
        {!single&&draft.recurrence!=='once'&&field("until", "Repeat until (optional)", "YYYY-MM-DD; blank means the period end or no end date")}

        {!single && (
          <View style={{ gap: 10 }}>
            <Txt variant="label">Repeat on</Txt>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {[1, 2, 3, 4, 5, 6, 0].map((day) => (
                <Touch
                  key={day}
                  label={
                    [
                      "Sunday",
                      "Monday",
                      "Tuesday",
                      "Wednesday",
                      "Thursday",
                      "Friday",
                      "Saturday",
                    ][day]
                  }
                  selected={draft.days.includes(day)}
                  disabled={editor.saving}
                  onPress={() =>
                    update(
                      "days",
                      draft.days.includes(day)
                        ? draft.days.filter((d) => d !== day)
                        : [...draft.days, day],
                    )
                  }
                  style={{
                    backgroundColor: draft.days.includes(day)
                      ? colors.mint
                      : colors.muted,
                    padding: 8,
                  }}
                >
                  <Txt>
                    {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][day]}
                  </Txt>
                </Touch>
              ))}
            </View>
            {errors.days && <Notice error>{errors.days}</Notice>}
          </View>
        )}
        {field("start", "Start time", "24-hour HH:MM")}
        {field("end", "End time", "24-hour HH:MM")}
        <Card style={{ padding: 15, gap: 5 }}>
          <Txt variant="label">Academic period</Txt>
          <Txt>
            {academics.periods.find((p) => p.id === draft.periodId)?.name}
          </Txt>
          <Txt variant="small">
            {academics.periods.find((p) => p.id === draft.periodId)?.start ||
              "Start not set"}{" "}
            –{" "}
            {academics.periods.find((p) => p.id === draft.periodId)?.end ||
              "End not set"}
          </Txt>
        </Card>
        {!single && (
          <Field
            ref={(r) => {
              fields.current.from = r;
            }}
            label={series ? "Apply from date" : "First recurrence date"}
            value={from}
            onChangeText={(v) => {
              setFrom(v);
              confirm("");
            }}
            error={errors.from}
            hint={
              series
                ? "YYYY-MM-DD · tomorrow or later; history is preserved"
                : "YYYY-MM-DD · period dates bound this schedule"
            }
            editable={!editor.saving}
          />
        )}
        {field(
          "timezone",
          "Class timezone",
          "Saved local class times stay in this timezone.",
        )}
        <Choices
          label="Clock changes"
          options={[
            { id: "", name: "Ask for each repeated time" },
            { id: "earlier", name: "Earlier repeated time" },
            { id: "later", name: "Later repeated time" },
          ]}
          value={draft.fold}
          onChange={(v) => update("fold", v as ClassDraft["fold"])}
          disabled={editor.saving}
        />
        {series && (
          <Touch
            label={
              single ? "Cancel this occurrence" : "Cancel future recurrence"
            }
            selected={draft.cancelled}
            disabled={editor.saving}
            onPress={() => update("cancelled", !draft.cancelled)}
          >
            <Txt>
              {draft.cancelled
                ? "✓ Cancelled — tap to restore"
                : single
                  ? "Cancel this occurrence"
                  : "Cancel future recurrence"}
            </Txt>
          </Touch>
        )}
        {!!conflicts.length && (
          <>
            <Notice error>
              {conflicts.some((c) => c.conflict)
                ? "Schedule conflict. Both classes will remain visible."
                : "Some local times need review because the clocks change."}{" "}
              Checked {single ? "this session" : "the first eight weeks"}. First
              affected date: {conflicts[0].date}.
            </Notice>
            <Button
              title={
                confirmed === fingerprint
                  ? "Scheduling warning acknowledged"
                  : "Save despite scheduling warning"
              }
              secondary
              onPress={() => {
                confirm(fingerprint);
                editor.setError("");
              }}
            />
          </>
        )}
        {!single && (
          <Txt variant="small">
            Repeats on{" "}
            {draft.days
              .slice()
              .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
              .map(
                (d) =>
                  [
                    "Sundays",
                    "Mondays",
                    "Tuesdays",
                    "Wednesdays",
                    "Thursdays",
                    "Fridays",
                    "Saturdays",
                  ][d],
              )
              .join(", ") || "no days yet"}
            . Future clock gaps stay visible for review; they are never silently
            cancelled.
          </Txt>
        )}
        {!!Object.keys(errors).length && (
          <Notice error>{Object.values(errors).join(" ")}</Notice>
        )}
        {editor.feedback}
      </View>
      {editor.guard}
    </Screen>
  );
}
