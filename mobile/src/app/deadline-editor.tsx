import { ReminderRulesEditor } from '@/features/planner/reminder-editor';
import { useCallback, useRef, useState } from "react";
import { useNotifications } from '@/features/rooms/notifications';
import { TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { randomUUID } from "expo-crypto";
import {
  Button,
  Field,
  Notice,
  PageHeader,
  Screen,
  Touch,
  Txt,
} from "@/components/ui";
import { useFoundation } from "@/features/foundation/provider";
import { useCourses } from "@/features/courses/provider";
import { usePlanner } from "@/features/planner/provider";
import {
  Choices,
  PlannerGate,
  PlannerNotice,
} from "@/features/planner/components";
import { usePlannerEditor } from "@/features/planner/editor-state";
import {
  deadlineTypes,
  dueKind,
  validateDeadline,
  type DeadlineDraft,
} from "@/features/planner/model";
import {
  exactDue,
  localParts,
  resolveLocal,
} from "@/features/planner/time";
import { usePlannerClock } from "@/features/planner/clock";
import { useSmartSettings } from '@/features/smart/use-smart-settings';
import { useEffortEstimate } from "@/features/insights/hooks";
import { useStudyTheme } from "@/theme/provider";
import { DatePickerField, TimePickerField } from "@/components/date-time-picker";
export default function DeadlineEditor() {
  return (
    <PlannerGate>
      <Editor />
    </PlannerGate>
  );
}
function Editor() {
  const notifications=useNotifications();
  const now = usePlannerClock();
  const params = useLocalSearchParams<{ id?: string; course?: string; type?: string; title?:string; fromJournal?:string }>(),
    { data } = usePlanner(),
    { data: academics } = useCourses(),
    { account, profile } = useFoundation(),
    { colors } = useStudyTheme();
  const [id] = useState(() => params.id || randomUUID()),
    existing = data.deadlines.find((d) => d.id === id);
  const [draft, setDraft] = useState<DeadlineDraft>(() =>
    existing
      ? { ...existing, fold: existing.fold || "earlier" }
      : {
          title: params.title || "",
          courseId:
            params.course ||
            academics.courses.find((c) => !c.archived)?.id ||
            "",
          type: params.type === "Exam" ? "Exam" : "Assignment",
          subtype: "",
          date: localParts(Date.now(), profile?.timezone || "UTC").date,
          time: "23:59",
          timezone: profile?.timezone || "UTC",
          fold: "earlier",
          notes: "",
          reminders: params.fromJournal ? [] : [...notifications.preferences.offsets],
        },
  );
  const smart = useSmartSettings();
  const effort = useEffortEstimate(account?.id ?? '', data.deadlines, draft.type, draft.courseId, smart.value?.effort === true, id);
  const [errors, setErrors] = useState<Record<string, string>>({}),
    [remindersOpen, showReminders] = useState(false);
  const finish = useCallback(
    () =>
      router.replace({
        pathname: "/deadlines",
        params: { status: existing?.done ? "Done" : "Pending", week: "" },
      }),
    [existing?.done],
  );
  const editor = usePlannerEditor(draft, finish, id),
    fields = useRef<Record<string, TextInput | null>>({});
  const update = <K extends keyof DeadlineDraft>(
    key: K,
    value: DeadlineDraft[K],
  ) =>
    setDraft((d) => ({
      ...d,
      [key]: value,
      // Clock-change days resolve to the earlier time; the choice is no longer shown.
      ...(["date", "time", "timezone"].includes(key) ? { fold: "earlier" } : {}),
      ...(key === "type" ? { subtype: "" } : {}),
    }));
  const back = () =>
    router.canGoBack() ? router.back() : router.replace("/deadlines");
  let due: number | undefined;
  try {
    due = resolveLocal(draft.date, draft.time, draft.timezone, draft.fold);
  } catch {}
  async function submit() {
    const e = validateDeadline(draft, academics);
    setErrors(e);
    if (Object.keys(e).length) {
      fields.current[Object.keys(e)[0]]?.focus();
      return;
    }
    await editor.submit({
      kind: "deadline",
      id,
      draft,
      operation: "",
      revision: data.revision,
    });
  }
  if (params.id && !existing)
    return (
      <Screen>
        <PageHeader title="Deadline unavailable" back={back} />
        <Notice>This deadline is unavailable in your current workspace.</Notice>
      </Screen>
    );
  const field = (
    key: "title" | "date" | "time" | "timezone" | "notes" | "location" | "end",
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
      editable={!editor.saving}
      autoCapitalize={key === "title" || key === "notes" ? "sentences" : "none"}
      multiline={key === "notes"}
    />
  );
  return (
    <Screen
      footer={
        <Button
          title="Save deadline"
          busy={editor.saving}
          disabled={editor.conflict}
          onPress={() => void submit()}
        />
      }
    >
      <PageHeader
        title={existing ? "Edit deadline" : "Add deadline"}
        back={back}
        onCancel={back}
      />
      <View style={{ gap: 21 }}>
        <PlannerNotice />
        {field("title", "Title", "Required · up to 160 characters")}
        <Choices
          label="Course"
          options={[{id:"",name:"Personal (no course)"},...academics.courses.map((c) => ({
            id: c.id,
            name: c.name + (c.archived ? " · Archived" : ""),
          }))]}
          value={draft.courseId}
          onChange={(v) => update("courseId", v)}
          disabled={editor.saving}
        />
        {errors.courseId && <Notice error>{errors.courseId}</Notice>}
        <Choices
          label="Type"
          options={deadlineTypes.map((t) => ({ id: t, name: t }))}
          value={draft.type}
          onChange={(v) => update("type", v as DeadlineDraft["type"])}
          disabled={editor.saving}
        />
        {effort !== null && (
          <Txt variant="small">
            Usually takes you about {effort} {effort === 1 ? "day" : "days"}
          </Txt>
        )}
        {draft.type === "Assignment" && (
          <Touch
            label="Lab report"
            selected={draft.subtype === "Lab report"}
            disabled={editor.saving}
            onPress={() => update("subtype", draft.subtype ? "" : "Lab report")}
          >
            <Txt>{draft.subtype ? "✓ " : ""}Lab report</Txt>
          </Touch>
        )}
        <Choices label="Due date type" options={[{id:"none",name:"No due date"},{id:"date",name:"Date only"},{id:"datetime",name:"Date and time"}]} value={dueKind(draft)} onChange={v=>setDraft(d=>({...d,dueKind:v as DeadlineDraft["dueKind"],date:v==="none"?"":d.date,time:v==="datetime"?d.time:"",reminders:v==="datetime"?d.reminders:[],reminderRules:v==="datetime"?d.reminderRules:d.reminderRules?.filter(r=>r.kind==="absolute")}))}/>
        <ReminderRulesEditor value={draft.reminderRules} onChange={rules=>update('reminderRules',rules)} timezone={draft.timezone} disabled={editor.saving} timed={dueKind(draft)==="datetime"}/>
        {field("location", "Location (optional)")}
        <TimePickerField label="End time (optional)" value={draft.end ?? ""} onChange={v=>update("end",v)} error={errors.end} disabled={editor.saving} optional/>
        {dueKind(draft)!=="none"&&<DatePickerField label="Date" value={draft.date} onChange={v=>update("date",v)} error={errors.date} disabled={editor.saving}/>}
        {dueKind(draft)==="datetime"&&<TimePickerField label="Time" value={draft.time} onChange={v=>update("time",v)} error={errors.time||errors.fold||errors.timezone} disabled={editor.saving}/>}
        {due !== undefined && due < now && (
          <Notice error>
            This date is in the past. You can save it; it will appear under
            Overdue.
          </Notice>
        )}
        {due !== undefined && (
          <Txt variant="small">{exactDue(due, draft.timezone)}</Txt>
        )}
        <View style={{ gap: 10 }}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Txt variant="section">Reminder</Txt>
            <Touch
              label="Edit reminders"
              onPress={() => showReminders(!remindersOpen)}
            >
              <Txt>{remindersOpen ? "Done" : "Edit"}</Txt>
            </Touch>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {(remindersOpen
              ? [15, 60, 180, 1440, 2880, 10080]
              : draft.reminders
            ).map((offset) => {
              const name =
                offset >= 1440
                  ? offset / 1440 + " day" + (offset > 1440 ? "s" : "")
                  : offset >= 60
                    ? offset / 60 + " hour" + (offset > 60 ? "s" : "")
                    : offset + " minutes";
              return (
                <Touch
                  key={offset}
                  label={name + " before"}
                  selected={draft.reminders.includes(offset)}
                  disabled={!remindersOpen || editor.saving}
                  onPress={() =>
                    update(
                      "reminders",
                      draft.reminders.includes(offset)
                        ? draft.reminders.filter((v) => v !== offset)
                        : [...draft.reminders, offset],
                    )
                  }
                  style={{
                    padding: 10,
                    backgroundColor: draft.reminders.includes(offset)
                      ? colors.mint
                      : colors.muted,
                  }}
                >
                  <Txt>
                    {draft.reminders.includes(offset) ? "✓ " : ""}
                    {name} before
                  </Txt>
                </Touch>
              );
            })}
          </View>
          <Txt variant="small">
            Reminders are saved to your account. Device delivery needs notification permission; native scheduling covers the next 30 days. Web reminders require the app to be open.
          </Txt>
          {due !== undefined &&
            draft.reminders.some((offset) => due! - offset * 60000 <= now) && (
              <Notice>
                Some reminder times have already passed. No past alerts will be
                sent.
              </Notice>
            )}
        </View>
        {field(
          "notes",
          "Notes (optional)",
          "Plain text · up to 5,000 characters",
        )}
        {existing && (
          <Button
            title={existing.done ? "Reopen deadline" : "Complete deadline"}
            secondary
            disabled={
              editor.saving ||
              editor.conflict ||
              JSON.stringify(draft) !== JSON.stringify(existing)
            }
            onPress={() =>
              void editor.submit({
                kind: "complete",
                id,
                done: !existing.done,
                revision: data.revision,
                operation: "",
              })
            }
          />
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
