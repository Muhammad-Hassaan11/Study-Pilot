# Phase 5 implementation plan

Development increment authorized 2026-10-04. Preserve existing planner and academic work.
Use the existing SQLite connection and opaque session identity, with separate shared tables.
Room membership is checked on every read, write, file retrieval and polling reconciliation.
Atomic transactions enforce capacity, operation deduplication, version checks and activity.
Use member-editable tasks, notes/links, immutable chat, unique pins and structured reminders.
Store private file bytes transactionally beside metadata; never expose a public file path.
Poll active room views every second with bounded chat history; reconcile after reconnect.
All times use existing explicit-timezone conversion with DST ambiguity rejection.

Unresolved policy gates: creator/final-member departure, shared-account deletion, recovery
duration and report operator. Do not invent privileges or retention promises. Recovery is
enabled only with an explicitly configured positive finite window. Public community posting
requires report operations; local development preview remains labelled. No deployment.

Verification: two-account journeys, cross-room denial, last-place joins, retries, conflicts,
completion ownership, live reconciliation, file authorization, mobile and keyboard use.
Performance and representative usability success criteria remain measurement gates.
