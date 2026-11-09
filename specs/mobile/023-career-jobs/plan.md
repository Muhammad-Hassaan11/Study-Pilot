# Career Tracker: Jobs, Matching and Progress — Implementation Plan

Read with [spec.md](spec.md). Paths are relative to `mobile/` unless they start with `backend/`.

## 1. Summary

Four parts, in this order:
- **A** turns pasted job text or a link into a reviewed application, using a new AI action and a safe page reader.
- **B** adds board, nudges and progress, computed on the device.
- **C** adds CV match and interview prep, using new AI actions plus the 022 review flow.
- **D** adds search through a provider Edge Function, after decision D3.

The existing Career provider, sync, reminders and editor stay. New logic lives in pure modules with tests.

## 2. Architecture

```
features/career/
  model.ts         + deadline, skills, source, statusChangedAt, nudge, match (optional); parse defaults
  jobs.ts          (pure) classifyInput(text) → {url, host, blocked, text}; dedupe(); toDraft(extracted)
  progress.ts      (pure) board columns, nudges(now), weekStats(now, goal), responseRate()
  match.ts         (pure) cvText(cv) without contact/photo; normaliseSkills(); diff(have, missing)
  import.ts        client: readPage(url) via Edge Function; extractJob(text) via aiRequest
  provider.tsx     save(): set statusChangedAt when status changes; weekly goal setting
app/
  career.tsx         List | Board switch, nudges, progress panel, + Add job menu
  career-import.tsx  paste → reading → review → save
  career-match.tsx   CV picker + results
  career-prep.tsx    questions + save to notes
  career-search.tsx  (Part D)
backend/supabase/functions/
  mobile-ai-planner/index.ts   + actions: job-extract, cv-match, interview-prep (Groq, JSON schema)
  mobile-job-page/index.ts     (new) safe fetch of a non-blocked https page → JobPosting JSON-LD / OG only
  mobile-job-search/index.ts   (new, Part D) provider proxy with cache and rate limit
```

## 3. Data and backend

- **First step of Phase 1:** read `backend/supabase/migrations/202610150002_mobile_career.sql` and `mutate_mobile_career`.
  - If the application is stored as a JSON document (or the RPC accepts unknown keys into JSON), the new optional fields need **no migration**.
  - If the columns are fixed, add one migration, `2026111x0001_career_jobs.sql`, with nullable columns (`deadline date`, `skills text[]`, `source text`, `status_changed_at timestamptz`, `nudge jsonb`, `match jsonb`). Update the RPC to accept them, and extend the backend tests.
  - **The user runs `npx supabase db push`.** Nothing is pushed by the agent.
- The weekly goal is a device setting: `AsyncStorage` key `studypilot.career.goal.{owner}`.
- `parseCareer` fills the defaults, so older stored rows keep working (test).

## 4. Import (Part A)

- **`classifyInput`** finds the first `https?://` URL and its host. It marks `blocked` for `indeed.*`, `*.indeed.com`, `linkedin.com`, `lnkd.in` (FR-002). The rest is text.
- **Flow:**
  1. Text of 40 or more characters → `job-extract`.
  2. Only a link, and it is not blocked → `mobile-job-page`. If JSON-LD is found, map it directly; if only page text is found, send it to `job-extract`.
  3. A blocked link with no text → ask for text.
- **`mobile-job-page` safety:**
  - https only;
  - resolve the DNS name and reject private, loopback and link-local addresses, then re-check after each of at most 3 redirects;
  - 10-second timeout, 2 MB cap, `content-type` must be text/html;
  - no cookies; User-Agent `StudyPilot/1.0 (+job link preview)`;
  - return only the parsed `JobPosting` fields and the OG title/description;
  - per-user limit of 20 per hour;
  - requires the Google-linked account check used by other functions.
- **`job-extract` (in `mobile-ai-planner`):**
  - Groq with a strict JSON schema of the FR-004 fields; the prompt says "leave unknown fields empty; do not guess".
  - The server validates enums and lengths again.
  - Input is capped at 20,000 characters.
- **Review screen:** reuse the `career-editor.tsx` field components. Track which fields are AI-filled (a `Set`) and clear a mark when that field is edited.

## 5. Board, nudges, progress (Part B)

