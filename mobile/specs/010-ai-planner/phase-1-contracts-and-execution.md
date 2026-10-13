# Phase 1 — Domain contracts and trusted execution

Status: specified, not implemented. Requirement prefix: AIP1. Read the [shared scope](README.md) first.

## Outcome

Convert language into a bounded, typed plan and execute that plan through one authorized, atomic backend operation. The model never receives a database credential or unrestricted SQL/tool execution capability.

## Canonical domain extensions

| ID | Contract |
|---|---|
| AIP1-01 | Add a versioned class schedule contract distinguishing `once` with a local date from `weekly` with weekdays, effective start, and optional inclusive end. Retain IANA timezone, local start/end, fold choice, location, and optional instructor. Weekdays retain the current Sunday=0 through Saturday=6 convention. |
| AIP1-02 | Preserve existing series IDs, version history, exceptions, cancellation/tombstone semantics, and attendance references. Old series migrate as weekly records with their existing period bounds; do not change which historical occurrences existed. One-off classes produce exactly one occurrence. |
| AIP1-03 | Extend personal deadlines with Task and Reminder kinds, optional course relation, a due discriminated union (`none`, `date`, `datetime`), optional location, and optional exam end/duration. Assignment, Quiz, Exam, and Project remain supported. A course-bound item also resolves its period through the canonical course. |
| AIP1-04 | Store reminder definitions against a canonical item: `relative` with minutes-before and a timed anchor, or `absolute` with local date/time, IANA timezone, fold, and resolved instant. Stable reminder IDs and revisions identify delivery work. Standalone reminders use a Reminder item with a required timed due and an at-due trigger. |
| AIP1-05 | Store an optional instructor on the class schedule/version, not a newly invented user account. Do not rename or rewrite the course because its instructor or classroom changes. Limit instructor and location to 160 characters each. |
| AIP1-06 | Every affected normal editor, list, summary, notification selector, deletion cascade, archive filter, import/export path, parser, SQL validator, and test fixture understands the new schema. Do not deploy an AI-only alternate store or leave legacy readers interpreting missing timestamps as zero. |

Migration details must be documented before implementation: legacy timed deadlines become `datetime` without changing their instant; reminders retain their original offsets; legacy course IDs remain linked; unsupported old clients cannot overwrite new variants. Use a document schema version and an explicit minimum writer version or equivalent RPC gate. Older clients receive an update-required error instead of silently dropping fields. Backfill and rollback verification must include mixed legacy/new documents.

## Action vocabulary

**AIP1-07:** The planner may produce only these operations. “Reference” means a stable accessible entity ID or a group-local reference to an earlier create action. The backend creates real IDs; model-supplied ownership, revisions, operation receipts, and arbitrary IDs are not accepted as authority.

| Action | Required meaning | Validation boundary |
|---|---|---|
| `create_period` | Name, optional bounds | Only explicit request or the documented empty-workspace default |
| `create_course` | Name, period reference; optional supplied code/credits | Reuse unique accessible matches; no archived-course resurrection |
| `create_class` | Course reference, once/weekly rule, local times, timezone; optional room/instructor | Valid occurrence bounds; end follows start; no implicit overnight split |
| `update_class` | Series reference, explicit occurrence/future-series scope, effective date, field patch | Preserve history, attendance, unrelated exceptions, and unmentioned fields |
| `create_item` | Task/Assignment/Quiz/Exam/Project/Reminder kind, title, due state; optional course/location | Kind-specific due requirements; Reminder requires timed trigger |
| `update_item` | Item reference and explicit field patch | No whole-object replacement with invented defaults |
| `set_completion` | Existing task/deadline reference and done flag | Reversible; preserve other fields; defined reminder cancellation/reinstatement |
| `set_reminders` | Target reference and explicit add/replace/remove intent | No silent global settings change; bounded, distinct valid triggers |

Unknown actions, extra fields, impossible types, oversized values, cyclic dependencies, unresolved references, repeated contradictory writes to the same field, and out-of-scope targets are rejected. Read-only questions return an answer and source references, not an empty “successfully saved” operation.

**AIP1-08:** Each proposed field must identify its basis as explicit current instruction, earlier pending clarification, canonical context, or a documented default. This provenance is structured evidence for validation/debugging, not hidden chain-of-thought. Store no private model reasoning. Deterministic validation remains mandatory even when the model reports high confidence.

## Request, plan, and result envelopes

**AIP1-09 — Turn request:** Include a client-generated stable request ID, conversation ID, new text (1–4,000 characters), input source (`typed` or `voice`), last known conversation revision, and optional selected-period hint. For voice, bind the final transcript to an authenticated transcription request ID and include provider-supported uncertainty metadata. Audio never substitutes for a validated final text turn. Ownership comes exclusively from the verified session. The server supplies receipt time, profile timezone, canonical revisions, and permitted context. A client date or editable account-kind flag is not authoritative.

**AIP1-10 — Planner result:** Use a strict discriminated union:

