# StudyPilot — Photo-to-Timetable Import Specification

**Version:** 1.0  
**Prepared:** October 20, 2026  
**Status:** Approved design direction; implementation specification  
**Platforms:** Expo mobile application and Supabase backend  
**Feature:** Import a recurring class timetable from a photo or screenshot  

---

## 1. Purpose

This feature lets an authenticated StudyPilot student take a photograph of a timetable or choose a timetable image from the device. StudyPilot prepares proposed recurring classes from the image, clearly marks uncertain information, lets the student correct every class, checks the final set for duplicates and time overlaps, and saves only after explicit confirmation.

The image and AI output are never treated as authoritative. The student remains responsible for reviewing the proposed classes. No class is written to the timetable before the final confirmation action.

The approved visual flow contains four views:

1. Import source selection.
2. Detected-class review.
3. Focused correction of one class.
4. Final validation and confirmation.

## 2. Goals

- Reduce manual timetable entry for students.
- Support both camera photos and existing screenshots.
- Extract the course, weekday, start time, end time, and room when visible.
- Refuse to invent information that is not readable in the source image.
- Make uncertain entries obvious and easy to correct.
- Preserve StudyPilot's existing offline-safe and idempotent save behavior.
- Limit AI processing cost to three attempts per user per local calendar day.
- Keep the provider implementation replaceable so another vision provider can be added later.
- Protect timetable images and user identity throughout processing.

## 3. Non-goals

- Automatically saving AI output without review.
- Recognizing handwriting reliably.
- Importing multiple unrelated timetables from one image.
- Inferring missing rooms, course names, weekdays, or times.
- Reading attendance, grades, student IDs, or unrelated document information.
- Connecting to a university portal or LMS.
- Keeping timetable images indefinitely.
- Guaranteeing successful extraction from every layout, language, blur level, or photograph.
- Providing unlimited free AI imports.

## 4. User eligibility and limits

> **Owner decision (2026-12-12):** there is no daily scan limit. Everything in this spec about three attempts a day, `daily_limit` and `DAILY_LIMIT_REACHED` no longer applies.

- The user must have a valid Supabase Auth session.
- Anonymous/guest users may use the feature only if the existing product treats them as authenticated Supabase users.
- Each user may start at most three valid AI-processing attempts per local calendar day.
- The local day is calculated using the user's saved StudyPilot IANA timezone, such as `Asia/Karachi`.
- A timezone supplied by the request body is not trusted.
- An invalid or oversized file rejected before an AI request does not consume an attempt.
- An attempt is reserved atomically immediately before calling a provider because provider cost is incurred at that point.
- Provider failure still consumes the reserved attempt. This prevents repeated free retries from producing unbounded cost.
- The response includes the next local reset time when the daily limit is reached.

## 5. End-to-end user flow

### 5.1 Entry point

The Timetable screen includes an **Import from photo** action. Selecting it opens the dedicated import flow. Normal manual class creation remains available.

### 5.2 Step 1 — Import your timetable

The screen follows the approved design:

- Back action.
- StudyPilot branding.
- Progress indicator: `1 of 3`.
- Heading: **Import your timetable**.
- Supporting text: **Take a clear photo or choose a screenshot. We'll prepare classes for you to review.**
- A source preview area.
- Primary source actions: **Take photo** and **Choose image**.
- Guidance:
  - Keep the full table visible.
  - Avoid blur and shadows.
  - Use one timetable per import.
- Primary action: **Scan timetable**.
- Safety copy: **Nothing is added until you confirm.**

The Scan action is disabled until a valid image has been selected and preprocessing has completed.

### 5.3 Image preprocessing

The mobile application:

1. Requests the required camera or photo-library permission only after the relevant action is selected.
2. Receives a local URI through `expo-image-picker`.
3. Corrects image orientation through the supported Expo image pipeline.
4. Resizes the image so the longest side is approximately 1600 pixels without upscaling smaller images.
5. Converts unsupported camera formats to JPEG when required.
6. Compresses JPEG output at approximately 0.8 quality.
7. Rejects an unreadable local file or an output larger than the configured upload maximum, proposed as 6 MB.
8. Displays the processed preview before upload.

The app uses the current contextual `expo-image-manipulator` API rather than introducing new use of the deprecated `manipulateAsync` API.

### 5.4 Upload and processing

