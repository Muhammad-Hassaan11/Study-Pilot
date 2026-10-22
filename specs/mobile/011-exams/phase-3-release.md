# Phase 3 — Reliability and release

Status: specified, not implemented. Prefix EX3.

## Release checklist

- [ ] EX3-01: Compare the populated fixture against the supplied reference at 390 logical units. Verify cream/mint/teal hierarchy, compact date strip, left-accent next card, row tiles and central AI action. Account for actual safe-area insets rather than reproducing the device bezel.
- [ ] EX3-02: Verify 320 and 430 widths, 200% text, dark theme, long titles, missing metadata and keyboard. No clipped labels or content behind bottom tabs. All controls have at least 44-unit hit areas.
- [ ] EX3-03: VoiceOver and TalkBack read header, segment, dates, next exam, lists and preparation in visual order. Selected dates and completed tasks have semantic state; color is never the only signal.
- [ ] EX3-04: Exercise loading, empty, network failure, cached reads, retry, expired login and account switch. No cross-owner data flashes or silent success for failed writes.
- [ ] EX3-05: Test timezone changes, DST transitions, date rollover while foreground/background, exams at identical instants, date-only and undated exams. Notification taps and AI-created records open the same exam ID.
- [ ] EX3-06: Verify Add/edit/complete/reopen/remove exam, course archive/restore and old deep links. More retains Rooms and Deadlines; every tabbed route shows the revised navigation consistently.
- [ ] EX3-07: Check 500 exam records with virtualized rendering, stable keys and no per-row subscriptions. No new periodic background work or duplicate reminder scheduling.
- [ ] EX3-08: Run mobile lint, typecheck and relevant domain tests. Run preparation ownership/idempotency tests once Phase 2 exists. Record commands, outcomes and remaining limitations in verification.md.
- [ ] EX3-09: Android and iOS smoke tests cover touch targets, safe areas, back navigation, resume, checkboxes and screen readers. Browser checks alone do not close native acceptance.

Release is complete only when each check has evidence. Phase 1 may be delivered independently without the Preparation controls; keep subsequent phases explicitly marked pending. Rollback removes the new tab/route exposure without deleting canonical exams or preparation records.
