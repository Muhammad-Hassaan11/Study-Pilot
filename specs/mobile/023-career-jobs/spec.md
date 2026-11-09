# StudyPilot — Career Tracker: Jobs, Matching and Progress

**Created:** 2026-11-09
**Status:** Specified; not implemented.
**Builds on:**
- The existing Career Tracker (`app/career.tsx`, `app/career-editor.tsx`, `features/career/`, migration `202610150002_mobile_career.sql`).
- [022 CV Templates](../022-cv-templates/spec.md).

**Language:** The app and these docs are in English. 
## 1. Purpose

Students find jobs on Indeed, LinkedIn, Rozee.pk, university boards and WhatsApp groups, then lose track of them. Today the Career Tracker needs every field typed by hand.

This feature turns a job the student has found into a tracked application in a few seconds. It then helps them:
- tailor their CV;
- prepare for the interview;
- keep applying steadily.

## 2. What the Indeed docs allow (research, 2026-11-09)

- The **Indeed Real-time API** only streams server-sent events (the example is chat messages). It returns no jobs.
- Indeed's other APIs (**Job Sync, Indeed Apply, Disposition Sync**) are for employers and applicant-tracking systems that post jobs *into* Indeed. They need a developer agreement and partner approval.
- The old public **job search (Publisher) API is deprecated** and closed to new developers. Indeed's terms forbid scraping.

**Decision D1:** StudyPilot does not call Indeed APIs and does not scrape Indeed or LinkedIn. Students bring jobs in by sharing or pasting them (Part A). An "Open Indeed search" link may open Indeed's normal website in the browser. In-app search, if added, uses a provider whose terms allow it (Part D).

## 3. Goals

- Add a job to the tracker from a pasted link or text in under 15 seconds, with the company, title, location and description filled in.
- Show where every application stands at a glance, and remind the student when to follow up.
- Show how well the student's CV matches a job, honestly. Never invent experience.
- Work offline for everything except AI and search. Debit/Credit-style money data is not involved.

## 4. Non-goals (v1)

- Applying to jobs from inside StudyPilot. Applying always happens on the employer's or job board's own site.
- Calling any Indeed or LinkedIn API, or reading their pages automatically.
- Employer accounts, recruiter messaging, or posting jobs.
- Push notifications about new matching jobs (possible later, once Part D exists).

## 5. Parts and user journeys

### Part A — Add a job from a link or text (first)
1. The student copies a job ad (link or text) from any app.
2. In Career Tracker they tap **+ Add job → Paste a job**.
   - If the clipboard holds a link or long text, the screen offers it: "Use what you copied?"
3. StudyPilot reads it:
   - **Text** (any site, including Indeed and LinkedIn): AI pulls out company, title, location, arrangement, job type, salary text, deadline and a short description.
   - **Link to an Indeed or LinkedIn page:** the page is **not fetched**. The screen asks: "Copy the job text from the page and paste it here." The link is still saved as the job link.
   - **Link to another site:** the server reads only the page's public job data (`JobPosting` JSON-LD or Open Graph tags). If none is found, it asks for the text as above.
4. A **review screen** shows every field filled in, with "Check these details". The student edits anything, then taps **Save to tracker**. The status starts as **Saved**.

Nothing is saved without that review.

### Part A2 — Share straight to StudyPilot (Phase 5, needs a package)
- From Indeed, LinkedIn, Chrome or WhatsApp, the student taps **Share → StudyPilot**. The same review screen opens with the shared text.

### Part B — Track progress
1. **Board view:** columns by status (Saved → Applied → Assessment → Interview → Offer, plus Closed for Rejected and Withdrawn). Cards can be moved with a status menu; drag is optional.
   - The existing list view stays, with a List | Board switch.
2. **Follow-up nudges:**
   - **Applied 7 days ago with no change:** "No reply from {Company} yet. Follow up?"
   - **Saved with a deadline in 2 days:** "{Title} closes on {date}."
   - Each nudge is a card on the Career screen and an optional local reminder. The student can snooze it or turn it off.
3. **Progress panel:**
   - this week's applications against a **weekly goal** (default 5, editable);
   - totals per status;
   - **response rate**, meaning applications that reached Assessment, Interview or Offer, divided by those that left Saved. It is labelled "from your own records".