- The app invokes the `timetable-import` Supabase Edge Function with the current access token.
- The request contains one processed image and its declared MIME type.
- The interface displays a cancellable processing state such as **Reading your timetable…**.
- Navigation away from the screen cancels the client wait but does not assume that a provider request was cancelled.
- The function returns only proposed data. It does not write timetable classes.

### 5.5 Step 2 — Review your classes

The review screen contains:

- Progress indicator: `2 of 3`.
- Heading: **Review your classes**.
- Source-image thumbnail with **View photo**.
- Total detected count.
- Needs-review count.
- One card for each proposed class.
- Day, course, start/end time, and room.
- Edit action on every card.
- A clear verified/review-required visual state.
- Amber treatment for entries requiring attention.
- Specific action copy such as **Fix room** or **Confirm end time**.
- Persistent message: **Nothing is saved yet.**
- Primary action: **Continue to final review**.

The user can edit or remove every proposed class. A class cannot be treated as complete while a required field is missing or invalid.

### 5.6 Correction screen

The correction screen shows:

- A crop or useful view of the source image when available.
- The reason the entry needs review.
- Editable course, day, start time, end time, and room.
- A repeat-weekly control, enabled by default for timetable imports.
- **Compare with photo**.
- **Save correction**.
- **Skip this class**.
- Copy stating that StudyPilot will not guess missing details.

Required fields are course, day, start time, and end time. Room is optional. End time must be later than start time.

### 5.7 Step 3 — Ready to add

The final screen contains:

- Progress indicator: `3 of 3`.
- Number of classes ready.
- Number of corrected details.
- Complete weekly schedule preview.
- Duplicate-check result.
- Overlap-check result.
- Information that classes remain editable later.
- Primary action: **Add N classes**.
- Secondary action: **Back to review**.
- Copy stating that nothing has been saved yet.

Blocking errors prevent confirmation. Non-blocking warnings require explicit acknowledgement if the product permits saving them.

## 6. Mobile architecture

Suggested feature boundary:

```text
src/features/timetable-import/
  api/
    invokeTimetableImport.ts
  model/
    schema.ts
    validation.ts
    conflicts.ts
    importDraft.ts
  screens/
    TimetableImportSourceScreen.tsx
    TimetableImportReviewScreen.tsx
    TimetableImportEditScreen.tsx
    TimetableImportConfirmScreen.tsx
  components/
    SourceImagePreview.tsx
    ProposedClassCard.tsx
    ImportProgress.tsx
    ImportErrorState.tsx
  __tests__/
```

Actual route and folder names must follow the attached repository's conventions.

### 6.1 Client draft model

```ts
type Weekday =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

type ProposedClass = {
  draftId: string;
  course: string | null;
  day: Weekday | null;
  start: string | null;
  end: string | null;
  room: string | null;
  needsReview: boolean;
  reviewReason: string | null;
  userEdited: boolean;
  skipped: boolean;
};
```

`draftId` is generated on the device and is not the final class ID. It provides stable list identity while the student edits the proposal.

### 6.2 Draft persistence

- Keep the import draft in feature state during the flow.
- Preserve the draft when navigating among the four import views.
- Do not write proposed classes to the timetable database.
- If the operating system terminates the app, draft restoration is optional for the first release.
- Do not store the source image permanently unless the student explicitly opts in to future functionality that requires it.

## 7. Edge Function contract

### 7.1 Function

**Name:** `timetable-import`  
**Method:** `POST`  
**Authentication:** required Supabase user access token  
**Content:** one JPEG, PNG, or WebP image  

The exact transport may be multipart form data or a short-lived private Storage object reference. For the initial implementation, direct multipart upload is acceptable only when it remains within the current Edge Function request-size limit. If repository or platform limits make that unsafe, upload to a private temporary Storage bucket and pass only the object path.

### 7.2 Success response

```json
{
  "request_id": "uuid",
  "provider": "gemini",
  "timetable_found": true,
  "classes": [
    {
      "course": "Calculus II",
      "day": "monday",
      "start": "10:00",
      "end": "11:30",
      "room": "B-204",
      "needs_review": false,
      "review_reason": null
    }
  ],
  "usage": {
    "used_today": 1,
    "daily_limit": 3,
    "resets_at": "2026-10-21T00:00:00+05:00"
  }
}
```

### 7.3 Extraction schema

- `timetable_found`: boolean.
- `classes`: array.
- `course`: non-empty trimmed string or `null`.
- `day`: weekday enum or `null`.
- `start`: 24-hour `HH:MM` or `null`.
- `end`: 24-hour `HH:MM` or `null`.
- `room`: trimmed string or `null`.
- `needs_review`: boolean.
- `review_reason`: concise string or `null`.

