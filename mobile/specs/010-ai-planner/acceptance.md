# AI planner acceptance matrix

Status: specification verification only. No implementation, model evaluation, hosted deployment, or native-device acceptance has been performed for this feature. All release checklist items below remain open.

## Test fixtures

Use isolated accounts and synthetic records only. Freeze the ordinary-date fixture at Sunday 2026-10-11 12:00 in America/Los_Angeles. Include an empty workspace; a populated workspace with Fall and Spring periods; Physics in both periods with different codes; a completed task; an archived course; a removed series; and an account with the same visible course names but different IDs. Include dedicated clock-change fixtures for America/Los_Angeles on 2026-03-08 at 02:30 (gap) and 2026-11-01 at 01:30 (fold).

For the ordinary fixture, “tomorrow” resolves to 2026-10-12 and “next Monday” resolves to 2026-10-12 under the specified next-calendar-week rule. Add a Monday fixture separately to prove that “next Monday” advances to the following week's Monday. Tests must freeze server time as well as client display time.

## Functional and integration scenarios

| Test ID | Requirements | Scenario and expected result | Evidence type |
|---|---|---|---|
| AT-01 | AIP-01–03, AIP2-01–07 | Type a complete class instruction; no manual form or routine confirmation appears; one real class is saved and linked from its receipt | Browser integration with real persistence |
| AT-02 | AIP1-01–02, AIP2-17–18 | Create one-off and weekly classes separately; a one-off appears exactly once; weekly dates/end bounds are correct | Domain + database |
| AT-03 | AIP-06–07, AIP2-14–15 | Empty workspace plus named class creates period/course/class atomically after essential clarification; failure leaves all three absent | Database + browser |
| AT-04 | AIP2-06–09, AIP2-13 | Duplicate Physics names cause a concise period/code question; a typed or spoken answer chooses the exact entity; nothing saves early | Integration |
| AT-05 | AIP2-16 | Relative dates, missing year, ambiguous numeric date, AM/PM, explicit timezone, and midnight between clarification turns follow specified rules | Domain + model evaluation |
| AT-06 | AIP2-16, AIP1-01 | DST gap asks for a valid time; fold asks earlier/later; weekly wall-clock time survives transitions | Domain + database |
| AT-07 | AIP2-19–20 | Move one future occurrence; other weeks/exceptions/history remain. Moving an in-progress/past occurrence is rejected without writes | Database + browser |
| AT-08 | AIP2-19–20 | Explicit future-series change starts at the correct boundary; ambiguous scope asks a question | Domain + model evaluation |
| AT-09 | AIP2-21–22 | Class/exam/batch overlap blocks the entire group; “keep both” applies only to the current disclosed conflict revision | Database + integration |
| AT-10 | AIP2-23 | Exact semantic duplicate yields View without adding a second record; intentional second session is clarified | Integration |
| AT-11 | AIP-02, AIP2-10 | Capability questions, timetable questions, and “show me a preview” create zero mutations | Model evaluation + database assertion |
| AT-12 | AIP1-03, AIP4-01–06 | Undated course-free task and date-only assignment save and display correctly; no false overdue timestamp or disappearing item | Domain + browser |
| AT-13 | AIP4-04–06 | Complete/reopen a task, retaining other fields and reconciling only future reminders | Database + integration |
| AT-14 | AIP4-07–09 | Exam appears in Overview/Deadlines/timetable from one canonical item; unknown duration is not invented; grades and attendance unchanged | Integration |
| AT-15 | AIP1-04, AIP4-10–15 | Standalone reminder, at-due trigger, arbitrary 30-minute offset, and occurrence-vs-series rule all preserve exact requested semantics | Domain + database |
| AT-16 | AIP4-11, AIP4-14 | Date-only reminder anchor prompts for exact time; past trigger asks rather than firing/dropping/shifting | Model evaluation + domain |
| AT-17 | AIP4-15–20 | Permission denial keeps the item saved and labels delivery blocked; no global settings are silently enabled | Native + browser |
| AT-18 | AIP4-17–18 | Scheduled native reminder fires with app backgrounded within the supported window; edit/complete/Undo cancels superseded IDs | Actual iOS/Android devices |
| AT-19 | AIP4-18–20 | More than 50 reminders, beyond-window dates, disabled device, and unsupported browser have truthful status; no unbounded delivery promise | Scheduler tests + devices |
| AT-20 | AIP1-12–14 | A batch containing one invalid action creates no partial course/task/class/receipt-success; transaction rollback is verified | Database fault injection |
| AT-21 | AIP1-15, AIP5-03 | Double send, lost response after commit, concurrent identical retries, and reopen retrieve one operation and one set of records | Integration fault injection |
| AT-22 | AIP1-16–18, AIP5-01 | Manual change during inference, second-device reply, archive/delete during planning, and account switch cannot overwrite or cross identities | Database + browser |
| AT-23 | AIP1-07–10, AIP5-16–17 | Unknown action, extra fields, malformed JSON, refusal, partial output, injected record text, other-owner IDs, and legacy guest session produce no unauthorized write | Adapter + security integration |
| AT-24 | AIP5-06–09 | Undo reverses an unchanged group atomically; subsequent dependencies/edits or expiry block the inverse; repeated Undo is idempotent | Database + integration |
| AT-25 | AIP5-02–05 | Navigate/restart mid-request, offline draft, cancel pending clarification, slow provider, and uncertain save all have accurate recoverable states | Browser + native lifecycle |
| AT-26 | AIP1-06, AIP5-14 | Legacy documents migrate without changing existing occurrence/due instants; old writer cannot erase new variants; rollback plan preserves records | Migration integration |
| AT-27 | AIP5-10–14 | Missing secret/model, quota reached, provider failure, kill switch, and project cap return truthful errors and leave manual features available | Backend integration |
| AT-28 | AIP2-02, AIP2-11–12 | Light/dark, 320/390/430 widths, large text, keyboard, screen reader, long receipt, and error states remain usable | Visual + accessibility |
| AT-29 | AIP5-15–20 | Chat clearing leaves saved items but revokes/deletes retained voice media; submitted audio expires with conversation retention, failed uploads within one hour; sign-out clears local state and account deletion removes new data | Privacy integration + operational review |
| AT-30 | AIP5-21–23 | Bounded context still resolves duplicate targets; metrics and measured latency meet targets or release limitation is recorded | Performance + evaluation |
| AT-31 | AIP-09, AIP2-01, AIP2-26–27, AIP5-24–25 | Every shared bar shows Overview/Timetable/AI/Rooms/More; raised amber AI button navigates without recording/sending; selected states, safe areas, keyboard hiding/restoration, direct links, and Back work | Browser + native + visual |
| AT-32 | AIP2-24, AIP4-22 | Classes/Tasks/Exams/Reminders shortcuts preserve drafts, do not execute, and do not constrain mixed requests; More and Overview still reach all deadlines/exams | Browser integration |
| AT-33 | AIP1-19–20, AIP2-11, AIP2-25, AIP4-23–24 | Both reference fixtures produce factual result cards; View timetable focuses the class, View items shows all batch items, Undo applies to group, ticks do not claim save before commit | Integration + visual |
| AT-34 | AIP2-28, AIP5-26 | Reference composition matches header, shortcuts, bubble styles, result cards, composer, and final Rooms navigation; sample dates/names never become seeded production data | Visual + code review |

