# Study Notes and Daily Journal

Study Notes retains `/notes`, `/course-note`, existing note IDs and course relationships. Legacy `/course/:id?tab=notes` links redirect to the course-filtered hub. The existing note cache is encrypted in place through a new key only after successful decoding and persistence; no notes are copied into the journal.

Daily Journal uses its own model, encrypted account-specific cache, outbox, and `mobile_journal_entries` table. Multiple entries per day are supported. Editing autosaves a draft; Save entry publishes only within the owner's private journal. Optional details and explicit task handoff do not send the rest of the journal to the planner.

Both writing features use authenticated owner-only reads and mutation functions. Sync checks the last acknowledged revision and retains local and remote versions on conflict. Keep both creates an explicit device copy and retains the remote version. Local writes are serialized, and late acknowledgements cannot erase newer pending writing. Sign-out requires pending writing/conflicts to be synced or explicitly discarded.

Local storage uses AES-GCM. Native keys are stored in Expo SecureStore with device-only, unlocked accessibility. Web keys are non-extractable Web Crypto keys stored in IndexedDB. This protects stored content, but is not end-to-end encryption or a separate journal passcode. Clearing browser/app data removes unsynced drafts. Backend rows are private by row-level security.

Attachments are embedded in the private record (1 MB per attachment; 2 MB total per entry). They remain available offline and travel through the same private sync path. AI receives only the text explicitly sent from the feature, never attachment bytes. All generated edits are reviewed before use. Journal exports are explicit user downloads; deletions clear body, tags, mood, course link, and attachments, retaining a sync tombstone.

## Release

1. Apply `backend/supabase/migrations/202610170001_private_writing.sql` after the existing migration chain.
2. Deploy `backend/supabase/functions/mobile-ai-planner` for the journal draft endpoint and Other note category.
3. Build a new native development/production binary with the added Expo SecureStore module and config plugin. An OTA update alone cannot add the native module to an old binary.

Manual writing remains available when AI is unavailable. A missing server migration produces a retryable sync error and leaves writing on the device.

CV Builder is a small separate device-local text draft/export screen exposed by More. It does not use journal storage or journal content.

## Verification

- Mobile typecheck, Expo lint, and 104 mobile unit tests.
- Database migration/RLS test: `node --test backend/tests/writing.test.mjs`.
- Browser flows: `writing.spec.cjs` and `notes-rich.spec.cjs`, using the real migration chain in the test database.
- Native runtime, microphone permissions, device SecureStore lifecycle, and platform share sheets still need a physical-device smoke test.
