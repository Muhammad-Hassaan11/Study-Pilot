import { useEffect, useRef, useState } from "react";
import { randomUUID } from "expo-crypto";
import { Button, Notice, Txt } from "@/components/ui";
import { useDraftGuard } from "../courses/components";
import { usePlanner } from "./provider";
import { type PlannerChange } from "./model";
export function usePlannerEditor(
  draft: unknown,
  finish: () => void,
  targetId: string,
) {
  const { data, save, refresh } = usePlanner();
  const [baseline] = useState(JSON.stringify(draft)),
    [revision, setRevision] = useState(data.revision);
  const [error, setError] = useState(""),
    [saving, setSaving] = useState(false),
    [saved, setSaved] = useState(false);
  const attempt = useRef<PlannerChange | null>(null),
    busy = useRef(false);
  const guard = useDraftGuard(
    !saved && baseline !== JSON.stringify(draft),
    saving,
  );
  useEffect(() => {
    if (saved) finish();
  }, [saved, finish]);
  async function submit(candidate: PlannerChange) {
    if (busy.current) return;
    const value = { ...candidate, revision, operation: "" };
    if (
      !attempt.current ||
      JSON.stringify({ ...attempt.current, operation: "" }) !==
        JSON.stringify(value)
    )
      attempt.current = { ...value, operation: randomUUID() };
    busy.current = true;
    setSaving(true);
    setError("");
    try {
      await save(attempt.current);
      setSaved(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }
  const conflict = revision !== data.revision;
  const currentDeadline = data.deadlines.find((d) => d.id === targetId),
    currentClass = data.series.find((s) => s.id === targetId)?.versions.at(-1);
  const feedback = (
    <>
      {!!error && (
        <>
          <Notice error>{error}</Notice>
          <Button
            title="Reload saved data (keep draft)"
            secondary
            disabled={saving}
            onPress={() => void refresh()}
          />
        </>
      )}
      {conflict && (
        <>
          <Notice>
            Saved planner data changed. Review the current saved record below
            before applying your draft.
          </Notice>
          <Txt variant="small">
            {currentDeadline
              ? currentDeadline.title +
                " · " +
                currentDeadline.date +
                " · " +
                currentDeadline.time +
                " · " +
                (currentDeadline.done ? "Done" : "Pending")
              : currentClass
                ? currentClass.start +
                  " – " +
                  currentClass.end +
                  " · " +
                  currentClass.room +
                  " · From " +
                  currentClass.from
                : "Other records in your planner changed."}
          </Txt>
          <Button
            title="Use my draft with latest saved data"
            secondary
            onPress={() => {
              setRevision(data.revision);
              attempt.current = null;
              setError("");
            }}
          />
        </>
      )}
    </>
  );
  return { submit, saving, conflict, feedback, guard, setError };
}
