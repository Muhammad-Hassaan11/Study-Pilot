# CV Templates — Tasks

Task list by phase. `[P]` marks a task that can run in parallel with the other `[P]` tasks in the same phase, because they touch different files. Each task's acceptance check is in [implementation.md](implementation.md) under the same number. Paths are relative to `mobile/`.

## Phase 1 — Model and migration (no UI)

| ID | Task | Files | Spec |
|---|---|---|---|
| T1.1 | Types: `CvKind`, `TemplateId`, `AccentId`, `design`, `photo` flag, `linkedin`, `languages`, `certificates`, `awards`, `interests`, `references`; extend `CvSection` | `src/features/cv/model.ts` | §8 |
| T1.2 | `migrate(raw)`: fill defaults, map the old `template`, idempotent; used by `parseCvs` | `model.ts`, `tests/cv.test.ts` | FR-040 |
| T1.3 | `sectionsFor(kind)`, hidden-with-content detection, `emptyCv` defaults (resume, photo off, classic, forest) | `model.ts`, tests | FR-001–003 |
| T1.4 | `cvCompletion` covering the new fields; the status badge text helper | `model.ts`, tests | §6.3 |
| T1.5 [P] | Photo storage: read, write, delete and copy per CV; delete and duplicate the photo along with the CV | `src/features/cv/storage.ts` | FR-020, FR-022, plan §3 |

## Phase 2 — Templates (pure HTML)

| ID | Task | Files | Spec |
|---|---|---|---|
| T2.1 | `base.ts`: `escape`, A4 CSS, page-break rules, font stacks, `dir="auto"`, section and entry helpers | `src/features/cv/templates/base.ts` | FR-011–016 |
| T2.2 | `index.ts`: `TEMPLATES` metadata, `ACCENTS` with contrast-checked pairs, `renderCv()` | `templates/index.ts`, `tests/cv-templates.test.ts` | §6.4, FR-010 |
| T2.3 [P] | Classic | `templates/classic.ts` | §6.4 |
| T2.4 [P] | Header Band | `templates/header-band.ts` | §6.4, mockup |
| T2.5 [P] | Dark Sidebar | `templates/dark-sidebar.ts` | §6.4 |
| T2.6 [P] | Soft Sidebar | `templates/soft-sidebar.ts` | §6.4 |
| T2.7 [P] | Timeline | `templates/timeline.ts` | §6.4 |
| T2.8 [P] | Accent Minimal | `templates/accent-minimal.ts` | §6.4 |
| T2.9 | Dev gallery route that renders every template in a browser for visual checks | `src/app/cv-template-gallery.tsx` | plan §10 |

## Phase 3 — Preview and export

**Before you start:** the user must confirm D2.

| ID | Task | Files | Spec |
|---|---|---|---|
| T3.1 | `npx expo install expo-print`; read the v57 docs and record the native and web behaviour | `package.json`, implementation.md | plan §6 |
| T3.2 | `CvDocument` for native (WebView) and web (iframe), with scale and page count | `src/features/cv/document.tsx`, `document.web.tsx` | plan §5, FR-004 |
| T3.3 | Native export: print to file, rename, share, clean up; return the bytes for attach | `src/features/cv/export.ts` | FR-030, FR-032, FR-034 |
| T3.4 [P] | Web export through the iframe `print()` | `src/features/cv/export.web.ts` | FR-031 |
| T3.5 | Attach to an application using the designed PDF on native and the plain PDF on web | `src/app/cv-attach.tsx` | FR-033 |
| T3.6 | Fallback when the module is missing on an older APK | `export.ts` | §9 |
| T3.7 | Build an APK; print a 3-page Header Band and a 3-page Dark Sidebar document on the phone and compare them with the preview | — | plan §11 |

## Phase 4 — Screens

**Before you start:** the user must confirm D3.

| ID | Task | Files | Spec |
|---|---|---|---|
| T4.1 | Photo pick, crop, resize and copy of the profile photo; `PhotoSheet` | `src/features/cv/photo.ts`, `components.tsx` | §6.5, FR-021 |
| T4.2 | Choose your look: kind control, photo switch, carousel, filters, accent dots, Use this template | `src/app/cv-style.tsx`, `components.tsx` | §6.1 |
| T4.3 | Your details: dimmed live preview, bottom sheet, 5 tabs, new section forms, Back and Next | `src/app/cv-builder.tsx`, `components.tsx` | §6.2 |
| T4.4 | Autosave with status and the narrowed leave dialog | `cv-builder.tsx` | §6.2, FR-041 |
| T4.5 | Ready to download: preview with zoom, status badge, page hint, Download, Share, Edit, ⋮ menu | `src/app/cv-preview.tsx` | §6.3 |
| T4.6 | CV list: New opens Choose your look; ⋮ Change look; register the `cv-style` stack screen | `src/app/cv-list.tsx`, `src/app/_layout.tsx` | §5 |

## Phase 5 — Polish and verification

| ID | Task | Files | Spec |
|---|---|---|---|
| T5.1 [P] | Section Bars template | `templates/section-bars.ts` | §6.4 |
| T5.2 [P] | Framed template | `templates/framed.ts` | §6.4 |
| T5.3 | Accessibility pass: labels, carousel announcements, 44 pt targets, dark mode | screens | §10 |
| T5.4 | Browser test and screenshots | `tests/browser/cv.spec.cjs` | plan §9 |
| T5.5 | Device check of every template, photo on and off, 1 and 3 pages; save the evidence | `specs/mobile/022-cv-templates/evidence/` | §12 |
| T5.6 | Remove the dev gallery route; update the 014 spec pointer and the mobile README; build the APK | — | plan §10 |

## Dependencies

- Phase 1 comes before everything else.
- Phase 2 needs T1.1.
- Phase 3 needs Phase 2 and confirmation of D2.
- Phase 4 needs Phase 3, T1.5 and confirmation of D3.
- Within Phase 2, T2.1 and T2.2 come before the six template tasks, which can then run in parallel.
- T3.7 must pass before Phase 4 starts. If printing does not match the preview, stop and report to the user.
