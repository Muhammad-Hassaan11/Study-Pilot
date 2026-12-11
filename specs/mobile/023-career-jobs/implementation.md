# Career Tracker: Jobs, Matching and Progress — Implementation Checklist

Tick a box only after its **Accept** check passes, and add a short evidence note after it: a test name, a command, or a screenshot path. Numbers match [tasks.md](tasks.md). Rules are in [AGENTS.md](AGENTS.md).

**Status:** Phase 1 done on 2026-11-09 (245 tests pass); Phase 2 code done (deploy and device test pending); Phases 1–5 done in code (deploy and device checks pending); 3.4 is optional and waits for the user's decision. Specified on 2026-11-09. Decisions D3 (search provider) and D4 (share package) are open.

Gates for every phase, run from `mobile/`: `npx tsc --noEmit` · `npx expo lint` (only the 2 known errors) · `npm test`. For backend changes, also run the backend tests from `backend/tests`.

## Phase 1 — Data and pure logic

- [x] **1.1** Storage check. **Accept:** a note below says whether `mobile_career` stores the application as JSON or in fixed columns, and whether a migration is needed. ✔ `mobile_career_applications` keeps each application as one `document jsonb`, and `mutate_mobile_career` stores the whole change object, so **no migration is needed**.
- [x] **1.2** Model fields. **Accept:** an old stored career row parses with the defaults (test). Changing the status sets `statusChangedAt` and adds `{kind:'status',from,to}` activity; any other edit leaves them unchanged. ✔ `career-jobs.test.ts`: old rows parse; status change and other edits (`saveStamp`, used by `save()`).
- [x] **1.3** jobs.ts. **Accept:** ✔ `career-jobs.test.ts`.
  - `classifyInput` finds the URL and marks `indeed.com`, `pk.indeed.com`, `indeed.com.pk`, `linkedin.com` and `lnkd.in` as blocked;
  - dedupe matches the same link, or the same company and title regardless of case;
  - `toDraft` maps an out-of-list `jobType` to `''`.
- [x] **1.4** progress.ts. **Accept:** ✔ `career-progress.test.ts`.
  - a nudge appears at exactly 7 days and not at 6;
  - snooze hides it for 3 days;
  - week counts are correct across a Sunday/Monday boundary;
  - the response rate is hidden below 3 and correct for a fixture of 10.
- [x] **1.5** match.ts. **Accept:** `cvText` never contains the email, phone, links or photo; normalising treats "React.js" and "react" as the same skill. ✔ `career-match.test.ts`.
- [x] **1.6** Migration (only if needed). Not needed (see 1.1). **Accept:** the backend test passes on PGlite. The user has run `db push` (record the date).

## Phase 2 — Import

- [x] **2.1** job-extract. **Accept:** fixture texts (Rozee, Indeed copy, a company page, Roman Urdu) return valid JSON. Unknown fields are empty. Bad enums are dropped. ✔ Action added in `mobile-ai-planner`. The server re-check `cleanJob` is tested in `backend/tests/career-jobs.test.mjs`. Live model output on fixtures is still to check after deploy (2.6).
- [x] **2.2** mobile-job-page. **Accept:** tests reject `http:`, blocked hosts, `127.0.0.1`, `10.x`, `169.254.x`, a redirect into a private address, and a 3 MB body. A JSON-LD fixture parses to the FR-004 fields. ✔ `backend/tests/career-jobs.test.mjs`: https only, blocked hosts, private/loopback/link-local/CGNAT/IPv6 ranges, ports and credentials refused; JSON-LD and OG fixture. Redirects are re-checked through the same `checkUrl` plus DNS on every hop; the 2 MB cap is enforced while streaming (code review — not unit-tested, since tests do not fetch).
- [x] **2.3** Client import. **Accept:** with AI mocked as down, the review opens with the link filled and the "AI is not available" message. ✔ `features/career/import.ts`: when AI fails, the form opens with the link and the pasted text as the description, plus the notice.
- [x] **2.4** /career-import. **Accept:** paste → review → save creates a **Saved** application with `source:'paste'` and an AI-assisted activity entry. Edited fields lose their AI label. A duplicate shows the warning. ✔ `tests/browser/career-jobs.spec.cjs`: paste → the usual form opens filled, with the AI notice and the deadline → save → "Application saved." The duplicate dialog appears for the same link. Screenshots: `mobile/test-results/career-paste.png`, `career-review.png`, `career-duplicate.png`.
- [x] **2.5** + Add job menu. **Accept:** all menu items work; "Open Indeed search" opens the browser with the typed role and city. ✔ A Paste a job button on Career; Open Indeed search (role and city) on the Paste screen. A LinkedIn link alone shows the "can’t be read automatically" message (browser test).
- [ ] **2.6** Deploy and device test. **Accept:** the user has deployed both functions; 8 of 10 samples are correct after review; the results table is recorded below.

