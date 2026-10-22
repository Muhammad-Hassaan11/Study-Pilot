# Phase 8: Notification delivery, cross-screen integration, and release verification

**Created:** 2026-10-07  
**Status:** Implementation reviewed; see [current audit](../implementation-audit.md). Remaining native and hosted release gates are not declared complete.  
**Requirement prefix:** MP08  
**Depends on:** Phases 1–7 for complete fourteen-screen journeys. Resolve only the policies relevant to capabilities actually released.  
**Primary screens:** Cross-screen verification of M01–M14; final M01/M13 integrations.

Read the [mobile product specification](../spec.md), [visual and behavior contract](../frontend-spec.md), and this phase together. All shared quality requirements apply from the first functional increment. Phase numbers are mobile delivery organization, not web phase IDs, branches, or completed milestones.

## Outcome and scope

Finish delivery preferences and notification center, integrate all released Overview/Settings summaries, and verify the complete mobile frontend across real states and platforms.

**Canonical image sources:** [all seven reviewed images](../images/README.md).

V/B/D/O keep the meanings defined in the shared specification: visible evidence, inherited behavior, adopted design default, and unresolved design. The detailed reference sections below retain those distinctions. Phase requirements make the deliverable testable; they do not claim that a screenshot proves persistence, permissions, or an unpictured screen design.

## Prioritized user journeys

### MP08-US-001 — Trust every summary (P1)

A student changes canonical data in one feature and sees the same accepted result in every relevant screen.

**Independent test:** Exercise all cross-screen mutations and inspect Overview, course details, lists, planner, and room embeds after save/reopen.

### MP08-US-002 — Control notifications honestly (P1)

A student deliberately enables supported device notifications, understands denied permission, and edits timing.

**Independent test:** Simulate permission allowed/denied/revoked and event reschedule/cancel without false enabled or delivered claims.

### MP08-US-003 — Use the complete app accessibly (P1)

A student completes primary journeys with large text, screen reader, keyboard, and slow/interrupted connectivity.

**Independent test:** Review all fourteen screens and supporting surfaces at documented viewport/device settings.

## Detailed screen and visual requirements

No new supplied screen is introduced. Review all fourteen screens and finish their staged integration. M01 retains its exact hierarchy with operational overdue exposure; M13 retains study/reminder/appearance/account sections with platform-correct delivery state. Use the reference conflict decisions rather than silently changing typography, icons, dates, or selected tab ownership.

## Functional requirements

- **MP08-FR-001:** Complete Overview with released classes, overdue/upcoming deadlines, attendance risk, and authorized room previews using canonical saved data; one failed section cannot blank functioning sections.
- **MP08-FR-002:** Complete M13 grading/goal/default/timing controls and platform-appropriate notification row; native label is Device notifications and web-only label is Browser notifications.
- **MP08-FR-003:** Keep in-app preference, platform permission, and actual supported delivery status distinct. Request OS permission only after explicit enabling; denied/revoked state offers accurate settings guidance without repeated prompts.
- **MP08-FR-004:** Notification center/unread bell uses real authorized records and destinations; mark/read state drives the dot. Unavailable/deleted targets return safely without leaking content.
- **MP08-FR-005:** Delivery implementation must document which events/offsets work foreground/background/closed-app on supported platforms; verify rather than assuming a local toggle guarantees delivery.
- **MP08-FR-006:** Use one logical reminder delivery per intended recipient/event revision/channel according to defined delivery policy; reschedule/cancel invalidates old pending notifications and departed members receive no future private alert.
- **MP08-FR-007:** Personal deadline completion and room event changes reconcile related pending delivery; past offsets, unavailable services, and denied permissions cannot claim future successful delivery.
- **MP08-FR-008:** Restore destination/period/course/room/filter/reading context consistently across tabs, Back, deep links, authentication and app resume; every visible control must resolve to an actual supported surface.
- **MP08-FR-009:** Review light/dark/system, normalized visual crops, long content, 320/390/430 logical widths, short screens, 200% text, keyboard avoidance, minimum targets, and native status/safe areas across all fourteen screens.
- **MP08-FR-010:** Verify VoiceOver/TalkBack labels/order/state, keyboard focus, exact dates, readable contrast, text equivalents for progress/status, and reduced-motion behavior. Countdown updates must not repeatedly announce noise.
- **MP08-FR-011:** Run independent arithmetic/ownership/retry/stale-edit/deletion tests from prior phases; no unresolved incorrect calculation, private disclosure, or data-loss defect can be waived by pixel similarity.
- **MP08-FR-012:** Record native performance profile, dataset, cold/return navigation and failures separately from web benchmarks. Targets from product are acceptance goals, not measurements already achieved.
- **MP08-FR-013:** Publish accurate launch limitations and operational policies for linking/deletion/shared retention, recovery, moderation and delivery. Release only the verified slice; a missing policy gates its affected action rather than inventing a promise.
- **MP08-FR-014:** Maintain a reference-to-phase-to-acceptance evidence matrix. Screenshot comparison verifies composition; functional, persistence and denial evidence independently verifies behavior.

