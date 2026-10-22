# Phase 8 implementation

## Design

Practice lives in the existing `/study-help` source reader beside Source, Short, Detailed
and Ask AI. Quiz generation operates directly on selected readable source pages; missing
Phase 7 summaries are not fabricated or required to expand into a quiz.

Account-owned SQLite tables store immutable quizzes, attempts, generation jobs, usage
reservations, compute counters, retry receipts, source-scoped Ask AI drafts and issue reports.
The schema is additive. Practice never writes academic, planner or social records.

The optional OpenAI Responses adapter sends only selected page numbers and extracted text
after an explicit Generate action and disclosure acknowledgement. Model and server-side API
key are configuration. No live generation runs without all three configuration settings.
No mock-generation mode or fixture endpoint is exposed by the application.

Publication validates question structure, unique prompts/options, single answer keys,
readable page references and exact supporting quotes. This is not verification of subject
accuracy. Authoritative human output evaluation remains a release gate.

## Limits and lifecycle

- Three new source hashes per account per UTC day; reserve before generation, commit at
  first structurally valid nonempty quiz, release on failed/insufficient/cancelled work.
- Eight generation attempts/account/day, four per source/day, 100/server/day.
- One active generation/account; jobs time out after two minutes, HTTP provider deadline
  60 seconds. Each call caps output at 6,000 tokens and input at 60,000 selected characters.
- Quizzes request five questions by default, maximum ten; zero produces an insufficient
  result and fewer valid questions do not get padded. The user chooses a smaller scope
  when input is too long; no invisible truncation.
- The UTC reservation day never changes if completion crosses midnight. Source hashes
  already charged do not consume a new source slot for another quiz.
- Cancelled/deleted jobs cannot publish late. Source deletion cascades quizzes, attempts,
  drafts and issue reports, releases reservations, and retains usage/receipt tombstones.
- Quizzes, attempts and drafts follow the preview's source-until-deletion policy. No backup,
  restore, automatic expiry or forensic-erasure claim. At most 1,000 attempts/account.
- Anonymous account re-creation is not perfect per-human abuse prevention; production
  needs independent rate/admission controls and an operational retention decision.

## Interaction

Answers are scored on the server by stable option ID. Unchecked answers contribute zero
when finishing. The API omits answer keys/explanations/citations until checking or finish.
Same-quiz retry creates an independent attempt, shuffles display IDs, and consumes no
generation allowance. A stale write requires reload; a lost-response identical check is safe.

Ask AI uses an explicitly selected page or quiz question context, with editable text and
an unchecked-by-default excerpt switch. Copy is exactly the displayed payload. Copy/Open
save the private source-scoped draft first. Provider URLs carry no payload, query prefill
or automatic submission; blocked tabs and clipboard denial have visible manual fallbacks.

Study issues go to a separate operator-authenticated `/study-review` queue using the
existing configured operator and secret. Review can annotate or dismiss with an attributed
note. It cannot rewrite historical questions or scores. Corrections require a new quiz version.
