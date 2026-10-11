# Phase 2 requirements and release review

**Status:** Reviewed on 2026-10-09; see [implementation evidence and remaining gates](../../implementation-audit.md). Unchecked release criteria still require their stated evidence.  
**Specification:** [Academic periods and course management](../spec.md)

This is a release verification checklist, not a count of implemented screens. Do not mark a box merely because a requirement appears in the document.

- [ ] **Scope:** Phase outcome, prerequisites, screen ownership, staged controls, and exclusions are understood.
- [ ] **Reference detail:** Each owned screen has been compared to its canonical image, including copy, hierarchy, selected states, fields, icons, spacing, and actions.
- [ ] **Supporting surfaces:** Unpictured forms/destinations required by this phase are reviewed and working; no dead controls remain.
- [ ] **Validation:** Required/optional/unknown fields and arithmetic boundaries have independent expected outcomes.
- [ ] **States:** Loading, empty, filtered empty, invalid, partial, saving, failed, stale/offline, conflict, and denied states are covered where applicable.
- [ ] **Persistence:** Accepted changes survive reopen and all released dependent views agree; retries do not duplicate records.
- [ ] **Privacy:** Wrong identity/room references and stale late responses cannot disclose or restore private data.
- [ ] **Navigation:** Tabs, back/hardware Back, deep links, caller context, and dirty-form handling pass.
- [ ] **Accessibility:** 320/390/430 widths, short height, 200% text, keyboard, screen reader, touch targets, contrast and reduced motion pass.
- [ ] **Policy gates:** Open launch decisions affecting enabled behavior are resolved and user copy reflects actual capabilities.
- [ ] **Evidence:** All phase AC/SC IDs have recorded outcomes, defects, device/profile and fixture/source revisions.
- [x] **Tooling:** Lint and typecheck have run; pre-existing/tooling blockers are distinguished from change regressions.
- [ ] **Completion:** No unchecked launch requirement is claimed complete; later-phase integrations are explicitly identified.

## Phase-specific checks

- [ ] **MP02-AC-001:** One owned course appears; GPA remains unavailable without fabricated fields.
- [ ] **MP02-AC-002:** Calculus 3, Database 4, Physics 2 show three courses/nine credits and their exact reference metadata.
- [ ] **MP02-AC-003:** Known credits are labelled as partial and the missing course is identified.
- [ ] **MP02-AC-004:** Only the selected stable instance's period, sessions, attendance, and grading context appear.
- [ ] **MP02-AC-005:** Both schedules/rooms are visible; no false single room is asserted.
- [ ] **MP02-AC-006:** Active planning reflects archive while protected historical records remain associated.

## Evidence record

Record reviewer/date, build or revision, platform/device/OS, viewport/text scale/theme, clock/timezone, fixtures, pass/fail per ID, defects, and policy decisions. Keep private student content and invite secrets out of general logs.
