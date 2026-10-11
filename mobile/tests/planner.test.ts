import test from "node:test";
import assert from "node:assert/strict";
import {
  applyPlannerChange,
  emptyPlanner,
  occurrenceOn,
  occurrences,
  parsePlanner,
  summary,
  validateDeadline,
  type ClassDraft,
  type DeadlineDraft,
  type PlannerChange,
} from "../src/features/planner/model.ts";
import {
  addDays,
  dueLabel,
  localCandidates,
  localParts,
  monday,
  resolveLocal,
} from "../src/features/planner/time.ts";
import { emptyAcademics } from "../src/features/courses/model.ts";
const academics = {
  ...emptyAcademics("student"),
  periods: [
    { id: "fall", name: "Fall", start: "2026-10-01", end: "2026-12-31" },
  ],
  courses: [
    {
      id: "math",
      name: "Calculus II",
      periodId: "fall",
      code: "MATH201",
      credits: "3",
      color: "",
      archived: false,
    },
  ],
};
const now = Date.parse("2026-10-06T04:35:00Z");
const classDraft: ClassDraft = {
  courseId: "math",
  periodId: "fall",
  days: [2, 4],
  start: "10:00",
  end: "11:30",
  timezone: "Asia/Karachi",
  room: "B-204",
  fold: "",
  cancelled: false,
};
const deadline: DeadlineDraft = {
  title: "Database schema",
  courseId: "math",
  type: "Assignment",
  subtype: "",
  date: "2026-10-07",
  time: "17:00",
  timezone: "Asia/Karachi",
  fold: "",
  notes: "",
  reminders: [1440, 180],
};
const create: PlannerChange = {
  kind: "class",
  id: "series",
  operation: "create",
  revision: 0,
  from: "2026-10-01",
  draft: classDraft,
};
const initial = () =>
  applyPlannerChange(emptyPlanner("student"), create, academics, now);