Server validation additionally enforces:

- `timetable_found: false` requires an empty classes array.
- A missing course, day, start, or end forces `needs_review: true`.
- Invalid time syntax forces the affected value to `null` and review state.
- End time not later than start time forces review state.
- No response may contain unknown top-level or class properties.
- An unreasonable number of classes is rejected or capped according to a documented maximum, proposed as 60.

### 7.4 Error response

```json
{
  "error": {
    "code": "DAILY_LIMIT_REACHED",
    "message": "You have used today's three timetable scans.",
    "retryable": false,
    "request_id": "uuid",
    "resets_at": "2026-10-21T00:00:00+05:00"
  }
}
```

Required codes:

| Code | HTTP status | Meaning |
|---|---:|---|
| `AUTH_REQUIRED` | 401 | No valid authenticated user |
| `INVALID_IMAGE` | 400 | Unsupported, corrupt, or undecodable image |
| `UPLOAD_TOO_LARGE` | 413 | Image exceeds the accepted maximum |
| `DAILY_LIMIT_REACHED` | 429 | Three reserved attempts already exist for the local day |
| `NO_TIMETABLE_FOUND` | 422 | Valid image but no timetable is visible |
| `AI_INVALID_RESPONSE` | 502 | Provider output does not satisfy the schema |
| `AI_TIMEOUT` | 504 | Provider timed out |
| `AI_UNAVAILABLE` | 503 | Provider failed or is temporarily unavailable |
| `INTERNAL_ERROR` | 500 | Unexpected internal failure |

Do not return provider secrets, raw model errors, stack traces, or internal database details.

## 8. Authentication and authorization

- Use the current Supabase user access token.
- Derive user identity from the verified token.
- Never accept a caller-supplied user ID as authorization.
- Read only the authenticated user's timezone and usage records.
- Enable Row Level Security on usage/audit tables.
- The service role, when necessary inside the function, must never reach the mobile client.
- Gemini and future provider keys are stored in Supabase project secrets.

## 9. Daily usage model

Suggested table:

```sql
create table public.timetable_import_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  local_date date not null,
  attempts integer not null default 0 check (attempts >= 0 and attempts <= 3),
  updated_at timestamptz not null default now(),
  primary key (user_id, local_date)
);
```

An atomic PostgreSQL function reserves an attempt:

1. Resolve the user's saved IANA timezone.
2. Calculate the current local date in PostgreSQL.
3. Insert the first usage row or increment the existing row only when attempts are below three.
4. Return whether reservation succeeded, count used, and next reset time.

Do not implement the quota as a separate `SELECT` followed by `INSERT` or `UPDATE`; concurrent requests could bypass that design.

## 10. AI provider architecture

Provider code implements one internal contract:

```ts
interface TimetableExtractionProvider {
  name: string;
  extract(input: {
    bytes: Uint8Array;
    mimeType: string;
    requestId: string;
  }): Promise<unknown>;
}
```

The orchestration layer is responsible for:

- Authentication.
- Image validation.
- Quota reservation.
- Provider selection.
- Timeout handling.
- Zod validation and normalization.
- Public error mapping.
- Safe structured logging.

Gemini is the first provider. A second provider may be registered later without changing the mobile response schema.

### 10.1 Fallback policy

- A fallback provider may run for timeout, provider `429`, provider `5xx`, or unavailable service.
- It does not run for authentication failure, invalid image, daily-limit failure, or a valid `timetable_found: false` response.
- Only one user quota attempt is charged for the logical import, even when the server performs an internal provider fallback.
- Provider-specific output must pass the same Zod schema.
- Logs record which provider succeeded without exposing image content.

## 11. Gemini instructions

The model receives the image, strict JSON response schema, and instructions equivalent to:

```text
You extract recurring university classes from one timetable image.
Read only information visibly present in the image.
Never infer, complete, translate, or guess missing text.
Return only the required JSON structure.
For each visible class, return course, weekday, start time, end time, and room.
Use 24-hour HH:MM times.
If a value is unreadable or absent, return null.
If any required value is null, conflicting, or uncertain, set needs_review to true
and explain the exact uncertainty briefly in review_reason.
Do not extract student names, IDs, grades, attendance, headers unrelated to classes,
or decorative text.
If the image does not contain a timetable, return timetable_found false and classes [].
```

