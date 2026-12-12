import { useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { Modal } from "@/components/modal";
import { router } from "expo-router";
import { randomUUID } from "expo-crypto";
import {
  Button,
  Card,
  LoadError,
  Notice,
  PageHeader,
  Screen,
  Touch,
  Txt,
} from "@/components/ui";
import { Icon } from "@/components/icon";
import { StripBar } from "@/components/offline-strip";
import { NOT_LOADED } from "@/lib/network-error";
import { useCourses } from "../courses/provider";
import { useStudyTheme } from "@/theme/provider";
import { usePlanner } from "./provider";
import { deadlineLabel, deadlineOverdue, type Deadline, type PlannerChange } from "./model";

export function PlannerGate({ children }: { children: ReactNode }) {
  const p = usePlanner(),
    c = useCourses();
  if (!p.ready || !c.ready)
    return (
      <Screen>
        <PageHeader
          title="Your planner"
          back={() => router.replace("/overview")}
        />
        <View style={{ gap: 16 }}>
          {p.loading || c.loading ? (
            <ActivityIndicator />
          ) : (
            <>
              <LoadError
                error={p.error || c.error || "Planner unavailable."}
                loaded={false}
              />
              <Button
                title="Try again"
                onPress={() => {
                  void p.refresh();
                  void c.refresh();
                }}
              />
            </>
          )}
        </View>
      </Screen>
    );
  return children;
}
export function PlannerNotice() {
  const { error, refresh, ready } = usePlanner();
  if (error === NOT_LOADED) return <LoadError error={error} loaded={ready} />;
  return error ? (
    <View style={{ gap: 8 }}>
      <Notice error>{error} Showing the last loaded data.</Notice>
      <Button title="Reload planner" secondary onPress={() => void refresh()} />
    </View>
  ) : null;
}
export function Choices({
  label,
  options,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  options: { id: string; name: string }[];
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 7 }}>
      <Txt variant="label">{label}</Txt>
      <Card>
        <Touch
          label={"Choose " + label.toLowerCase()}
          disabled={disabled}
          onPress={() => setOpen(true)}
          style={{ padding: 13 }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Txt style={{ flex: 1 }}>
              {options.find((o) => o.id === value)?.name ||
                "Choose " + label.toLowerCase()}
            </Txt>
            <Icon name="chevron" size={18} />
          </View>
        </Touch>
      </Card>
      <Modal visible={open} onRequestClose={() => setOpen(false)}>
        <Screen>
          <PageHeader title={label} back={() => setOpen(false)} />
          <View style={{ gap: 8 }}>
            {options.map((o) => (
              <Button
                key={o.id}
                title={(value === o.id ? "✓ " : "") + o.name}
                secondary
                onPress={() => {
                  onChange(o.id);
                  setOpen(false);
                }}
              />
            ))}
          </View>
        </Screen>
        <StripBar />
      </Modal>
    </View>
  );
}
export function Chips({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  const { colors } = useStudyTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 7 }}
    >
      {options.map((o) => (
        <Touch
          key={o}
          label={o}
          selected={value === o}
          onPress={() => onChange(o)}
          style={{
            paddingHorizontal: 15,
            paddingVertical: 8,
            backgroundColor: o === value ? colors.mint : colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <Txt>{o}</Txt>
        </Touch>
      ))}
    </ScrollView>
  );
}
export function DeadlineRow({
  item,
  now,
  zone,
}: {
  item: Deadline;
  now: number;
  zone: string;
}) {
  const { data: academics } = useCourses(),
    { data, save, refresh } = usePlanner();
  const { colors } = useStudyTheme();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const attempt = useRef<PlannerChange | null>(null);
  const saving = useRef(false);
  const overdue = deadlineOverdue(item, now);
  async function toggle() {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError("");
    attempt.current ??= {
      kind: "complete",
      id: item.id,
      done: !item.done,
      revision: data.revision,
      operation: randomUUID(),
    };
    try {
      await save(attempt.current);
      attempt.current = null;
    } catch (e) {
      setError((e as Error).message);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  return (
    <View style={{ gap: 8 }}>
      <Card
        style={{
          backgroundColor: overdue ? colors.dangerSurface : colors.surface,
          borderColor: overdue ? colors.danger : colors.border,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            padding: 8,
            gap: 3,
          }}
        >
          <Touch
            label={(item.done ? "Reopen " : "Complete ") + item.title}
            disabled={busy}
            onPress={() => void toggle()}
            style={{ alignItems: "center" }}
          >
            {busy ? (
              <ActivityIndicator />
            ) : (
              <View
                style={{
                  width: 25,
                  height: 25,
                  borderRadius: 13,
                  borderWidth: 1.5,
                  borderColor: overdue ? colors.danger : colors.secondary,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {item.done && <Icon name="check" size={18} />}
              </View>
            )}
          </Touch>
          <Touch
            label={"Edit " + item.title + ", " + deadlineLabel(item, now, zone)}
            onPress={() =>
              router.push({
                pathname: "/deadline-editor",
                params: { id: item.id },
              })
            }
            style={{ flex: 1, padding: 8, gap: 4 }}
          >
            <Txt variant="section" style={{ fontSize: 21 }}>
              {item.title}
            </Txt>
            <Txt variant="muted">
              {academics.courses.find((c) => c.id === item.courseId)?.name ||
                (item.courseId ? "Course unavailable" : "Personal")}
            </Txt>
            <Txt
              style={{
                fontSize: 14,
                color: overdue ? colors.danger : colors.secondary,
              }}
            >
              {deadlineLabel(item, now, zone)}
            </Txt>
            <Txt variant="small">
              {item.subtype || item.type}{item.type==='Exam'?(item.end?' ? Ends '+item.end:' ? Duration not set'):''}{item.location?' ? '+item.location:''}
              {item.done ? " · Done" : ""}
            </Txt>
          </Touch>
          <Icon name="chevron" size={18} />
        </View>
      </Card>
      {!!error && (
        <>
          <Notice error>{error}</Notice>
          <Button
            title="Reload before retry"
            secondary
            onPress={() => {
              void refresh().then(() => {
                attempt.current = null;
              });
            }}
          />
        </>
      )}
    </View>
  );
}
