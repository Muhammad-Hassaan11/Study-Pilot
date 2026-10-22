# Phase 6 implementation tracking

Status: functional increment implemented; release review remains open. See [verification](verification.md).

- [x] Shared room tables and authenticated server RPCs; no direct client table access.
- [x] Atomic named room creation and invitation-only explicit joining, with a ten-member room lock.
- [x] Rooms entry points, list/empty/create/join screens and Overview previews.
- [x] Board identity, members, deadline/timezone, progress, status counts and stable sorting.
- [x] Equal member task editing, completion/reopening, actor and completion-owner credit.
- [x] Revision conflicts, operation-key retries, deleted-target protection and retained drafts.
- [x] Clipboard success/failure behavior, selectable fallback and Activity access.
- [x] Authentication preserves invitation context without automatically joining.
- [x] Backend SQL tests, unit tests and isolated browser journeys.
- [ ] Apply migrations to the configured Supabase project and verify guest/Google parity there.
- [ ] Run simultaneous final-slot joins using two independent PostgreSQL connections.
- [ ] Measure second-client update latency and initial load across 100 representative runs.
- [ ] Verify native iOS/Android builds, 200% text, assistive technology and clipboard/network modules.
- [ ] Complete canonical screenshot review at 320/390/430 widths and Light/Dark/System.
- [ ] Resolve departure/removal/rotation/recovery/retention policies before enabling those actions.

Phase 7 Library, Reminders and Chat remain visibly unavailable. No fabricated reminder preview, room deletion, departure, member removal, task deletion or restoration action is shipped.
