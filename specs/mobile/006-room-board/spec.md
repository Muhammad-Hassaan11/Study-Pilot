# Phase 6: Private rooms, invitations, and shared task board

**Created:** 2026-10-07  
**Status:** Functional implementation in progress; see [tasks](tasks.md) and [verification evidence and remaining release gates](verification.md). Not released.  
**Requirement prefix:** MP06  
**Depends on:** Phase 1 identity and named participation. Phases 2–3 are needed only for personal Overview integration; rooms must work without personal academic records.  
**Primary screens:** M11

Read the [mobile product specification](../spec.md), [visual and behavior contract](../frontend-spec.md), and this phase together. All shared quality requirements apply from the first functional increment. Phase numbers are mobile delivery organization, not web phase IDs, branches, or completed milestones.

## Outcome and scope

Create/join private rooms, establish equal member editing, and deliver the shared task board with canonical progress and safe invitation behavior.

**Canonical image sources:** [download (1).png](<../images/download%20%281%29.png>).

V/B/D/O keep the meanings defined in the shared specification: visible evidence, inherited behavior, adopted design default, and unresolved design. The detailed reference sections below retain those distinctions. Phase requirements make the deliverable testable; they do not claim that a screenshot proves persistence, permissions, or an unpictured screen design.

## Prioritized user journeys

### MP06-US-001 — Join a private project (P1)

A named guest or Google student creates or explicitly joins an invited room.

**Independent test:** Create a one-person room, join through invite, test ninth/tenth-member concurrency, and reject a nonmember room URL.

### MP06-US-002 — Coordinate shared tasks equally (P1)

Any current member assigns or changes shared work without requiring the creator.

**Independent test:** Complete another member's task and verify progress, completion actor, and credited owner.

### MP06-US-003 — See trustworthy project progress (P1)

A member switches task status lists and sees one consistent room total.

**Independent test:** Use six tasks with three Done, then reopen/delete one and verify counts and attribution.

## Detailed screen and visual requirements

### M11 — Project room: Board

**Reference:** Image 6 left.

**V:** Brand header and SA avatar. Back row “Project rooms”, overflow ellipsis at right. Large Campus Sustainability title, Environmental Studies subtitle. Member avatars SA/AK/MC/OH and “4 members” pill. People icon with “Everyone can edit”; outlined “Copy invite link”. Dark calendar banner “Final submission · 9 Oct, 17:00”, mint “3 days left”. Progress panel: Progress, “3 of 6 tasks done”, half-filled mint bar, 50%. Internal navigation Board (mint selected), Library, Reminders, Chat. Status selector To do (2) selected / Doing (1) / Done (3). Two task cards:

- Empty checkbox, Write introduction, AK avatar, “Ali Khan · Tomorrow, 17:00”, right overflow.
- Empty checkbox, Prepare speaker notes, OH avatar, “Omar Hassan · 7 Oct, 17:00”, right overflow.

Dark full-width “+ Add task”. Upcoming reminder card: calendar, Upcoming reminder, Presentation practice, “Thu, 8 Oct · 18:00”, chevron. Rooms tab selected.

**B:** Membership gates every read/write/reference. All current members may edit shared work; owner and acting member are distinct. Room progress counts Done/nondeleted total regardless of selected status. Status selector counts match its lists. Checkbox completes one task; explicit controls support To do/Doing/Done and reopening. Task form requires title, due date/time, owner or Unassigned, and status. Copy invite copies only on user action and reports success/failure; never sends an invitation itself. Reminder preview comes from structured events. Unfinished tasks sort due ascending; Done sorts latest completion. Maximum ten current members under existing product rules.

**D:** Overflow opens named actions rather than an unlabeled destructive gesture. Room Activity access can be offered through overflow, satisfying the existing activity requirement without adding an unpictured fifth internal tab. Do not invent room delete/member removal powers while policy is unresolved. No tasks means “No tasks yet”, no fabricated 0/0 percentage. Reopening/deleting tasks updates all preview counts after successful mutation. Losing membership immediately removes private content and ends updates.

## Functional requirements

- **MP06-FR-001:** Render M11's room identity, subject, member avatars/count, Everyone can edit, Copy invite, final-submission banner, progress panel, internal navigation, status counts, task cards, Add task, and Rooms selected.
- **MP06-FR-002:** Room creation requires trimmed name 1–100 characters, subject, exact final deadline/timezone, and a named identity. Room plus creator membership is atomic; a one-person room is valid and no personal course is required.
- **MP06-FR-003:** Discovery is invitation-only. Authentication preserves invite context but joining requires explicit action. Before joining expose only permitted room name/subject, never tasks/member names/files/messages.
- **MP06-FR-004:** Enforce at most ten active members atomically; simultaneous final-slot joins yield exactly one success. Existing member join is idempotent. Invalid/full/revoked invite gives a truthful failure.
- **MP06-FR-005:** Require current membership for all room reads/writes/deep links/live updates. Display-only Leader attribution never grants exclusive ordinary editing rights.
- **MP06-FR-006:** Current members may copy the invite on deliberate tap; show copied only after clipboard success and offer selectable fallback on failure. No external invitation message is sent automatically.
- **MP06-FR-007:** Tasks require trimmed title 1–160 characters, due time, To do/Doing/Done, and one current member or Unassigned. Nonowners can edit/complete. Past/post-final due times warn before intentional save.
- **MP06-FR-008:** Support every status transition and reopening through explicit controls; dragging is optional. Distinguish opening task from checkbox completion and overflow actions.
- **MP06-FR-009:** Counts use nondeleted tasks; room progress is Done/total independent of filter. Empty room says No tasks yet rather than a misleading 0/0 percentage. A passed deadline or 100% never auto-submits or closes room.
- **MP06-FR-010:** Unfinished lists sort due ascending; Done sorts latest completion with stable tie-breaking. Preserve user status selection after changes and explain an empty filtered list.
- **MP06-FR-011:** Record completion actor separately from owner-at-latest-completion credit. Reopening/deletion removes current credit; later owner changes do not rewrite completion credit.
- **MP06-FR-012:** Detect stale shared edits and retain draft/current values; deleted targets cannot be recreated by late saves. Soft-delete/restore is enabled only under the configured finite recovery policy.
- **MP06-FR-013:** Provide Activity access through overflow. Library/Reminders/Chat destinations become enabled with Phase 7, and the upcoming reminder card uses a real structured event only when available.
- **MP06-FR-014:** Membership loss clears private content and terminates subscriptions. Creator/final-member departure, member removal, invite rotation, and room deletion remain gated by actual policy.

