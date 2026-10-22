# StudyPilot

[All specifications](specs/README.md) · [Web specifications](specs/web/spec.md) · [Mobile specifications](specs/mobile/README.md) · [Supabase/backend specifications](specs/backend/README.md)

A working guest planner with attendance, fixed grading/GPA, private project rooms, subject Q&A, notifications and a private moderator queue. These are local development workflows; public release still depends on the account lifecycle, operations and validation gates below.

## Run locally

Use Node.js 22.13 or newer (validated on Node 26.3.1) and a persistent local disk.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open http://localhost:3000 and continue as a guest. Accounts start empty. In shells without PowerShell's npm script restriction, `npm` works in place of `npm.cmd`.

```powershell
npm.cmd test
npm.cmd run typecheck
npx.cmd playwright test
npm.cmd run build
npm.cmd start
```

Browser tests use installed Google Chrome, start their own server on port 3000, and use `.data/browser-tests.sqlite` rather than the preview database. Stop an existing preview before running them. The suite uses Next.js's supported `--webpack` development option after a Windows Turbopack cache panic was observed. If that issue affects the local preview, run `npm.cmd run dev -- --webpack`. Screenshots and traces are ignored under `test-results/`.

## Implemented

- Responsive Overview, courses, timetable, deadlines, and settings routes, with browser navigation.
- Server-persisted guest sessions and honest recovery copy. No fabricated account records.
- Course creation/editing, optional credits and course color, archive/restore.
- Weekly recurring class creation, upcoming/today views, rooms, and overlap indicators.
- Deadline creation/editing, notes, type filters, completion and reopening. Dashboard counts derive from the same records.
- Profile, study timezone, and light/dark/system appearance.
- SQLite transactions, hashed opaque HttpOnly session tokens, account-scoped reads and writes, stale revision rejection, idempotent mutation retries, same-origin mutation checks.
- Failed-save drafts retained in open forms, native modal focus management, offline save prevention, cross-tab update/sign-out notifications.
- Explicit guest sign-out warning and confirmed immediate local workspace deletion.
- Academic periods with optional date boundaries and course assignments; separate retake instances.
- Attendance at `/attendance`: stable dated classes, same-day distinct sessions, attended/missed/clear, future-record rejection, cancellation/restore, correction history, period/status filters, per-course requirements, and a new-course-only default.
- Exact attendance risk, immediate-miss allowance, consecutive recovery, incomplete-history warnings, proportional requirement markers, unsupported-policy qualification, and matching Overview summaries/quick marking.
- Effective-dated recurrence revisions that preserve past snapshots and attendance. Explicit dated entry supports missing historical classes without opening-balance guesses.
- Grading at `/gpa-planner`: student-entered versioned fixed bands, percentage/4/10/custom scale, raw or half-up mapping, reviewed active-course assignment and explicit historical remap previews.
- Assessment creation/editing/deletion with raw marks, weights, explicit unknown versus zero, dates, and optional discrete mark increments. Raw/grade targets, sufficient upward-rounded minima, and earned/needed/surplus/lost charts use exact rational calculations.
- Final and partial credit-weighted semester GPA, per-course exclusions, incompatible-scale detection, full-precision goal comparisons, semester target table, and explicit unsupported-policy handling.

Next.js **16.3.8** and React **19.3.0** were verified against npm's stable tags at implementation and locked exactly. App Router conventions were checked against [official installation guidance](https://nextjs.org/docs/app/getting-started/installation) and the installed Next.js documentation. Remaining package versions are pinned in `package.json` and `package-lock.json`.

## Storage and security boundaries

`src/lib/store.ts` uses Node's built-in SQLite support. The default database is `.data/studypilot.sqlite`, outside public assets and excluded from Git. Override `STUDYPILOT_DB_PATH` to choose another persistent path. WAL/SHM sidecars are part of live storage; use a proper SQLite backup procedure rather than copying only an active database file.

Records are on this server, not in browser local storage. The guest session cookie lasts up to one year. Losing the cookie or signing out makes that guest workspace inaccessible. Google linking/recovery is not implemented. Deleting a personal-only workspace removes its live database records and invalidates all its sessions. Accounts with shared contributions cannot yet be deleted: shared removal/attribution policy is unresolved and the server explains the gate without deleting anything. This development setup creates no application backups. SQLite deletion is logical deletion, not a promise of forensic disk erasure.

The additive academic schema migration preserves existing planner records. Existing weekly slots begin attendance tracking on the first upgrade day; earlier held classes are unknown and can be entered explicitly. New slots expose a tracking start and optional end. Recurring occurrences materialize through seven days ahead and retain past snapshots. Changing a period boundary affects future generation; recorded past classes require deliberate correction. Cancelled classes are excluded and restoration returns them to unmarked.

Requirements, credits, assessment marks/weights/increments, and grade boundaries accept two decimal places; grade points and GPA goals accept four. Calculations and threshold comparisons use reduced BigInt rational fractions, not display rounding. A blank increment withholds a discrete-mark minimum; a configured increment must divide maximum marks and any entered score. Grade-system versions from the same unchanged scale lineage are compatible; unrelated systems or changed scales are not silently combined. Historical assignment changes preserve rule versions and raw assessments.

Production uses Secure cookies and therefore requires HTTPS. This single-process/local-disk architecture is not configured for ephemeral/serverless or horizontally scaled deployment. Production launch still requires request rate limits, storage quotas, operational monitoring, a backup/retention/purge policy, recovery decisions, and deployment-specific origin/proxy verification. Do not expose this preview as a public service yet.

## Verification and remaining release gates