### Part C — Match and prepare (AI)
1. **CV match:** on an application, **Check my CV** lets the student pick one of their CVs (from 022). It shows:
   - skills and keywords in the job that the CV already has, and ones it lacks, as two lists;
   - a short plain-language summary such as "Your CV covers 6 of 9 key skills";
   - suggestions phrased as questions: "Have you used SQL? If yes, add it to Skills."

   It **never** adds anything to the CV by itself and never claims experience the student has not entered.
2. **Tailored summary:** one tap drafts a summary for this job. It reuses the 022 AI review flow, so the original is kept until the student taps **Use suggestion**, and new facts must be confirmed.
3. **Interview prep:** 8 likely questions from the description (behavioural and technical), each with a tip. The student can save the list to the application's notes.

### Part D — Search jobs in the app (last; needs a provider decision and key)
1. Career → **Find jobs**: role, city or Remote, job type.
2. Results come from the chosen provider through a StudyPilot Edge Function. Each result shows the title, company, location, date and source.
3. Tapping a result opens the original posting in the browser. **Save to tracker** fills a Saved application, which goes through the same review screen.
4. Source attribution is shown on every result as the provider's terms require.

## 6. Screens

| Route | Purpose |
|---|---|
| `/career` (changed) | List \| Board switch, nudges, progress panel, **+ Add job** (Paste a job · Enter manually · Find jobs) |
| `/career-import` (new) | Paste field with clipboard offer → reading state → review form (same fields as the editor) → Save to tracker |
| `/career/[id]` (changed) | Adds **Check my CV**, **Tailored summary** and **Interview prep** actions |
| `/career-match?id=` (new) | CV picker, matched/missing lists, suggestions |
| `/career-prep?id=` (new) | Interview questions with tips, Save to notes |
| `/career-search` (new, Part D) | Search form, results, Save to tracker |

Every screen uses the existing StudyPilot components and works in dark mode at narrow widths.

## 7. Functional requirements

### Import (Part A)
- **FR-001** The pasted input may be a URL, text, or both, up to 20,000 characters. Anything longer is cut, and the screen says so.
- **FR-002** A URL whose host ends in `indeed.com`, `indeed.com.pk`, `linkedin.com` or `lnkd.in` is never fetched. It is stored as `jobLink` and the student is asked for the text (D1).
- **FR-003** Other `https` URLs are fetched once by the server:
  - with a 10-second timeout and a 2 MB limit;
  - with no cookies, following no more than 3 redirects, and only to public addresses (no private IP ranges);
  - only `JobPosting` JSON-LD and Open Graph title/description are read.
- **FR-004** AI extraction returns only these fields: `company`, `title`, `location`, `arrangement` (one of the existing arrangements, or empty), `jobType` (one of the existing job types, or empty), `compensation` (text), `deadline` (date or empty), `description` (≤ 1,500 characters), `skills` (≤ 20). A field that is not in the input is left empty, never guessed.
- **FR-005** The review screen marks AI-filled fields with a small "Filled by AI — check" label until edited or confirmed. Saving adds an activity entry "Added from a pasted job (AI-assisted)" (the existing `aiAssisted` flag).
- **FR-006** If AI is unavailable or offline, the review screen opens with only the link (and any page data from FR-003) filled, plus the message "AI is not available. Fill in the details yourself." Nothing is lost.
- **FR-007** If an application with the same `jobLink`, or the same company and title, already exists, the screen says "You already saved this job" and offers Open it or Save anyway.

### Board, nudges, progress (Part B)
- **FR-020** Board columns are the existing statuses in order. Rejected and Withdrawn are grouped as **Closed** (collapsed by default). Archived applications are not shown.
- **FR-021** Moving a card changes the status through the existing `save()`, which records activity and syncs.
- **FR-022** A follow-up nudge appears when the status is **Applied**, `applicationDate` is 7 or more days ago, there is no future `nextStep`, and the status has not changed in 7 days. Snooze hides it for 3 days; Done stops it for that application.
- **FR-023** A deadline nudge appears for **Saved** applications whose `deadline` is today, tomorrow or the day after.
- **FR-024** Weekly progress counts applications whose `applicationDate` is in the current Monday–Sunday week. The goal is 1–30 (default 5) and is stored per account.
- **FR-025** Response rate is (applications that ever reached Assessment, Interview or Offer) ÷ (applications that left Saved). It is shown only when the denominator is at least 3; otherwise the panel says "Apply to a few more jobs to see this".
- **FR-026** Nudges and progress are computed on the device from saved data. They never need the network.