## Supporting surfaces and validation

Unpictured Rooms root supports list/empty/create/join. Join shows capacity and explicit membership action without leaking room content. Task editor exposes title, owner/Unassigned, due date/time/timezone, status, save/cancel. Overflow labels actions; no unapproved destructive room controls.

All editors distinguish pristine, dirty, saving, saved, failed, and conflicting state. Keep permanent labels and show actionable inline errors; focus/scroll the first invalid field. On recoverable failure retain the draft and last canonical values. Retry repeats one logical operation. Never navigate away with a false Saved indication or silently discard a dirty draft.

## Data and consistency contract

Room, active membership, invitation, task revision/status/due/owner, completion actor/credited owner, deletion/recovery state, progress summary, attributable activity.

These are business concepts, not database/API choices. Use stable IDs and authorized canonical data; sample titles never identify ownership. A saved mutation updates all already-released dependent views, while later integrations remain explicitly staged. Draft values never overwrite valid summaries before acceptance. Late responses after deletion/account switch/access loss cannot restore obsolete protected data.

## Acceptance scenarios

| ID | Given | When | Then |
|---|---|---|---|
| MP06-AC-001 | No personal courses | Named guest creates room | One-member private room and creator membership are created together. |
| MP06-AC-002 | Nine members and two concurrent joins | Both request last slot | Exactly one succeeds; member count never exceeds ten. |
| MP06-AC-003 | Nonmember knows room identifier | They open room/deep link | No private content, member names, or invite token leaks. |
| MP06-AC-004 | Six tasks with three Done | Board opens | Progress 3/6=50%, status counts 2/1/3; filter does not change total. |
| MP06-AC-005 | Ali owns a task | Sara completes it | Sara is recorded actor; Ali receives current owner-at-completion credit. |
| MP06-AC-006 | Done task reopened | Mutation succeeds | Done count/progress/current credit decrease once while history remains. |
| MP06-AC-007 | Stale task draft or deleted target | Save is attempted | Draft survives conflict; deleted task is not recreated. |
| MP06-AC-008 | Clipboard write fails | Copy invite is tapped | No false Copied state; selectable fallback is offered. |

## Edge cases and shared states

Invalid/full/revoked invite; unnamed guest; duplicate join; departed owner; no tasks; all Done; final deadline passed; task due after final; stale edit; deleted task; member loss mid-save; creator/last-member departure; expired restore window.

Also exercise initial loading, truly empty, filtered empty, partial setup, recoverable failure, offline/stale, saving, conflicting edits, unavailable/deleted targets, session expiry, and denied access where applicable. A failed optional module must not blank working modules. Initial scope disables offline writes while retaining safe drafts; no silent offline mutation queue is introduced.

## Measurable success criteria

**MP06-SC-001:** All capacity, membership-denial, count, ownership/actor, and retry fixtures pass. Target second-member visibility within two seconds in 95/100 supported online updates; initial representative room usable within three seconds in 95/100 runs. Report native measurement profile separately.

**MP06-SC-002:** Every phase acceptance scenario passes with retained evidence; visual review records reference filename/crop, device, logical viewport, OS, text scale, theme, clock/timezone, and fixture revision. No essential action is lost at 320 logical width or 200% text. All released controls have meaningful accessible names and minimum 44×44 targets.

**MP06-SC-003:** All saved-change, retry, protected-data, and return-navigation cases applicable to this phase remain correct after reopening. A screenshot-only result is not sufficient evidence of functional completion.

## Decisions and release gates

Resolve creator/final-member lifecycle, removal/rotation policy, finite recovery duration, and shared-content retention before affected actions ship. No privilege may be inferred from creator status.

Unpictured layouts and explicit defaults can be reviewed during design/implementation preparation. Policy-dependent operations must remain gated until their real policy exists. This documentation request neither deploys the app nor selects a storage/authentication/notification provider.

## Exclusions

No public discovery, teacher/admin student roles, creator-only ordinary edits, external invite sending, effort scoring, auto-submission, or unapproved room archive/delete.

## Traceability and exit evidence

M11, M01 room preview after integration; MOB-019/020; MOB-AC-12/14/18/20; product Phase 5 board/membership requirements.

Review [phase checklist](checklists/requirements.md). Exit requires the complete visual slice and supporting flows for the released scope, passing acceptance evidence, meaningful persistence/retry/accessibility checks, and no unresolved correctness/privacy/data-loss defect. A later integration phase does not postpone this phase's quality requirements.