- `progress.ts` is pure and takes `now` as a parameter, so tests are deterministic. It provides `columns(apps)`, `nudges(apps, now)`, `weekStats(apps, now, goal)` and `responseRate(apps)` (from the `activity` history plus `status`).
- **"Ever reached Interview"** reads the activity text written by `save()`. Phase 1 adds structured activity (`{kind:'status', from, to}`) so this does not depend on text. Older apps fall back to the current status.
- **Board UI:** a horizontal `ScrollView` of columns, each a vertical list of cards. A card's ⋮ menu offers **Move to…** (no drag in v1; it is optional later).
- **Reminders:** reuse `features/career/reminders` to schedule the follow-up nudge as a local notification only if the student turns it on. The text never includes the salary.

## 6. Match and prepare (Part C)

- **`cvText(cv)`:** headline, summary, skills, languages, entries (title, subtitle, bullets, tech). No email, phone, links or photo (FR-040).
- **`cv-match`:** Groq returns `{have: string[], missing: string[], suggestions: string[] (≤5, questions)}`. The server checks that every `have` item appears in the CV text (case-insensitive, after normalising), and drops any that don't. This stops invented matches.
- **Tailored summary:** open `/cv-improve` with a new target of "summary for job {id}". The extra context goes through the existing `cv-rewrite` action with the job description; all existing review rules apply.
- **`interview-prep`:** returns 8 `{question, tip}` items; validated server-side.

## 7. Search (Part D, after D3)

- `mobile-job-search` holds the provider key in Supabase secrets (`JOB_SEARCH_KEY`). It normalises results to `{id, title, company, location, postedAt, url, source}`.
- Results are cached in memory or KV for 30 minutes. A per-user limit of 30 per hour is kept in a small table or the existing rate-limit helper.
- The provider's terms are recorded in implementation.md before shipping, including attribution text and caching rules.

## 8. Testing

- **Unit (node --test):**
  - `career-jobs.test.ts`: classifyInput, blocked hosts, dedupe, toDraft enum mapping.
  - `career-progress.test.ts`: columns, nudges at the 7-day boundary, snooze, week boundaries, response rate thresholds.
  - `career-match.test.ts`: cvText excludes contact data; normalise; diff.
  - Old career rows parse with the new defaults.
- **Backend (`backend/tests`):**
  - `mobile-job-page`: blocked hosts, private IP rejected, redirect to a private IP rejected, size cap, JSON-LD parsing fixture.
  - AI actions: schema validation, and the `have` filter drops items not in the CV.
- **Browser (`tests/browser/career-jobs.spec.cjs`):** paste a fixture job text (with AI mocked through `page.route`) → review → save → appears in the Board under Saved → move it to Applied → a nudge appears after the clock is advanced (fixture date).
- **Device:** paste from the Indeed app's share text, from Rozee.pk, and from a company careers page.

## 9. Phases

1. **Data and pure logic:** model fields, structured status activity, `jobs.ts`, `progress.ts`, `match.ts`, tests. Check the backend storage (§3) and write the migration only if needed.
2. **Import (Part A):** `job-extract` action, `mobile-job-page` function, `/career-import`, + Add job menu, dedupe. *User deploys the functions.*
3. **Board, nudges, progress (Part B):** UI on `/career`, weekly goal, optional follow-up reminder.
4. **Match and prepare (Part C):** `cv-match`, `interview-prep`, the screens, and the tailored summary through the 022 review. *User redeploys `mobile-ai-planner`.*
5. **Share and search:** A2 share-to-app (D4: choose the package, read the SDK 57 docs, build a new APK), then Part D search (D3: provider and key).

## 10. Risks

| Risk | Mitigation |
|---|---|
| AI fills wrong fields | Review screen, "Filled by AI — check" labels, enums validated server-side |
| Server-side fetch abused (SSRF) | https only, DNS and IP checks on every redirect, size and time caps, per-user rate limit |
| Breaking Indeed/LinkedIn terms | Never fetch their pages (FR-002); no APIs without partner approval |
| AI invents CV matches | Server keeps only `have` items present in the CV text |
| Migration needed for new fields | Checked first in Phase 1; the user runs `db push` |
| Search provider terms or cost change | Part D isolated behind one function; can be turned off with a secret flag |
