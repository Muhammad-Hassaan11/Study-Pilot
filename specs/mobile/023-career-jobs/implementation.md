# Career Tracker: Jobs, Matching and Progress — Implementation Checklist

Tick a box only after its **Accept** check passes, and add a short evidence note after it: a test name, a command, or a screenshot path. Numbers match [tasks.md](tasks.md). Rules are in [AGENTS.md](AGENTS.md).

**Status:** Not started. Specified on 2026-11-09. Decisions D3 (search provider) and D4 (share package) are open.

Gates for every phase, run from `mobile/`: `npx tsc --noEmit` · `npx expo lint` (only the 2 known errors) · `npm test`. For backend changes, also run the backend tests from `backend/tests`.

## Phase 1 — Data and pure logic

- [ ] **1.1** Storage check. **Accept:** a note below says whether `mobile_career` stores the application as JSON or in fixed columns, and whether a migration is needed.
- [ ] **1.2** Model fields. **Accept:** an old stored career row parses with the defaults (test). Changing the status sets `statusChangedAt` and adds `{kind:'status',from,to}` activity; any other edit leaves them unchanged.
- [ ] **1.3** jobs.ts. **Accept:**
  - `classifyInput` finds the URL and marks `indeed.com`, `pk.indeed.com`, `indeed.com.pk`, `linkedin.com` and `lnkd.in` as blocked;
  - dedupe matches the same link, or the same company and title regardless of case;
  - `toDraft` maps an out-of-list `jobType` to `''`.
- [ ] **1.4** progress.ts. **Accept:**
  - a nudge appears at exactly 7 days and not at 6;
  - snooze hides it for 3 days;
  - week counts are correct across a Sunday/Monday boundary;
  - the response rate is hidden below 3 and correct for a fixture of 10.
- [ ] **1.5** match.ts. **Accept:** `cvText` never contains the email, phone, links or photo; normalising treats "React.js" and "react" as the same skill.
- [ ] **1.6** Migration (only if needed). **Accept:** the backend test passes on PGlite. The user has run `db push` (record the date).

## Phase 2 — Import

- [ ] **2.1** job-extract. **Accept:** fixture texts (Rozee, Indeed copy, a company page, Roman Urdu) return valid JSON. Unknown fields are empty. Bad enums are dropped.
- [ ] **2.2** mobile-job-page. **Accept:** tests reject `http:`, blocked hosts, `127.0.0.1`, `10.x`, `169.254.x`, a redirect into a private address, and a 3 MB body. A JSON-LD fixture parses to the FR-004 fields.
- [ ] **2.3** Client import. **Accept:** with AI mocked as down, the review opens with the link filled and the "AI is not available" message.
- [ ] **2.4** /career-import. **Accept:** paste → review → save creates a **Saved** application with `source:'paste'` and an AI-assisted activity entry. Edited fields lose their AI label. A duplicate shows the warning.
- [ ] **2.5** + Add job menu. **Accept:** all menu items work; "Open Indeed search" opens the browser with the typed role and city.
- [ ] **2.6** Deploy and device test. **Accept:** the user has deployed both functions; 8 of 10 samples are correct after review; the results table is recorded below.

## Phase 3 — Board, nudges, progress

- [ ] **3.1** Board. **Accept:** columns match statuses; Move to… changes the status and syncs; Closed is collapsed.
- [ ] **3.2** Nudges. **Accept:** fixture apps show the expected follow-up and deadline nudges; Snooze and Done persist after a reload.
- [ ] **3.3** Progress. **Accept:** the weekly goal is editable (1–30) and kept per account; totals and response rate match the fixtures.
- [ ] **3.4** Follow-up reminder. **Accept:** off by default; when on, one local notification is scheduled and cancelled when the status changes; its text has no salary.

## Phase 4 — Match and prepare

- [ ] **4.1** AI actions. **Accept:** backend tests show `have` items not found in the CV text are removed; interview prep returns exactly 8 items.
- [ ] **4.2** /career-match. **Accept:** the request payload (checked in the test) holds no email, phone or photo; results are cached on the application; the CV is unchanged.
- [ ] **4.3** Tailored summary. **Accept:** the 022 review rules hold (original kept; new facts need confirmation).
- [ ] **4.4** /career-prep. **Accept:** Save to notes adds one note with the 8 questions.
- [ ] **4.5** Detail actions. **Accept:** all three actions open from an application; there are offline messages.
- [ ] **4.6** Deploy and device test. **Accept:** the user has redeployed; 5 fixture pairs are checked by hand.

## Phase 5 — Share and search

- [ ] **5.1** Share to StudyPilot. **Accept:** sharing from Chrome and from the Indeed app opens the review with the text (device screenshots).
- [ ] **5.2** Provider decision. **Accept:** the provider, key owner, attribution text and cache rules are recorded here.
- [ ] **5.3** mobile-job-search. **Accept:** backend tests cover normalising, cache hits and the rate limit.
- [ ] **5.4** /career-search. **Accept:** results show their source; Save goes through the review.
- [ ] **5.5** Browser, device, APK. **Accept:** `career-jobs.spec.cjs` passes; device evidence is saved; the APK is installed.

## Notes and deviations log

- 2026-11-09 — Research: the Indeed Real-time API is server-sent events only. Job Sync, Indeed Apply and Disposition Sync are for approved ATS and employer partners. The public job search API is deprecated. Hence D1: no Indeed or LinkedIn API calls and no fetching of their pages.
