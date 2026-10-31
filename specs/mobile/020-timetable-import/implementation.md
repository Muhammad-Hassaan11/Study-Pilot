# Photo-to-timetable implementation

Entry point: **Timetable → Import from photo**.

## Included

- Camera/gallery selection, JPEG conversion, maximum 1600-pixel long side and a 6 MB upload limit.
- Three-step import with a separate class editor, original-image comparison, skip/include controls, course matching, optional room, and weekly or single-date meetings.
- Explicit recurrence dates bounded by the selected academic period and a maximum one-year range.
- Authenticated `timetable-import` Edge Function, bounded image decoding, Groq vision model in JSON mode, and strict Zod validation.
- Atomic three-attempt daily limit, based on the authenticated student's saved study timezone. Invalid images and unconfigured providers do not consume an attempt. Provider failures and images containing no timetable do.
- Duplicate and overlap checks against actual occurrences, including existing recurrence boundaries, exceptions and timezones. Duplicates block confirmation; overlaps require acknowledgement.
- Existing planner save path and offline queue. Stable device-generated class IDs and operation IDs survive retries within the import screen. Partial saves report progress and resume at the failed operation.
- No timetable writes before final confirmation. No uploaded image is retained in Supabase Storage; the generated local JPEG is removed on exit or completion.

## Integration decisions

The request body is bounded JSON `{ mimeType: "image/jpeg", image: "<base64>" }`, rather than multipart, to use the existing Supabase Functions client consistently on mobile and web.

Classes must be linked to existing courses. Exact normalized names match automatically in the selected period; ambiguous names require an explicit choice. Add missing courses in My Courses before importing. The importer does not silently create courses or academic periods.

The original photo remains in the user's gallery. StudyPilot removes only its generated working copy. Provider processing is separate from StudyPilot's storage policy.

Review drafts are in memory. Accepted class changes use the existing persistent offline queue on native; leaving or restarting the app discards unconfirmed rows. This is not an atomic multi-class database transaction. Successfully accepted classes remain saved if a later row fails.

The second-provider interface exists, but only Groq is configured. Provider fallback must use the same schema and may run only after a transient availability failure, timeout or provider rate limit. It must not bypass the per-user daily limit.

## Server setup

From the repository's `backend` directory, use the team's normal Supabase migration process to apply `202610200001_timetable_import.sql`, then deploy the `timetable-import` function.

Configure these **Supabase server secrets**, never mobile environment variables:

- `GROQ_API_KEY` (shared with the AI planner and voice features)
- `TIMETABLE_IMPORT_GROQ_MODEL` (optional): a Groq vision model with JSON mode. Defaults to `qwen/qwen3.8-27b`.

The function also uses Supabase's provided URL, anonymous key and service-role key. Keep the function's JWT verification enabled; it additionally verifies the authenticated user before reserving an attempt. Do not expose the service-role key to the app.

The migration grants reservation access only to `service_role`; authenticated clients cannot modify usage records.

Install the mobile dependencies from its lockfile and make a new native development/release build so camera/gallery permission configuration is included.

## Validation

- `mobile`: `npm run typecheck`, `npm run lint`, `npm test`.
- `backend/tests`: `npm test` (includes real SQL quota tests).
- Repository root: `deno check --node-modules-dir=none backend/supabase/functions/timetable-import/index.ts`.
- Repository root: `deno test --node-modules-dir=none backend/supabase/functions/timetable-import/provider_test.ts`.
- Mobile browser integration: `tests/browser/timetable-import.spec.cjs`; uses the real migration chain and a mocked extraction response. It checks that correction is required and nothing is persisted before confirmation.

Before production rollout, test camera permission denial, gallery selection and airplane-mode saves on a physical phone, and scan consented real timetable photos against the configured provider. Local automated tests do not establish OCR accuracy.