test("MP03 AC001/006: exact 25-minute next class and Monday–Sunday counters", () => {
  let d = initial();
  for (const [index, date] of [
    "2026-10-05",
    "2026-10-07",
    "2026-10-08",
    "2026-10-12",
  ].entries())
    d = applyPlannerChange(
      d,
      {
        kind: "deadline",
        id: "d" + index,
        operation: "d" + index,
        revision: d.revision,
        draft: { ...deadline, date },
      },
      academics,
      now,
    );
  const view = summary(d, now, "Asia/Karachi");
  assert.equal((view.next!.startAt - now) / 60000, 25);
  assert.equal(view.classesToday, 1);
  assert.equal(view.weekDeadlines.length, 3);
  assert.equal(view.overdue.length, 1);
  assert.equal(
    dueLabel(d.deadlines[1].due, now, "Asia/Karachi"),
    "Tomorrow · 17:00",
  );
  assert.equal(
    summary(d, now + 25 * 60000, "Asia/Karachi").next!.id,
    view.next!.id,
  );
});
test("AC002: overlaps and same-course duplicates retain both identities", () => {
  const d = applyPlannerChange(
    initial(),
    { ...create, id: "other", operation: "other", revision: 1 },
    academics,
    now,
  );
  const list = occurrences(d, "2026-10-06", "2026-10-06", "Asia/Karachi");
  assert.equal(list.length, 2);
  assert.ok(list.every((o) => o.conflict));
  assert.notEqual(list[0].id, list[1].id);
});
test("AC003: future versions preserve historical identity, time, and period bounds", () => {
  const d = initial(),
    original = occurrenceOn(d.series[0], "2026-10-06");
  const next = applyPlannerChange(
    d,
    {
      ...create,
      operation: "future",
      revision: 1,
      from: "2026-10-08",
      draft: { ...classDraft, start: "11:00", end: "12:30" },
    },
    academics,
    now,
  );
  assert.deepEqual(occurrenceOn(next.series[0], "2026-10-06"), original);
  assert.equal(occurrenceOn(next.series[0], "2026-10-08")!.start, "11:00");
  assert.equal(occurrenceOn(next.series[0], "2027-01-05"), null);
  assert.throws(
    () =>
      applyPlannerChange(
        d,
        { ...create, revision: 1, operation: "bad", from: "2026-10-06" },
        academics,
        now,
      ),
    /Future changes/,
  );
});
test("single cancellation stays explicit and does not cancel recurrence", () => {
  const d = initial();
  const next = applyPlannerChange(
    d,
    {
      kind: "occurrence",
      id: "series",
      operation: "cancel",
      revision: 1,
      draft: {
        date: "2026-10-06",
        start: "10:00",
        end: "11:30",
        room: "B-204",
        fold: "",
        cancelled: true,
      },
    },
    academics,
    now,
  );
  assert.equal(summary(next, now, "Asia/Karachi").classesToday, 0);
  assert.equal(occurrenceOn(next.series[0], "2026-10-06")!.cancelled, true);
  assert.equal(occurrenceOn(next.series[0], "2026-10-08")!.cancelled, false);
});
test("past and in-progress sessions cannot be rewritten", () => {
  const d = initial(),
    change: PlannerChange = {
      kind: "occurrence",
      id: "series",
      operation: "edit",
      revision: 1,
      draft: {
        date: "2026-10-06",
        start: "12:00",
        end: "13:00",
        room: "",
        fold: "",
        cancelled: false,
      },
    };
  assert.throws(
    () =>
      applyPlannerChange(
        d,
        change,
        academics,
        Date.parse("2026-10-06T05:00:00Z"),
      ),
    /Historical and in-progress/,
  );
});
test("AC004: due-now equality is pending upcoming and becomes overdue after time advances", () => {
  const d = applyPlannerChange(
      emptyPlanner("student"),
      {
        kind: "deadline",
        id: "d",
        operation: "d",
        revision: 0,
        draft: deadline,
      },
      academics,
      now,
    ),
    due = d.deadlines[0].due;
  assert.equal(summary(d, due, "Asia/Karachi").overdue.length, 0);
  assert.equal(summary(d, due + 1, "Asia/Karachi").overdue.length, 1);
  assert.equal(dueLabel(due, due, "Asia/Karachi"), "Due now");
});
test("AC005: lost-response retries create and complete once; stale/altered retries fail", () => {
  const d = initial();
  assert.deepEqual(applyPlannerChange(d, create, academics, now), d);
  assert.throws(
    () =>
      applyPlannerChange(d, { ...create, from: "2026-10-03" }, academics, now),
    /different data/,
  );
  assert.throws(
    () =>
      applyPlannerChange(d, { ...create, operation: "new" }, academics, now),
    /changed elsewhere/,
  );
  const withDeadline = applyPlannerChange(
    d,
    { kind: "deadline", id: "d", operation: "d", revision: 1, draft: deadline },
    academics,
    now,
  );
  const complete: PlannerChange = {
    kind: "complete",
    id: "d",
    operation: "complete",
    revision: 2,
    done: true,
  };
  const saved = applyPlannerChange(withDeadline, complete, academics, now);
  assert.equal(saved.deadlines[0].done, true);
  assert.equal(saved.deadlines[0].reminderRevision, 2);
  assert.deepEqual(applyPlannerChange(saved, complete, academics, now), saved);
  assert.equal(saved.deadlines.length, 1);
  assert.equal(
    applyPlannerChange(
      saved,
      { ...complete, revision: 3, operation: "reopen", done: false },
      academics,
      now,
    ).deadlines[0].done,
    false,
  );
});
test("DST gaps reject; folds require explicit choice; non-hour offsets round-trip", () => {
  assert.throws(
    () => resolveLocal("2026-03-08", "02:30", "America/New_York"),
    /does not exist/,
  );
  assert.throws(
    () => resolveLocal("2026-11-01", "01:30", "America/New_York"),
    /happens twice/,
  );
  const early = resolveLocal(
      "2026-11-01",
      "01:30",
      "America/New_York",
      "earlier",
    ),
    late = resolveLocal("2026-11-01", "01:30", "America/New_York", "later");
  assert.equal(late - early, 3600000);
  assert.equal(
    localCandidates("2026-10-06", "10:00", "Asia/Kathmandu")[0],
    Date.parse("2026-10-06T04:15:00Z"),
  );
});
test("display timezone shifts preserve due instants and recurrence local times", () => {
  const d = applyPlannerChange(
    initial(),
    { kind: "deadline", id: "d", operation: "d", revision: 1, draft: deadline },
    academics,
    now,
  );
  const before = JSON.stringify(d);
  summary(d, now, "America/Los_Angeles");
  assert.equal(JSON.stringify(d), before);
  const list = occurrences(
    d,
    "2026-10-05",
    "2026-10-05",
    "America/Los_Angeles",
  );
  assert.equal(list.length, 1);
  assert.equal(
    localParts(list[0].startAt, "America/Los_Angeles").time,
    "22:00",
  );
});
test("invalid times, reminders, ownership, and damaged storage never replace canonical data", () => {
  assert.throws(() =>
    applyPlannerChange(
      emptyPlanner("student"),
      { ...create, draft: { ...classDraft, end: "09:00" } },
      academics,
      now,
    ),
  );
  assert.ok(
    validateDeadline({ ...deadline, reminders: [0, 1440, 1440] }, academics)
      .reminders,
  );
  assert.ok(
    validateDeadline({ ...deadline, courseId: "other-account" }, academics)
      .courseId,
  );
  assert.throws(() => parsePlanner(JSON.stringify(initial()), "another-owner"));
  assert.throws(() => parsePlanner("{broken", "student"));
  assert.deepEqual(
    parsePlanner(JSON.stringify(initial()), "student"),
    initial(),
  );
});
test("cross-month week and calendar arithmetic are independent of host timezone", () => {
  assert.equal(monday("2026-11-01"), "2026-10-26");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
});
test("AC007: empty planner and optional modules do not invent data", () => {
  const d = summary(emptyPlanner("student"), now, "Asia/Karachi");
  assert.equal(d.next, undefined);
  assert.equal(d.classesToday, 0);
  assert.deepEqual(d.weekDeadlines, []);
});