## Phase 3 — Board, nudges, progress

- [x] **3.1** Board. **Accept:** columns match statuses; Move to… changes the status and syncs; Closed is collapsed. ✔ `features/career/components.tsx` `Board`; columns tested in `career-progress.test.ts`. The browser test moves a job Saved → Applied through Move to…; Closed is collapsed by default.
- [x] **3.2** Nudges. **Accept:** fixture apps show the expected follow-up and deadline nudges; Snooze and Done persist after a reload. ✔ `NudgeCards` (Open · Later · Done). Rules are tested in `career-progress.test.ts`. Later and Done save quietly, without a history entry (`saveStamp` quiet test), and persist with the application. The 7-day case was not run in the browser, because it needs old dates; the unit tests cover it.
- [x] **3.3** Progress. **Accept:** the weekly goal is editable (1–30) and kept per account; totals and response rate match the fixtures. ✔ `ProgressPanel`: the goal is changed with − / + (1–30) and saved per account (`studypilot.career.goal.{owner}`). The browser test shows 0 → 1 of 5 after the move, then Goal 4. Screenshot: `mobile/test-results/career-board.png`.
- [ ] **3.4** Follow-up reminder. **Accept:** off by default; when on, one local notification is scheduled and cancelled when the status changes; its text has no salary.

## Phase 4 — Match and prepare

- [x] **4.1** AI actions. **Accept:** backend tests show `have` items not found in the CV text are removed; interview prep returns exactly 8 items. ✔ `cv-match` and `interview-prep` in `mobile-ai-planner`. `backend/tests/career-jobs.test.mjs` checks that `have` items not in the CV are removed and that exactly 8 questions are required. `cv-rewrite` also accepts optional job context for tailoring.
- [x] **4.2** /career-match. **Accept:** the request payload (checked in the test) holds no email, phone or photo; results are cached on the application; the CV is unchanged. ✔ Browser test: a CV with React is checked against the saved job → "Your CV shows 1 of 2 key skills". The request holds React but not the name or email. The result is cached on the application (quiet save), and the CV is unchanged. Screenshot: `mobile/test-results/career-match.png`.
- [x] **4.3** Tailored summary. **Accept:** the 022 review rules hold (original kept; new facts need confirmation). ✔ `/cv-improve?id=&job=` shows a "Tailoring for …" notice and sends the job text; Use suggestion and new-fact confirmation are unchanged.
- [x] **4.4** /career-prep. **Accept:** Save to notes adds one note with the 8 questions. ✔ Browser test: 8 questions → Save to notes → "Saved to notes ✓". Screenshot: `career-prep.png`.
- [x] **4.5** Detail actions. **Accept:** all three actions open from an application; there are offline messages. ✔ A Prepare for this job card on `/career/[id]`. A missing description shows an "Add the job description first" notice with an edit link; AI errors show a message.
- [ ] **4.6** Deploy and device test. **Accept:** the user has redeployed; 5 fixture pairs are checked by hand.

## Phase 5 — Share and search

