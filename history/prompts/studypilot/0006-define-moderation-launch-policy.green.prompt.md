---
id: 0006
title: Define moderation launch policy
stage: green
date: 2026-10-04
surface: agent
model: GPT-6
feature: studypilot
branch: main
user: SUPREME TRADERS
command: Phase 5 and 6 implementation
labels: [rooms, community, moderation, notifications]
links:
  spec: specs/web/spec.md
  ticket: null
  adr: null
  pr: null
files:
  - src/lib/social-store.ts
  - src/lib/social-types.ts
  - src/lib/file-validation.ts
  - src/components/social.tsx
  - src/app/api/social/route.ts
  - src/app/api/social/files/route.ts
  - src/app/api/moderation/route.ts
  - src/app/moderation/page.tsx
  - src/app/rules/page.tsx
  - specs/web/005-project-rooms/verification.md
  - specs/web/006-community-notifications/verification.md
tests:
  - tests/social.test.ts
  - tests/browser/social.spec.ts
---

## Prompt

You are the moderator at launch. All reports go into one queue, which you can review in the Supabase dashboard or a simple admin page.
- Auto-hide: content reported by 3 different users is hidden until you review it, so one person cannot silence a post alone.
- Review target: 72 hours. Don't promise 24 hours when you are one person.
- Actions: dismiss, remove content, warn the user, or block the account.
- Urgent cases: threats, self-harm, or illegal content get removed first, before the queue.
- Appeals: a contact email on the rules page.
- Later: add trusted student volunteers as moderators once the forum is busy.
Two things to be honest about:
- Private rooms: you will be able to see reported room content. Say this in the privacy policy ("reported content is reviewed by the moderator"). Only room members can report room content.
- Guests: blocking a guest account does not stop them from making a new one. That is acceptable for v1, and rate limits can come later if abuse appears.

## Response snapshot

Implemented a private operator queue, distinct-reporter hiding, urgent hiding, recorded dismiss/remove/warn/block actions, private-room reporting restrictions and honest guest-block disclosure. Clarified that the assistant cannot supply continuous unattended moderation.

## Outcome

- Impact: Working shared-data, Q&A and notification workflows in the local preview.
- Tests: Final commands and results are recorded in the phase verification documents.
- Files: Additive shared tables, authenticated APIs, UI, tests and documentation.
- Next prompts: Supply real operator/contact configuration and remaining lifecycle policies.
- Reflection: Do not interpret placeholder policy wording as actual deployment configuration.

## Evaluation notes (flywheel)

- Failure modes observed: Restricted Node OS lookup; browser navigation race in initial test code; concurrent development-build resource contention.
- Graders run and results: See phase verification evidence for final results.
- Prompt variant: none.
- Next experiment: Representative constrained-device and student usability measurements before release.
