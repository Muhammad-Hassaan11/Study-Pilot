# Phase 7 source increment verification

Date: 2026-10-05. Status: source workflow implemented; grounded summaries and full phase exit remain open.

## Automated evidence

- `npm.cmd run typecheck`: passed during implementation.
- `npm.cmd test`: 38 domain tests passed, including five new Phase 7 groups.
- `node --import tsx --test tests/study.test.ts`: passed after worker/lifecycle corrections.
- Isolated production build using `STUDYPILOT_BUILD_DIR=.next-study-build`: passed with Turbopack.
- Browser verification command: `npx.cmd playwright test --config playwright.study.config.ts`.
  Uses port 3107, `.next-study-tests`, and `.data/study-browser-tests.sqlite`, leaving the live
  preview server and database alone. Both browser journeys passed: upload/page viewing,
  partial coverage, copying fallback, replacement, reload, old revisions, mobile width,
  deletion, and session/origin/cross-account access checks.

Authored machine fixtures have real page objects, font, text streams and xref offsets.
Tests check text/page order, blank-page flags, actual PNG signatures, corrupt PDFs, 51-page
rejection, cross-account reads and writes, duplicate retries, identical-source reuse,
replacement preservation, stale replacement conflicts, cancellation, deletion, deleted-request
replay, workspace deletion, daily attempt exhaustion, and malformed page-map rejection.
UTC rollover and expired-job cleanup are tested with an injected clock. Production trace
inspection confirmed inclusion of the worker, PDF.js, fonts and native canvas dependency.
Desktop and 375px mobile screenshots were inspected with loaded original-page previews;
the mobile browser assertion found no horizontal overflow.

## Operational limits and honest gaps

No provider has been chosen/configured. No short/detailed output, AI generation charge,
grounding claim, citation validation, output issue intake or provider retention promise exists.
PDF text extraction is not semantic validation: charts, formulas, scans, reading order,
qualifiers and contradictions require human inspection of the original source.

Successfully processed originals/revisions and extracted pages are retained until explicit
document or eligible workspace deletion. Failed/cancelled processing clears original bytes.
No scheduled expiry, application backup or restore feature is supplied. Document deletion
removes live content rows; hashed upload receipts and per-day attempt counts remain to prevent
retry resurrection and budget resets until account deletion. SQLite deletion is logical,
not forensic disk erasure. Shared-account deletion still follows the existing shared-data gate.

Workers have 45-second timeout, 192 MB JS heap limit, text caps, page/image limits, and separate
preview/extraction concurrency limits per server process. Native memory is not capped by the
JS heap. Public launch still requires an OS sandbox, service-wide admission/rate limits,
operational retention/monitoring, account recovery, provider budget design and human evaluation.
This remains the existing single-process, persistent-disk development architecture.

PPTX and legacy PPT require PDF export. No OCR, hidden-slide processing, embedded-program
execution, automatic sharing or external sending is offered. Quizzes/Ask AI were not implemented.
