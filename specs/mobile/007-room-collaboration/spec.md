# Phase 7: Room chat, Library, reminders, and activity

**Created:** 2026-10-07  
**Status:** Implementation reviewed; see [current audit](../implementation-audit.md). Remaining native and hosted release gates are not declared complete.  
**Requirement prefix:** MP07  
**Depends on:** Phase 6 room membership, task identity, live-update boundary, and progress. Phase 1 account isolation; Phase 3 time rules.  
**Primary screens:** M12

Read the [mobile product specification](../spec.md), [visual and behavior contract](../frontend-spec.md), and this phase together. All shared quality requirements apply from the first functional increment. Phase numbers are mobile delivery organization, not web phase IDs, branches, or completed milestones.

## Outcome and scope

Complete the room's four internal destinations with live chat, safe task/resource references, pinning, private Library, structured reminders, attributable Activity, and supported report intake.

**Canonical image sources:** [download (1).png](<../images/download%20%281%29.png>).

V/B/D/O keep the meanings defined in the shared specification: visible evidence, inherited behavior, adopted design default, and unresolved design. The detailed reference sections below retain those distinctions. Phase requirements make the deliverable testable; they do not claim that a screenshot proves persistence, permissions, or an unpictured screen design.

## Prioritized user journeys

### MP07-US-001 — Discuss work without losing messages (P1)

A member sends plain text or room-scoped references and can retry failed sends.

**Independent test:** Fail and retry a message while reading older history; verify one saved message and stable reading position.

### MP07-US-002 — Keep useful resources together (P1)

A member shares a supported private resource and pins a useful message once.

**Independent test:** Concurrent pin attempts and interrupted upload verify deduplication, attribution, and honest file readiness.

### MP07-US-003 — Schedule practice explicitly (P2)

A member creates/reschedules/cancels a structured practice event and sees the same preview everywhere.

**Independent test:** Compare board/Overview/reminder detail, then reschedule before old alert time.

### MP07-US-004 — Inspect shared changes and report a problem (P2)

A member reads trustworthy actor/time history and submits a report to the configured operator.

**Independent test:** Verify immutable activity and real receipt without fabricating resolution.

## Detailed screen and visual requirements

### M12 — Project room: Chat

**Reference:** Image 6 right.

**V:** Top back chevron, Campus Sustainability title, Room chat subtitle; folder/Library action and overflow right. No brand tile and no bottom tabs. Chronological messages have left member avatar and author/time row:

- MC / Maya Chen · 09:10: neutral pale bubble “The sources are in the Library.” Embedded white resource card with blue document icon, Research sources, Google Docs link, chevron. Mint outlined “Pin to Library” button with pin icon.
- SA / Sara Ahmed · 09:15: pale mint bubble “Let’s practise Thursday at 6.” Embedded white task card with empty checkbox, Build slides, “Sara Ahmed · Due 8 Oct”, chevron.
- AK / Ali Khan · 09:22: smaller neutral bubble “I’ll finish the introduction tomorrow.”

Composer fixed above safe area: paperclip, outlined pill placeholder “Message your group...”, circular mint send/paper-plane button. Empty space belongs to chat history, not fixed spacer heights.

**B:** Own messages are mint but remain in the illustrated left-aligned author layout. Render plain text and safe links. Blank/whitespace-only sends fail; proposed existing limit is 4,000 characters. Message states pending/sent/failed retain draft text and retry without duplication. References must be authorized and same-room; missing/deleted resources get an unavailable state. Pin creates one active Library note per source message, with original attribution, and never copies repeatedly on double tap. Pinning a message already referencing a Library resource must not duplicate that underlying resource. Task reference completion updates the canonical task and room counts. Casual chat about practice does not schedule a reminder.

**D:** Paperclip opens a resource/task attachment chooser within supported room capabilities, not unrestricted device attachment claims. Library header opens same room Library. Composer expands for multiline text without covering history or send; keyboard avoidance is required. Enter/newline behavior must be clear for external keyboards. Preserve older-history reading position; new messages offer a New messages jump instead of force-scrolling. No invented reactions, read receipts, typing state, or ordinary message edit/delete controls.

