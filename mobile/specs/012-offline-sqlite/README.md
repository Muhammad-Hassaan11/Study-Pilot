# Offline mobile storage and synchronization

Created: 2026-10-13. Status: Phase 1 implementation in progress; native device acceptance pending.

StudyPilot's personal study workspace must work without internet after initial sign-in and local setup. AI chatbot/generation and project rooms remain online features. Personal records previously created by AI remain available offline.

Roman Urdu summary: personal data pehle phone par save hoga; internet aane par Supabase se sync hoga. Sirf package install karna complete offline support nahi hai. Neeche har phase ki implementation aur verification alag track hoti hai.

## Documents

- [Detailed specification and phases](spec.md): architecture, database design, migration, synchronization, account handling, feature scope, and acceptance scenarios.
- [Implementation and verification checklist](checklists/requirements.md): existing baseline, pending work, phase gates, and evidence log.

## Delivery order

| Phase | Deliverable | Dependencies | Current status |
| --- | --- | --- | --- |
| 1 | Expo SQLite installation and database foundation | None | In progress |
| 2 | Local workspace, offline account access, data migration | Phase 1 | In progress |
| 3 | Reliable synchronization and backend contract | Phases 1-2 | Pending |
| 4 | Courses, timetable, tasks, deadlines, and exams offline | Phases 2-3 | Pending |
| 5 | Attendance, grading, Focus, settings, reminders, Overview | Phase 4 | Pending |
| 6 | Recovery, account lifecycle, native verification, rollout | Phases 1-5 | Pending |

Build and verify courses plus tasks end to end during Phase 4 before expanding to the remaining features. A phase is complete only when its checklist has implementation evidence and its exit tests pass. Documentation completion does not mean feature completion.

## Scope boundary

This plan targets the native Android/iOS application in `mobile/`. Keep the current mobile web build working, but full browser offline support and the separate Next.js website are separate work. Do not silently import native SQLite into the web bundle.

Existing Google-only onboarding remains in place. Legacy device data is migrated without reintroducing a new guest signup flow. Initial Google sign-in, first download of cloud records, account deletion, and cloud synchronization require connectivity. Previously downloaded personal data remains locally usable while cloud authentication is unavailable.

## Source references

- [Expo SDK 57 SQLite documentation](https://docs.expo.dev/versions/v57.0.0/sdk/sqlite/): installation, database persistence, transactions, configuration, and web limitations. Checked 2026-10-13; SDK must be checked again at implementation time.
- [Mobile agent instructions](../../AGENTS.md).
- [Existing mobile specification](../spec.md).
- [Account and removal policy](../009-overview-focus/phase-3-controls-auth-optimization.md).
- [Exam domain contract](../011-exams/README.md).
- [AI planner specification](../010-ai-planner/README.md).

This specification deliberately changes online-dependent personal saves and access-token-expiry-dependent offline access. It preserves existing academic calculations, Google onboarding, ownership, room authorization, and AI confirmation rules.
