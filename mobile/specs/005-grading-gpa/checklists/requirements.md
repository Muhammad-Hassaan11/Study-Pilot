# Phase 5 requirements and release review

**Status:** Reviewed on 2026-10-09; see [implementation evidence and remaining gates](../../implementation-audit.md). Unchecked release criteria still require their stated evidence.  
**Specification:** [University grading, assessment marks, and GPA planning](../spec.md)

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

- [ ] **MP05-AC-001:** E=36,C=40,W=60,L=4; required 73.34%; whole-mark final at least 74/100; maximum 96%.
- [ ] **MP05-AC-002:** Earned 36, Needed 44, Extra possible 16, Already lost 4; total 100.
- [ ] **MP05-AC-003:** B+, A−, A−, A, A respectively; no decimal gaps.
- [ ] **MP05-AC-004:** Specific validation appears and last valid saved rules/results remain unchanged.
- [ ] **MP05-AC-005:** Unreachable by one weighted point; no false sufficient minimum.
- [ ] **MP05-AC-006:** 31.34/9=3.482222… displays 3.48 with actual coverage.
- [ ] **MP05-AC-007:** Goal is not declared met without an explicit governing rounding rule.
- [ ] **MP05-AC-008:** Blank is ungraded; zero contributes a scored loss; neither is silently converted.

## Evidence record

Record reviewer/date, build or revision, platform/device/OS, viewport/text scale/theme, clock/timezone, fixtures, pass/fail per ID, defects, and policy decisions. Keep private student content and invite secrets out of general logs.