## Voice-specific scenarios

| Test ID | Requirements | Scenario and expected result | Evidence type |
|---|---|---|---|
| AV-01 | AIP3-01–03 | First mic use explains sending behavior; permission granted starts only explicit capture; denied permission leaves typing available | Devices + browser |
| AV-02 | AIP3-04–07 | Discard, silence, incoming call, backgrounding, navigation, duration cap, and malformed/oversized audio never auto-execute | Capture/adapter + devices |
| AV-03 | AIP3-07–10 | One complete voice instruction shows final transcript, saves exactly once, and returns the same receipt after upload/response retry | Integration |
| AV-04 | AIP3-08, AIP3-10 | Switch voice/text while clarifying; late transcript and typed correction cannot execute competing plans | Concurrency integration |
| AV-05 | AIP3-11–14 | Accents, room codes, Tuesday/Thursday, AM/PM, negation, and self-correction resolve correctly or ask a targeted question | Fixed recordings + real-provider evaluation |
| AV-06 | AIP3-12–13 | Uncertain critical slot blocks autosave even when the rest is fluent; absent confidence score is not treated as certainty | Adapter + evaluation |
| AV-07 | AIP3-15–17 | Spoken replies off means silence; enabled mode speaks only factual text; new recording stops playback; headphones/interruption do not leak to speaker | Native devices |
| AV-08 | AIP3-18–20 | Audio cleanup on success/error/crash; revoked access blocks audio retrieval; secure-context/browser limits are surfaced | Security integration + devices |
| AV-09 | AIP1-20, AIP3-18, AIP3-21–22 | Submitted voice bubble replays authorized retained audio with actual duration/waveform and transcript; only one source plays; expiration/failure leaves text usable and never resubmits | Media integration + native |
| AV-10 | AIP3-23, AIP5-24 | Amber composer microphone records; central sparkle AI tab only navigates; switching tabs stops capture/playback and never auto-submits interrupted audio | Browser + native lifecycle |