### Match and prepare (Part C)
- **FR-040** The CV match request sends only the job title, the description and the chosen CV's text (no photo, phone or email). Results show *have* and *missing* skill lists plus at most 5 suggestions phrased as questions.
- **FR-041** The match never changes the CV. Any change goes through the 022 review, with the original kept and new facts confirmed.
- **FR-042** Interview prep returns 8 questions (about 4 behavioural and 4 role-specific), each with a one-line tip. Saving adds them as one note.
- **FR-043** AI errors show a recoverable message and keep the screen usable. The same request is not sent twice while one is running.
- **FR-044** Students under the usage limit of the existing AI function may use these features. Each feature counts as one request.

### Search (Part D)
- **FR-060** Search goes through `mobile-job-search`, which calls the provider chosen in D3 and keeps the key on the server.
- **FR-061** Results are cached on the server for 30 minutes per query. Each student is limited to 30 searches per hour.
- **FR-062** Each result shows its source and a link to the original posting. StudyPilot never claims to host the job.

## 8. Data

Added to `CareerApplication`. All are optional, so old rows still parse, and they are stored in the existing `mobile_career` row.

| Field | Type | Notes |
|---|---|---|
| `deadline` | `string` (YYYY-MM-DD) or `''` | FR-004, FR-023 |
| `skills` | `string[]` | From import; used by the match |
| `source` | `'manual' \| 'paste' \| 'share' \| 'search'` | Where it came from |
| `statusChangedAt` | `number` | Set by `save()` whenever the status changes (FR-022) |
| `nudge` | `{ snoozedUntil?: number; done?: boolean }` | FR-022 |
| `match` | `{ cvId: string; cvRevision: number; have: string[]; missing: string[]; at: number }` | The latest match result, cached |

New per-account setting: `career.weeklyGoal` (number, default 5), stored on the device next to the career store.

Backend: whether the existing `mobile_career` columns hold JSON or fixed fields decides if a migration is needed (plan §3). Any migration is run by the user.

## 9. Edge cases

- A pasted text holds two jobs: the first is used, and the screen says "Only the first job was read."
- Text in Urdu or Roman Urdu: AI still extracts, and fields stay in the original language.
- A page with JSON-LD but a missing company: the company is left empty for the student.
- An offline save works as today, through the pending queue.
- A CV is deleted after a match: the cached match shows "CV no longer exists".
- The weekly goal is reached: the panel says "Goal reached ✓". The goal never blocks anything.

## 10. Privacy and honesty

- Job text sent to AI holds no student data. A CV sent for matching leaves out contact details and the photo.
- No automatic access to Indeed or LinkedIn pages (D1).
- AI output is always shown for review and labelled. Nothing is applied silently, and no experience is invented.
- Response rates are labelled as the student's own records, not market data.

## 11. Decisions

| # | Decision | Status |
|---|---|---|
| D1 | No Indeed or LinkedIn API calls or page fetching; paste/share instead | Recommended 2026-11-09, user agreed to the direction |
| D2 | Order: A + B first, then C, then D | Recommended; user agreed |
| D3 | Search provider for Part D (Jooble, Careerjet, Remotive, or other) and who holds the key | **Open.** The user signs up and reviews the terms; Part D waits for this |
| D4 | Share to StudyPilot (A2) needs a share-intent package and a new APK | **Open.** Phase 5 |
| D5 | Default weekly goal 5; follow-up after 7 days | Recommended |

## 12. Success criteria

- A pasted Rozee.pk or company-site job, or pasted Indeed text, becomes a reviewed Saved application with correct fields in at least 8 of 10 test samples.
- Board, nudges and progress match hand-counted fixtures (tests).
- CV match lists are correct for 5 fixture pairs, and the CV is never changed without the review.
- All gates pass: `npx tsc --noEmit`, `npx expo lint` (only the 2 known errors), `npm test`, the backend tests for any new function, and the browser flow.