Domain tests exercise the source attendance/weighted/GPA fixtures, defining prediction inequalities, decimal grade boundaries, rounding inverses, discrete minimums, version preservation, missing inputs, incompatible scales, unsupported policies, corrections, future denial, recurrence history, defaults, migration, store reopen, ownership, deletion, retries and stale writes. Browser tests exercise actual forms and saved journeys. See the phase verification files for evidence and remaining release conditions.

This increment intentionally leaves full phase gates open:

1. **Foundation:** Google OAuth and safe linking/conflict recovery; production account lifecycle/retention; full accessibility and representative user/performance measurements.
2. **Planner:** explicit offset selection for ambiguous local times and one-off time rescheduling. Ambiguous/nonexistent times are rejected with correction guidance; recurring clock-change gaps/overlaps are warned in Timetable. Existing dates can be cancelled and replaced by an explicitly entered dated class; future recurring schedules can be revised without rewriting history.
3. **Release validation and later phases:** Google-link preservation tests await Phase 1 linking; the specifications' 9-of-10 representative student studies and 95-of-100 constrained-network measurements have not been performed. Study AI generation remains unimplemented; Phase 7 private source processing is available in Study Help. Opening balances, attendance scenarios, complex grading exceptions, GPA optimization and cumulative-degree GPA remain explicitly deferred by the specs.

Phases 3–4 are implemented in the local preview, not declared publicly released. Their operation does not require forum, room, AI, or Google services.

## Phases 5–6: collaboration and community

- `/rooms`: named guest room creation, explicit invite joining (maximum ten), equal shared editing, task status/ownership, completion credit, notes/links/private files, chat/references/pins, reminders and attributable Activity. Active room views reconcile every second; history responses contain at most 50 messages.
- `/questions`: signed-in subject lists, questions and answers, stable pagination, retry-safe posting and asker-only solved/reopen. Subjects are community labels, never imported from private courses. No votes or rankings.
- `/notifications`: persisted in-app alerts at event time, read/unread state, reschedule/cancel invalidation, and current-membership checks. Settings provides opt-in generic browser alerts. Delivery requires an open, connected page; no closed-site delivery is supported.
- `/rules`: public rules, private-report review disclosure, guest-block limitation and appeals information, accessible even when a student account is blocked.
- `/moderation`: one secret-protected operator queue with reported content only. Three distinct reporting accounts hide content; urgent categories hide immediately. Operator actions are dismiss/remove/warn/block, recorded with server time and operator attribution. Warning/block leaves a report pending for a content decision. Removal hides content from students; it is not a claim of forensic erasure.

Use `.env.example` as the configuration reference. Set a real `STUDYPILOT_REPORT_OPERATOR`, `STUDYPILOT_APPEALS_EMAIL`, and a random `STUDYPILOT_MODERATOR_KEY` of at least 32 characters. The key is entered on the operator page, sent in an authorization header and kept only in page memory. Never share it with students. The supplied name/email placeholders are deliberately not installed as real contact details. Production Q&A posting and report intake remain gated until configured. Development Q&A displays its nonpublic-preview status. A real person must operate the queue; the 72-hour reply/review target is not an unattended assistant service.

`STUDYPILOT_RECOVERY_DAYS` enables a finite restore window (1–365 days). It is unset by default because no duration was chosen. Until set, shared delete/restore controls are absent. Creator/final-member departure, member removal, invite rotation and room closure are not exposed. A noncreator member can deliberately leave; unfinished assignments become unassigned. No automatic room lifecycle change follows a passed deadline or 100% task completion.

Files are capped at exactly 10,000,000 bytes; the allowlist is PDF/PNG/JPEG/WebP/DOCX/XLSX/PPTX. Extension/content structure checks run on the server, Office package inflation is bounded, and private bytes plus metadata commit in SQLite together. Downloads recheck membership and force attachment delivery without public storage URLs. This is not antivirus scanning. Replacing a file overwrites prior bytes and records attribution; it does not provide file version history.

Remaining phase gates: real moderation configuration/staffing, chosen recovery duration and purge/backup policy, shared-account removal/attribution, creator/final-member lifecycle, Google-link preservation, comprehensive accessibility, and representative performance/usability studies. See `specs/web/005-project-rooms/verification.md` and `specs/web/006-community-notifications/verification.md` for evidence and implementation limits.

## Phase 7: private study sources (initial increment)

`/study-help` now accepts private PDFs with explicit processing, actual byte-transfer progress,
ordered extracted pages, coverage warnings, on-demand original-page images, copy fallback,
immutable replacement revisions, retry-safe uploads, cancellation and permanent document deletion.
PDF parsing/rendering uses a bounded local PDF.js worker; files are not sent to an AI service.

Short and detailed summaries remain visibly unavailable until a provider, handling policy,
generation budgets and grounded-output validation are implemented. Phase 7 is not complete;
Phase 8 has not been started. PPT/PPTX require export to PDF; OCR is unavailable.

Preview limits: 10,000,000 bytes and 50 pages/file; one active extraction/account; ten extraction
attempts/UTC day; twenty saved revisions and 100 MB/account. Successfully processed sources
stay until explicit deletion, with no backup/restore or scheduled expiry. Failed/cancelled jobs
clear original bytes. Deletion removes live content but retains hashed upload receipts and
attempt counts until account deletion to prevent retries or deletion resetting limits.

Run the isolated source-browser suite with `npx.cmd playwright test --config playwright.study.config.ts`.
It uses port 3107 and a separate test database/build directory. See
`specs/web/007-study-summaries/verification.md` and `tasks.md` for evidence and remaining work.