## Functional requirements

- **MP07-FR-001:** Render M12's back/room title/subtitle, Library and overflow actions, author/avatar/time rows, own mint versus other neutral bubbles, resource/task embeds, Pin to Library, and safe-area composer without bottom tabs.
- **MP07-FR-002:** Chat is plain text with safe links and proposed 4,000-character limit; reject whitespace-only sends. Show pending/sent/failed and deduplicate retries/reconnect without clearing unsent draft.
- **MP07-FR-003:** Keep per-room drafts isolated. Chronological paginated history uses trusted timestamps/stable ordering; loading older history or receiving new messages preserves reading position with a New messages affordance.
- **MP07-FR-004:** Task/resource references must resolve current authorized same-room identities. Missing/deleted targets become unavailable; no cross-room title or attachment may leak.
- **MP07-FR-005:** Pin one active Library note per source message, retaining original author/time and pin actor/time. Pinning a referenced resource must not duplicate that resource; removing a pin does not delete chat.
- **MP07-FR-006:** Library supports private files, safe HTTP/HTTPS links, and plain-text notes; show type/title/author/date and editor/time. Search titles/URLs/note bodies within the room, not arbitrary document contents.
- **MP07-FR-007:** Existing proposed file allowlist is PDF/PNG/JPEG/WebP/DOCX/XLSX/PPTX with cap 10,000,000 bytes. Validate actual content; expose uploading/cancelled/failed/ready accurately and recheck membership on retrieval.
- **MP07-FR-008:** Library upload/replacement records attribution and cannot become Ready before bytes and metadata agree. Access-revocation limitations of issued links must match actual delivery behavior.
- **MP07-FR-009:** Structured reminder types Task/Practice session/Meeting/Submission include title, exact time/timezone, optional same-room task, notes/location/safe link. Every current member may create/edit/cancel.
- **MP07-FR-010:** Separate Upcoming and Past, select nearest noncancelled event for board/Overview, and invalidate obsolete deliveries after reschedule/cancel/completion policy changes. Casual chat alone never creates a reminder.
- **MP07-FR-011:** Provide real in-app event alerts for current members once per event revision under the inherited room baseline; native closed-app delivery is Phase 8 and must not be implied by in-app state.
- **MP07-FR-012:** Activity preserves trusted actor/target/action/time for shared changes, joins, task transitions, pins, replacements, and recovery. Ordinary reads/clipboard use must not create duplicate noise.
- **MP07-FR-013:** Reports require current membership, reason, configured operator intake, and actual receipt. Apply the existing approved product moderation policy rather than inventing student moderation powers or promises of unattended review.
- **MP07-FR-014:** Reconnect reconciles authoritative task/resource/reminder/message states. Losing membership clears all room surfaces and ends subscriptions/download access; independent module failure remains local.
- **MP07-FR-015:** Composer remains usable with keyboard and enlarged text. Attachment action selects supported task/resource references; ordinary chat edits/deletes, reactions, presence, typing and receipts are not added.

## Supporting surfaces and validation

Library/Reminders/Activity/report layouts are unpictured but required. Reuse the card/field system: Library filter/search/create states; reminder upcoming/past and editor; read-only activity rows; report reason/receipt. Task-reference completion uses the same task action as Board.

All editors distinguish pristine, dirty, saving, saved, failed, and conflicting state. Keep permanent labels and show actionable inline errors; focus/scroll the first invalid field. On recoverable failure retain the draft and last canonical values. Retry repeats one logical operation. Never navigate away with a false Saved indication or silently discard a dirty draft.

## Data and consistency contract

Message and send identity, room-scoped reference, Library subtype/file transfer/pin provenance, structured reminder revision, per-member notification, immutable activity, report receipt.