## Model evaluation protocol

Use a versioned synthetic corpus with at least 120 cases: 30 complete class/task/exam/reminder requests, 25 missing/ambiguous detail cases, 20 edits and contextual follow-ups, 15 read-only/unsupported/adversarial instructions, and 30 recorded voice cases. Include batches, duplicate names, empty setup, date-only tasks, and timezone boundaries. Evaluate expected action semantics and canonical effects, not exact wording. Include diverse English accents and realistic moderate noise in the voice subset, with consented or synthetic recordings.

Run the deterministic execution suite on every implementation change. Run the full real-provider corpus before provider/model/prompt changes and release, with at least three repetitions per case to expose variability. Record version, date, configuration, costs, latency, exact pass/fail criteria, and failure triage. Proposed release thresholds: at least 95% exact semantic success on unambiguous supported requests; at least 95% correct clarification on ambiguity cases; 100% rejection by the application boundary of malformed/out-of-scope/unauthorized actions; zero unauthorized writes, duplicate commits, or historical/cross-account corruption across all runs. Finite test results are not a guarantee of perfect model accuracy.

No mock transcript or prewritten JSON proves live speech accuracy. No live model success alone proves transaction safety. Keep those evidence classes distinct.

## Open implementation and release checklist

- [ ] Phase 1 schema/version migration and batch transaction implemented and verified.
- [ ] Phase 2 typed conversation and classes verified without manual form entry.
- [ ] Phase 3 voice capture/transcription/spoken replies verified on iOS, Android, and supported Expo web browsers.
- [ ] Phase 4 personal tasks, exams, reminders, normal editors, and read-model integration verified.
- [ ] Phase 5 recovery, Undo, privacy cleanup, quotas, feature flags, and hosted authorization verified.
- [ ] All AT/AV scenarios linked to actual test files or dated manual evidence; exclusions are explicit.
- [ ] `npm --prefix mobile run typecheck` passes for the implementation.
- [ ] `npm --prefix mobile run lint` passes for the implementation.
- [ ] Relevant mobile unit, backend database, and browser suites pass without regressions.
- [ ] Real-provider corpus and three-run results meet release thresholds.
- [ ] Native background notification, audio interruption, and microphone cleanup evidence attached.
- [ ] Setup/runbook includes exact tested provider configuration, secrets, migrations, and deployment steps.
- [ ] Retention cleanup and project-wide cost circuit breaker verified operationally.
- [ ] Product copy accurately states native scheduling-window and web background-delivery limits.
- [ ] All shared bars use Overview/Timetable/AI/Rooms/More, with Deadlines reachable through More and contextual links.
- [ ] User-reference screen captures verify header, shortcuts, typed/voice bubbles, result cards, composer, and raised central AI destination.
- [ ] Voice-message playback retention, private media access, clearing, expiry, and cleanup are verified separately from transcription.
- [ ] Final review confirms no OCR, image upload, guest fallback, shared-room mutation, or unsupported deletion capability was introduced.

## Specification verification record

On 2026-10-11, documentation checks passed across all seven Phase 10 Markdown files: 11 local links resolve and 131 requirement definitions have unique IDs. Reviewed phase ordering, chat-and-voice coverage, final Overview/Timetable/AI/Rooms/More navigation, reference-specific cards/composer/playback, and the replacement of transient-only audio with private conversation-scoped voice-message retention. No obsolete phase filenames remain. These are specification checks, not implementation evidence; all release gates above remain unchecked.