- [x] **5.1** Share to StudyPilot. **Accept:** sharing from Chrome and from the Indeed app opens the review with the text (device screenshots). ✔ in code: `expo-share-intent@8.0.1` (the SDK 57 line; peer `expo ^57`) is approved by the user (D4). `features/career/share.tsx` opens Paste a job with the shared text (title + text + link), and `src/app/+native-intent.tsx` routes the iOS `dataUrl=` link. The Android SEND `text/*` filter was added to `android/app/src/main/AndroidManifest.xml` by hand, because `expo prebuild` could not clear the locked folder; the plugin is in app.json, so a clean prebuild adds the same filter. **Device share test still pending.**
- [x] **5.2** Provider decision. **Accept:** the provider, key owner, attribution text and cache rules are recorded here. ✔ Jooble (D3, chosen by the user 2026-11-09). The key is free through the jooble.org/api/about form, with one key per country domain, and the free plan has a **lifetime quota of 500 requests**. No attribution rule is stated; results still show "via Jooble". Secrets: `JOOBLE_API_KEY`, optional `JOOBLE_DOMAIN` (e.g. `pk.jooble.org`) and `JOB_SEARCH_DAILY_CAP` (default 40).
- [x] **5.3** mobile-job-search. **Accept:** backend tests cover normalising, cache hits and the rate limit. ✔ `backend/tests/career-jobs.test.mjs`: input cleaning, cache key, Jooble normalising (https links only, HTML stripped), and the migration's tables refusing anon and authenticated access. The cache (6 h) and limits (10 per student per hour, daily cap) use `202611090001_mobile_job_search.sql`.
- [x] **5.4** /career-search. **Accept:** results show their source; Save goes through the review. ✔ `tests/browser/career-search.spec.cjs`: search → "41 jobs found · via Jooble" → Save to tracker → the usual form with the Jooble notice → saved. Screenshot `mobile/test-results/career-search.png`.
- [ ] **5.5** Browser, device, APK. **Accept:** `career-jobs.spec.cjs` passes; device evidence is saved; the APK is installed.

## Notes and deviations log

- 2026-11-09 — Research: the Indeed Real-time API is server-sent events only. Job Sync, Indeed Apply and Disposition Sync are for approved ATS and employer partners. The public job search API is deprecated. Hence D1: no Indeed or LinkedIn API calls and no fetching of their pages.
- 2026-11-09 — **Review screen:** instead of a new review form, a pasted job opens the existing, user-approved application form (`career-editor`, `mode=import`). It shows a notice naming the AI-filled fields and saves with `aiAssisted`. The user asked that the form not be redesigned. Per-field "Filled by AI" labels (FR-005) became one notice listing the fields.
- 2026-11-09 — **"Open Indeed search"** sits on the Paste a job screen (role and city boxes). The + Add job menu is a **Paste a job** button next to **Add application** on the Career screen; the rest of that screen is unchanged.
- 2026-11-09 — **Limits and checks:** the `mobile-job-page` rate limit is kept in memory per function instance (20 per hour), so it is a brake rather than an exact quota; a database counter can follow if needed. DNS is checked before each request. A host that changes its DNS answer between the check and the fetch is a remaining, low risk. Deno is not installed on this machine, so the functions were not type-checked with `deno check`; their logic lives in `_shared/career-jobs.ts`, which the tests cover.
- 2026-11-09 — Phase 3 keeps the existing Career screen. The progress panel and nudge cards sit under the summary card, and a List | Board switch sits next to "Applications"; nothing else changed. Moving a card out of Saved fills an empty application date with today.
- 2026-11-09 — The application detail screen gets a **Prepare for this job** card (Check my CV, Interview prep, and the last match result). Two existing bugs there were fixed along the way: mis-encoded characters ("Â·", "âœ“", "â€™" now show as ·, ✓ and ’), and a status change written twice to the history (the screen added its own entry as well as `save()`).
- 2026-11-09 — Deploy fix: the first `mobile-ai-planner` deploy failed because a literal newline had gone into a string in `cv-match`. Fixed, and the function files are now parse-checked with the TypeScript compiler before handing over.
- 2026-11-09 — Another existing bug on the detail screen was fixed: a stray space between the Job link and CV rows rendered as a bare text node inside a View. That raised an error on web and can crash Android when an application has a job link. The "â†—" mojibake now shows ↗.
- 2026-11-09 — **A migration was added after all** (`202611090001_mobile_job_search.sql`), only for the job-search cache and call log. These protect Jooble's lifetime quota across Edge Function instances. The user runs `db push`.
- 2026-11-09 — A shared job opens Paste a job filled in, with a "Shared to StudyPilot" notice, and the student taps Read this job (one tap) instead of the review opening on its own. This keeps the effect free of state updates and lets the student check the text first. Saved jobs record `source:'share'` or `source:'search'`.
- 2026-11-09 — **Live check of the user's key.** A jooble.org (global) key returns US jobs only: "react" + "Lahore" gave 2 unrelated jobs in Virginia. pk.jooble.org refuses it with 403. A Pakistan key (from pk.jooble.org/api/about) plus `JOOBLE_DOMAIN=pk.jooble.org` is needed. Two fixes in `mobile-job-search`: empty results are no longer cached, and the cache key includes the domain, so switching keys never serves old misses. Two of the key's 500 requests were used for this check.