The Edge Function must not rely on prompt compliance alone. Zod validation and server normalization remain mandatory.

## 12. Duplicate detection

Before confirmation, compare proposed classes with each other and with existing timetable records in the applicable semester/date range.

A likely exact duplicate shares:

- Normalized course identity or name.
- Weekday.
- Start time.
- End time.
- Applicable term/date range.

Normalization trims whitespace, performs Unicode-safe case normalization, and collapses repeated spaces. Room differences do not make an otherwise identical meeting automatically safe to duplicate; instead show the room discrepancy for review.

The final UI lets the student skip an existing duplicate or deliberately replace/update it only if the current timetable editor supports that operation.

## 13. Overlap detection

Two same-day intervals overlap when:

```text
newStart < existingEnd && existingStart < newEnd
```

Therefore `10:00–11:00` and `11:00–12:00` do not overlap. Check:

- Proposed class against proposed class.
- Proposed class against existing class.
- Only occurrences with intersecting term/date ranges.

An overlap is a warning rather than proof of invalidity because students may legitimately have alternating sections or unresolved timetable conflicts. The final product must explicitly define whether acknowledgement is sufficient or confirmation is blocked.

Recommended first-release behavior: require the student to acknowledge each overlap, but allow save after acknowledgement.

## 14. Idempotent final save

- Generate the final class UUIDs on the device before the first save attempt.
- Reuse the same UUIDs for every retry of that confirmation.
- Use the existing offline-safe mutation queue and save path.
- Insert/upsert on the stable primary key rather than generating a new ID server-side.
- Add or preserve a suitable database uniqueness rule for the class identifier.
- Submit the imported set as one logical batch when supported.
- Show success only after the existing persistence layer accepts or safely queues all selected records.
- A retry must not create additional class rows.
- Partial-save behavior must follow the existing offline mutation contract; do not invent a second queue for this feature.

## 15. Privacy and retention

- Explain that the image is sent for timetable extraction before upload.
- Do not place Gemini keys or service-role credentials in the app.
- Do not log image bytes, base64 data, extracted private text, or signed URLs.
- If direct request processing is used, keep no image after the function completes.
- If temporary Supabase Storage is used, use a private bucket, user-scoped path, short retention, and guaranteed cleanup.
- Do not include timetable images in analytics, crash reports, or session replay.
- Return only fields required for the review flow.
- Free-provider data-use terms must be reviewed before production launch with real student images.

## 16. Accessibility and interaction requirements

- Buttons and editable cards have meaningful accessibility labels.
- Review-required state is communicated by text/icon as well as amber color.
- Progress indicators announce the current step.
- Loading state announces progress without repeating continuously.
- Error messages receive focus when appropriate.
- Source image supports zoom without trapping navigation.
- Text remains usable with system font scaling.
- All actions have approximately 44-by-44-point touch targets.
- Reduced-motion settings disable decorative motion.

## 17. Offline and failure behavior

- Image analysis requires an internet connection.
- If offline before upload, retain the selected local image and offer Retry when practical.
- Do not claim the scan was submitted while offline.
- A provider failure preserves the selected image and any existing draft edits.
- A session-expired response offers sign-in recovery without exposing previous-user data.
- A rate-limit response shows the local reset time.
- A final class save uses the existing offline-safe path and may be queued according to its established semantics.

## 18. Observability

Log only safe operational metadata:

- Request ID.
- Authenticated user ID in the system's approved pseudonymous form.
- Provider name.
- Image MIME type and byte size.
- Processing duration.
- Number of proposed classes.
- Number requiring review.
- Public error code.
- Fallback occurrence.

Do not log the image, extracted course names, room values, raw AI response, access token, or secrets.

Track aggregate metrics for success rate, no-timetable rate, invalid-response rate, provider latency, daily-limit rejections, fallback rate, and percentage of extracted classes edited by students.

## 19. Testing requirements

### 19.1 Schema tests

- Accept a complete valid timetable response.
- Accept nullable unclear fields with review state.
- Reject unknown weekday values.
- Reject malformed time strings.
- Force review when a required field is missing.
- Reject unexpected properties.
- Enforce empty classes when no timetable is found.
- Reject or cap an excessive class count.

### 19.2 Daily-limit tests

- Allow attempts one, two, and three.
- Reject attempt four.
- Keep different users independent.
- Reset at the user's local midnight.
- Handle UTC date differing from local date.
- Handle daylight-saving transitions for timezones that observe them.
- Prevent two simultaneous requests from exceeding the limit.
- Reject an invalid image before consuming quota.