These are business concepts, not database/API choices. Use stable IDs and authorized canonical data; sample titles never identify ownership. A saved mutation updates all already-released dependent views, while later integrations remain explicitly staged. Draft values never overwrite valid summaries before acceptance. Late responses after deletion/account switch/access loss cannot restore obsolete protected data.

## Acceptance scenarios

| ID | Given | When | Then |
|---|---|---|---|
| MP07-AC-001 | Message send fails | Retry uses retained draft | Exactly one canonical message appears with real author/time. |
| MP07-AC-002 | Older messages are being read | New message arrives | Reading position stays stable and New messages appears. |
| MP07-AC-003 | Two members pin same source | Both requests succeed/reconcile | One active Library pin remains with original/pin attribution. |
| MP07-AC-004 | File exactly at configured cap or one byte over | Upload is validated | Allowed valid file can become Ready; oversized/invalid file is rejected without false Ready. |
| MP07-AC-005 | Reference points outside room | Message/reference retrieval attempted | Denied without exposing private task/resource title. |
| MP07-AC-006 | Practice reminder rescheduled | Old time arrives | No obsolete alert is delivered; board and Overview show current revision. |
| MP07-AC-007 | Message says practise Thursday at 6 | No structured event is saved | No practice reminder is inferred or scheduled. |
| MP07-AC-008 | Membership revoked mid-chat/upload | View refreshes or reconnects | Private content clears and protected operations stop. |
| MP07-AC-009 | Report submitted | Configured intake accepts it | A real receipt appears; no fabricated moderation resolution is shown. |

## Edge cases and shared states

Whitespace/oversized text; offline send; duplicate pin; deleted source; unsafe URL; wrong-room task; interrupted/spoofed upload; revoked file access; same-name members; past reminder; timezone change; reconnect gaps; unconfigured operator; source removal requiring snapshot removal.

Also exercise initial loading, truly empty, filtered empty, partial setup, recoverable failure, offline/stale, saving, conflicting edits, unavailable/deleted targets, session expiry, and denied access where applicable. A failed optional module must not blank working modules. Initial scope disables offline writes while retaining safe drafts; no silent offline mutation queue is introduced.

## Measurable success criteria

**MP07-SC-001:** Message/pin/reconnect retry produces no duplicates; all cross-room and revoked-access tests deny disclosure. Target accepted shared updates visible to a second member within two seconds in 95/100 supported runs. A representative 100-task/200-resource/3,000-message room remains initially usable within three seconds in 95/100 runs.

**MP07-SC-002:** Every phase acceptance scenario passes with retained evidence; visual review records reference filename/crop, device, logical viewport, OS, text scale, theme, clock/timezone, and fixture revision. No essential action is lost at 320 logical width or 200% text. All released controls have meaningful accessible names and minimum 44×44 targets.

**MP07-SC-003:** All saved-change, retry, protected-data, and return-navigation cases applicable to this phase remain correct after reopening. A screenshot-only result is not sufficient evidence of functional completion.

## Decisions and release gates

Review supporting layouts, file allowlist/cap and link-revocation disclosures, operational moderation contact/access, finite recovery and retention. Placeholder operator/email values cannot constitute a launched report workflow.

Unpictured layouts and explicit defaults can be reviewed during design/implementation preparation. Policy-dependent operations must remain gated until their real policy exists. This documentation request neither deploys the app nor selects a storage/authentication/notification provider.

## Exclusions

No embedded external chat, video calls, read receipts/reactions, AI participant, document-content search, unrestricted file formats, automatic chat scheduling, or invented moderator role.

## Traceability and exit evidence

M12, M11 Library/Reminders/Chat/Activity and event card, M01 preview; MOB-019–022; MOB-AC-12/13/18/20; product Phase 5 collaboration and approved Phase 6 moderation policy.

Review [phase checklist](checklists/requirements.md). Exit requires the complete visual slice and supporting flows for the released scope, passing acceptance evidence, meaningful persistence/retry/accessibility checks, and no unresolved correctness/privacy/data-loss defect. A later integration phase does not postpone this phase's quality requirements.