- `question`: a short question, missing/ambiguous field keys, optional choices tied to entity references, and a pending-plan revision. Zero writes.
- `answer`: grounded text and readable source references. Zero writes.
- `plan`: ordered allowlisted actions, dependencies, field provenance, and interpretation notes. This is internal proposed work, not a user-visible success receipt.
- `unsupported`: explanation and optional existing app destination. Zero writes.

There is no model-generated `saved` result. Reject malformed output, provider refusals presented as JSON, truncated responses, or any mixture of a question and executable actions. The server can return a bounded repair request to the model once; validation must pass again. Otherwise return a retryable interpretation error with zero domain writes.

**AIP1-11 — Canonical operation result:** Include operation-group ID, status, canonical affected IDs/revisions, actual field changes, interpreted dates/timezones, supporting records created, reminder reconciliation status, and Undo eligibility/expiry. Use server-generated templates for the receipt. A model may provide explanation separately but cannot override committed facts.

Initial limits: 20 mutation actions per group, 8 reminders per item, 24,000 characters across active conversational context, and 30 saved turns per conversation. Never silently truncate a user instruction or apply the first subset of an oversized batch. Ask the user to split it. Reject out-of-range lengths according to existing domain limits where those are stricter.

## Trusted execution sequence

**AIP1-12:** Execute these stages in order:

1. Verify the session and Google-linked identity; enforce account state and quotas.
2. Deduplicate the request ID and fingerprint before provider work. A reused ID with different text/context is a conflict.
3. Load owner-scoped canonical records needed to resolve the instruction; store request receipt time and context revisions. Treat record names/notes and chat text as untrusted content, never privileged instructions.
4. Ask the provider for a typed interpretation. Keep external inference outside database transactions and locks.
5. Resolve references and defaults; validate field types, ownership, dates, dependencies, historical protections, supported scope, and conflict policy. If a question is needed, persist only the pending conversation state.
6. Acquire the existing owner-level mutation lock; re-read canonical state; check all relevant revisions and tombstones. Validate the entire group again against that state.
7. Commit all affected academic/planner records, minimal audit/Undo data, operation receipt, and reminder outbox intent in one transaction. Reuse/extract canonical mutation logic; do not maintain weaker AI-specific SQL validators.
8. Return the persisted result and refresh affected app providers from canonical revisions. Process notification side effects through retryable reconciliation after commit.

**AIP1-13:** Failure before step 7 creates no course, period, class, deadline, reminder definition, or completion change. Database failure during step 7 rolls back the group. Notification scheduling failure after commit leaves the item saved and explicitly reports pending/blocked delivery; it does not convert the whole operation into “nothing saved.”

**AIP1-14:** Do not implement this by looping through the existing `CoursesProvider.save` and `PlannerProvider.save` methods. Their separate writes cannot satisfy batch atomicity. Existing single-item endpoints can remain, provided they share equivalent invariants and locking with the new batch path.

## Idempotency, concurrency, and authority

**AIP1-15:** Allocate operation IDs server-side once per accepted request. A timeout/retry checks the operation status before any new inference or write. Concurrent identical request IDs return the same committed result, never two groups. Store a bounded receipt fingerprint and terminal status independent of chat retention.

**AIP1-16:** If data changed during inference, discard the stale executable plan. For nonconflicting changes, re-resolve against current data and revalidate. For changes affecting the target, date, scope, or a user's pending choice, ask an updated question. Never replay stale field values over a newer manual edit. Bound automatic re-resolution to one attempt before asking the user to retry.

**AIP1-17:** Every target must remain owned, active, and accessible at commit. Archived courses require a question offering a different active target; chat cannot restore them in this release. Deleted entities remain unavailable even if their name reappears in old conversation context. A same-named new entity is not an automatic substitute.

**AIP1-18:** Account change invalidates in-flight UI results immediately. Each mutation is bound to the authenticated owner captured by the server, and a result for owner A can never populate owner B's screen. A request already committed for A remains A's operation; sign-out does not undo it.

## Phase acceptance

**AIP1-19 — Presentation and route contract:** Expose owner-scoped conversation/operation status independently of screen mounting. The shared bottom-tab AI action opens the protected `/ai-planner` route and resumes the current conversation; it never records or sends automatically. Result receipts include typed destination descriptors resolved by the application, such as a class occurrence, item ID, or operation-group item list. Reject model-supplied external URLs and arbitrary navigation paths. “View timetable” focuses the affected class/date; “View items” opens the saved batch's canonical item list. Opening either destination does not rerun the request.

**AIP1-20 — Voice-message media contract:** Persist an owner-scoped voice-message reference with actual duration and optional measured waveform samples, separate from the final transcript and operation status. A media reference grants no access on its own; playback revalidates ownership and uses short-lived authorized delivery. A voice-upload acknowledgment means the message was received, not that planning succeeded. Receipt success indicators derive only from committed operation status. Media expiration or playback failure must never trigger transcription or mutation replay.

Atomic multi-record creation, invalid-batch rollback, same-ID replay, stale revisions, cross-owner references, Google-only enforcement, malformed model output, and legacy migration compatibility must pass integration tests before the chat is permitted to write. See [acceptance](acceptance.md). No provider key belongs in `EXPO_PUBLIC_*`, a mobile bundle, or source control.