## Supporting surfaces and validation

Notification center lists actual event/action destinations and unread status; permission-help explains current OS state. Timing editor exposes only supported offsets. Integration does not introduce unpictured forum/AI features or a new policy by implication.

All editors distinguish pristine, dirty, saving, saved, failed, and conflicting state. Keep permanent labels and show actionable inline errors; focus/scroll the first invalid field. On recoverable failure retain the draft and last canonical values. Retry repeats one logical operation. Never navigate away with a false Saved indication or silently discard a dirty draft.

## Data and consistency contract

Notification preference and real platform permission, per-recipient event-revision/channel delivery, notification/read state, canonical summary projection, release evidence record with device/fixture/source revision.

These are business concepts, not database/API choices. Use stable IDs and authorized canonical data; sample titles never identify ownership. A saved mutation updates all already-released dependent views, while later integrations remain explicitly staged. Draft values never overwrite valid summaries before acceptance. Late responses after deletion/account switch/access loss cannot restore obsolete protected data.

## Acceptance scenarios

| ID | Given | When | Then |
|---|---|---|---|
| MP08-AC-001 | Attendance/marks/task/deadline accepted changes | Return to all related summaries | Counts, advice, breakdown and progress agree with canonical state and after reopen. |
| MP08-AC-002 | OS denies device permission | Enable action finishes | No false enabled/delivery state; supported in-app preference remains distinct. |
| MP08-AC-003 | Reminder revision changes or member departs | Old scheduled notification would fire | Obsolete/private delivery is suppressed according to verified policy. |
| MP08-AC-004 | Large text and keyboard open | Complete deadline and chat journeys | Labels, edited field, Save/send and Back remain reachable with no essential clipping. |
| MP08-AC-005 | Slow room module fails | Overview opens | Personal planner remains functional; room has its own failure/retry state. |
| MP08-AC-006 | Account changes while requests run | Responses arrive late | Old private records and drafts do not repopulate the new identity. |
| MP08-AC-007 | All fourteen screens compared | Reference and implementation are normalized | Documented intentional corrections are distinguished from visual defects; no outer presentation footer/canvas appears in app. |

## Edge cases and shared states

Permission revoked externally; app resumed after midnight/timezone change; closed-app delivery unsupported; duplicate notifications after reconnect; missing target; cancelled reminder; member loss; system theme change; long translated-size English text; network partial failure; account switch; unconfigured report/deletion policy.

Also exercise initial loading, truly empty, filtered empty, partial setup, recoverable failure, offline/stale, saving, conflicting edits, unavailable/deleted targets, session expiry, and denied access where applicable. A failed optional module must not blank working modules. Initial scope disables offline writes while retaining safe drafts; no silent offline mutation queue is introduced.

## Measurable success criteria

**MP08-SC-001:** All twenty MOB-AC scenarios and each phase's acceptance cases pass for the released scope with recorded evidence. At least 9/10 testers finish first planner setup in five minutes and core room coordination in five minutes. Native Overview/room performance targets are measured, not asserted; accessibility/privacy/arithmetic/data-integrity failures block the affected release.

**MP08-SC-002:** Every phase acceptance scenario passes with retained evidence; visual review records reference filename/crop, device, logical viewport, OS, text scale, theme, clock/timezone, and fixture revision. No essential action is lost at 320 logical width or 200% text. All released controls have meaningful accessible names and minimum 44×44 targets.

**MP08-SC-003:** All saved-change, retry, protected-data, and return-navigation cases applicable to this phase remain correct after reopening. A screenshot-only result is not sufficient evidence of functional completion.

## Decisions and release gates

Verified device delivery behavior and precise user copy; real operational deletion/recovery/moderation policies; dark palette/font calibration; supporting surfaces and all visible control destinations.

Unpictured layouts and explicit defaults can be reviewed during design/implementation preparation. Policy-dependent operations must remain gated until their real policy exists. This documentation request neither deploys the app nor selects a storage/authentication/notification provider.

## Exclusions

No new community/AI scope, payment system, platform delivery guarantee unsupported by evidence, production deployment, or app-store submission authorization inferred from this documentation request.

## Traceability and exit evidence

All M01–M14 and MOB-001–022; MOB-AC-01–20. Finishes product cross-module quality requirements and native adaptation of notification preferences.

Review [phase checklist](checklists/requirements.md). Exit requires the complete visual slice and supporting flows for the released scope, passing acceptance evidence, meaningful persistence/retry/accessibility checks, and no unresolved correctness/privacy/data-loss defect. A later integration phase does not postpone this phase's quality requirements.