### 19.3 Conflict tests

- Detect exact duplicate.
- Detect duplicate after whitespace/case normalization.
- Detect partial overlap.
- Detect one interval contained in another.
- Do not flag adjacent classes as overlapping.
- Do not compare different weekdays.
- Respect non-overlapping semester/date ranges.
- Identify room discrepancy on an otherwise duplicate meeting.

### 19.4 Save tests

- Repeating confirmation with identical device UUIDs creates one set of records.
- Network retry uses the same IDs.
- Skipped proposals are not saved.
- Required invalid proposals cannot be confirmed.
- Existing offline queue receives the same mutation shape as manual creation.

### 19.5 Function tests

- Reject missing/invalid authentication.
- Reject corrupt image content despite a valid extension.
- Reject unsupported MIME type.
- Reject oversized upload.
- Map provider timeout and outage to public codes.
- Validate Gemini output before returning it.
- Invoke fallback only for allowed provider failures.
- Never expose secrets or raw provider errors.

## 20. Acceptance criteria

| ID | Scenario | Required result |
|---|---|---|
| TTI-01 | Student selects a clear timetable screenshot | Processed preview appears and Scan becomes available |
| TTI-02 | Student photographs a large timetable | Image is orientation-corrected and reduced near the configured size |
| TTI-03 | Unauthenticated caller invokes the function | Request is rejected without provider use |
| TTI-04 | Clear six-class timetable is processed | Six proposed classes appear; none are saved |
| TTI-05 | Room is unreadable | Room is null and the class is visibly marked for review |
| TTI-06 | Image is not a timetable | Friendly no-timetable state appears |
| TTI-07 | Fourth valid attempt on the same local day | Processing is rejected with reset information |
| TTI-08 | Two requests race at the daily limit | At most three total attempts are reserved |
| TTI-09 | Student edits an uncertain class | Updated value persists through review and final confirmation |
| TTI-10 | Student skips one class | Skipped class is excluded from final count and save |
| TTI-11 | Proposed class matches existing class | Duplicate is shown before confirmation |
| TTI-12 | Proposed class partially overlaps an existing class | Overlap is shown before confirmation |
| TTI-13 | Classes touch at one boundary | No overlap warning is shown |
| TTI-14 | User presses Confirm twice after a timeout | Stable UUIDs prevent duplicate database records |
| TTI-15 | Gemini is unavailable and fallback is configured | Same response schema is returned through the fallback |
| TTI-16 | Final save succeeds or is safely queued | Timetable reflects the imported classes once |
| TTI-17 | Image processing completes | Source image is not retained beyond the documented temporary period |

## 21. Database and deployment changes

Expected changes after the repository is available:

1. Migration for `timetable_import_usage` and its RLS policies.
2. Atomic quota-reservation database function.
3. Optional private temporary-image bucket and cleanup policy if direct upload is unsuitable.
4. `timetable-import` Edge Function.
5. Gemini API key in Supabase project secrets.
6. Mobile packages installed through `npx expo install` for the repository's Expo SDK.
7. New import routes/screens and timetable entry point.
8. Shared extraction schema and conflict utilities.
9. Unit and integration tests.
10. Deployment configuration confirming the function requires authenticated access.

## 22. Rollout

### Phase 1 — Internal testing

- Gemini only.
- Three imports per user/day.
- English/Latin-script printed timetables.
- Direct review required for every import.
- Test fixtures plus consented sample timetable images.

### Phase 2 — Limited student release

- Monitor extraction and correction rates.
- Add provider fallback only after the common schema is stable.
- Adjust image preprocessing based on real device performance.
- Keep the daily limit and explicit confirmation.

### Phase 3 — Broader support

- Evaluate additional scripts/languages.
- Consider opt-in draft restoration.
- Consider smarter source-image crop references.
- Change limits only after cost and reliability data are available.

## 23. Definition of done

The feature is complete when the approved four-screen flow works in the existing Expo app, the authenticated Edge Function validates and extracts timetable data through the shared provider contract, the atomic three-per-day quota works in the user's study timezone, uncertain fields require review, duplicate and overlap results appear before confirmation, final records use the existing offline-safe idempotent save, source images follow the retention rule, and all required automated tests pass.

The approved screenshots define the visual direction. This specification defines behavior when the screenshots are silent.


