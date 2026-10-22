# Phase 2 — Chat experience, courses, and classes

Status: specified, not implemented. Requirement prefix: AIP2. Depends on Phase 1.

## Entry points and visual design

**AIP2-01:** Add `/ai-planner` inside the existing Google-protected navigation group, with screen title “StudyPilot AI.” Replace the shared bottom-tab order with **Overview, Timetable, AI, Rooms, More**, following the user's navigation close-up. The central raised amber circle contains a dark sparkle icon and has the visible label “AI” and accessible name “StudyPilot AI.” The action opens/resumes the assistant; it does not activate the microphone. Keep Project room chat separate. More includes a visible Deadlines destination with All/Tasks/Exams/Reminders filters; contextual Overview/deadline links continue working. Existing manual tools remain available.

**AIP2-02:** Match the reference's warm ivory background, navy text, dark teal actions/messages, pale mint voice messages, white result cards, and amber microphone/central AI accents through semantic theme tokens. Reuse DM Sans for the compact bold assistant header, controls, and chat text; retain existing DM Serif Display for editorial headings elsewhere. Use a compact header, scrollable conversation, keyboard-safe composer, and persistent shared bottom navigation when the keyboard is closed. At 320, 390, and 430 logical-unit widths, long names and receipts wrap without horizontal overflow. Support enlarged text, reduced motion, screen readers, and at least 48-by-48 action targets. Reference colors are visual guidance, not pixel-sampled values; verify contrast in light and dark modes.

**AIP2-03:** Header contains a Back action, “StudyPilot AI,” and the mint/teal subtitle “Your study assistant.” Show “Tell me what to plan.” above four icon-and-label shortcuts: Classes, Tasks, Exams, Reminders. In the empty state, explain “Add classes, tasks, exams and reminders in your own words. Clear instructions save automatically.” Explain before first send that instructions and relevant planning details go to the configured AI service. Link to the privacy explanation; do not add a repetitive confirmation dialog to every request. Back returns to the prior valid app destination, falling back to Overview for a direct link.

Suggested prompts populate the composer without sending:

- “Physics every Monday from 10 to 11 AM in room 204, starting next week.”
- “Add a chemistry exam on November 20 at 9 AM. Remind me one day before.”
- “Remind me tomorrow at 7 PM to revise chapter 3.”
- “Move my next Physics class to 11 AM, keeping its duration.”

Examples are suggestions, never seeded records. Dates in suggestions must not become silently expired defaults.

## Conversation behavior

| ID | Requirement |
|---|---|
| AIP2-04 | Composer matches the reference: rounded text input with “Tell me what to plan...” placeholder, amber microphone button, separate dark teal circular Send button, and “Type or speak naturally” helper. Accept multiline text, show the 4,000-character limit while editing, and preserve an unsent draft per account. Send is disabled for whitespace, while another turn is active, or when offline. Return inserts a newline. Icons have accessible names; microphone recording/transcription states follow Phase 3. |
| AIP2-05 | Show truthful states: Interpreting, Need details, Saving, Saved, Could not interpret, Could not save, and Checking save status. Avoid invented progress percentages. A generated plan must never briefly render as Saved before commit. |
| AIP2-06 | Ask one concise question covering the essential missing facts. Multiple tightly related facts may be combined: “Which day, and what time does it finish?” A free-text answer always works; choice chips are optional. |
| AIP2-07 | Keep pending intent across follow-up turns and navigation/restart within the retention period. Display a concise pending-intent summary so “11 AM” is visibly associated with the correct class. Save nothing until the operation is complete. |
| AIP2-08 | “Cancel that” while a clarification is pending discards that pending plan with no domain writes. During uncertain execution it first checks status. After a save, offer an eligible Undo or explain that class cancellation/deletion is outside this version. |
| AIP2-09 | If a new unrelated instruction arrives during clarification, ask whether to replace or finish the pending request. Never silently combine unrelated work. “Also add…” may extend the pending group explicitly. |
| AIP2-10 | Read-only requests such as “What classes do I have tomorrow?” and “What would happen if I moved Physics?” do not mutate records. A preview remains unsaved until an explicit instruction to apply it, followed by revalidation. |
| AIP2-11 | Saved receipts use white rounded cards with a mint success icon, bold “Timetable updated” or “Added to your planner” heading, icon-led canonical detail rows, and a dark teal primary View button beside a quieter eligible Undo button. A batch shows every item and supporting course/period creation, expanding when needed rather than truncating. Use absolute dates, weekday labels, timezone, times, room, and reminder state. “View timetable” focuses the affected date/class; “View items” opens the canonical group list. Do not show a success icon until commit. |
| AIP2-12 | Announce new assistant replies/status changes accessibly without repeatedly reading the entire transcript. Keep keyboard focus in the composer during clarification. Scroll to the newest reply unless the user is reviewing older messages; then show a new-message affordance. |

Do not stream partially formed tool arguments or executable actions to the UI. If text streaming is used, it must not promise a save before receipt. Leaving the screen is allowed; the operation remains recoverable through status reconciliation rather than requiring the user to stay on a spinner.

## Reference-specific screen behavior

**AIP2-24:** Classes/Tasks/Exams/Reminders shortcuts set a composer hint and offer relevant example prompts. They do not send, mutate data, navigate away, or limit the assistant to one domain; mixed requests still work. Selecting a shortcut must not overwrite a nonempty draft. Use accessible selected states, permit wrapping at large text sizes, and do not confuse these shortcuts with bottom navigation.

**AIP2-25:** Typed user messages are right-aligned dark teal bubbles with readable light text; voice messages are right-aligned mint cards with Play/Pause, measured waveform or honest fallback, elapsed/total duration, “Voice message” label, and final transcript. Assistant questions and saved-result cards are left-aligned. Display actual localized message timestamps. If delivery ticks are used, label them as message received, never human-read status or domain-save confirmation. Do not use decorative fake waveforms, timestamps, or success marks as live data.

**AIP2-26:** The central AI button is visually prominent in every shared bottom bar, including when another destination is active, but its selected state applies only on `/ai-planner`. Ordinary selected tabs use the reference's mint treatment. Use equal-width hit regions and reserve space for the raised circle so it does not cover content, the composer, or system gestures. Back from a receipt destination to AI restores scroll, draft, and operation status without resending. The AI route has exactly one shared bottom bar.

**AIP2-27:** Keep the composer above the safe-area/bottom bar with the keyboard closed. When the keyboard opens, move the composer above it and hide the bottom bar to retain usable conversation space; restore the bar on dismissal without resetting state. Category shortcuts may scroll away on short screens. New-message affordances and result-card actions remain reachable. Microphone, send, and playback controls never overlap at narrow widths or large text sizes.

**AIP2-28 — Visual fixtures:** Use the user's full-screen image as composition reference and the navigation close-up as the authoritative tab order. Fixture A: an existing uniquely resolved Physics course, Mondays 09:00–10:00, October 12–December 14, 2026, room B-204, reminder 15 minutes before, with a committed timetable receipt. Fixture B: a voice message adding a Calculus exam October 16 at 10:00 in Hall A, one-day reminder, and revision task due October 15; its receipt links to both items. Freeze fixture time before these dates. The reference's “Physics”/“Applied Physics” naming difference is not permission to rename a course. Actual receipts always use the resolved canonical name. Capture empty, clarification, recording, transcribing, failure, saved, Undo-unavailable, and keyboard states as well as the populated reference composition.

## Course and period resolution

**AIP2-13:** Resolve by stable context and explicit identifiers first, then unique normalized course name/code in the selected or explicitly named period. Normalization may ignore case and surrounding whitespace but must not merge distinct courses based on fuzzy similarity. “Math” matching Mathematics I and Mathematics II requires a question showing code/period, not an arbitrary choice. An AI similarity score alone never authorizes a target.

**AIP2-14:** Create a missing course automatically when the name is explicit and the period is resolved. Missing optional metadata stays blank. If no period exists, create the documented undated “My studies” period in the same transaction. When there are multiple plausible periods and no selected/explicit scope, ask which one. A selected period that has ended cannot silently receive a new future class.

**AIP2-15:** Course creation and the requested class/deadline are one group. A validation failure or clarification must leave no orphan “Physics” course behind. Existing course metadata is not overwritten when interpreting a class request. Include any newly created supporting records in the receipt and Undo dependency analysis.

## Time interpretation

**AIP2-16:** Resolve relative dates from server receipt time in the relevant timezone and freeze that reference for the pending turn. The word “tomorrow” in a new follow-up is anchored to that follow-up's receipt time; an earlier explicit date stays anchored to its original turn. Crossing midnight during a clarification does not silently shift the originally requested class.

| Phrase or situation | Required behavior |
|---|---|
| “Tomorrow” | Next local calendar date, not now plus 24 hours |
| Bare weekday, such as “Monday” | Closest date on or after today; if today's stated time has passed, clarify rather than silently advancing a week |
| “Next Monday” | Monday in the next Monday–Sunday calendar week; show its absolute date in the pending summary/receipt |
| “Every Monday starting next week” | Weekly pattern beginning in the next Monday–Sunday week; first occurrence follows the given weekday |
| Numeric date such as 03/04 | Clarify month/day order unless explicitly established for this conversation; prefer named months or ISO dates |
| Missing year | Use the current local year only if the date has not passed; otherwise ask whether the following year was intended |
| “At 10” / “in the evening” | Ask for missing AM/PM or exact time unless explicit context resolves it |
| Daylight-saving gap | Explain the unavailable local time and ask for a valid time; never shift silently |
| Repeated clock time | Ask earlier/later occurrence and store the fold choice |
| End before start | Ask for correction or explicit overnight intent; overnight classes are unsupported in this release, with no automatic two-class split |

Profile timezone changes affect future interpretations, not existing records' stored timezone or instants. A weekly class retains local wall-clock times across daylight-saving changes. A date-only item does not acquire a timezone-derived midnight instant.

## Class creation and edits

**AIP2-17:** “Physics on October 19 from 10 to 11 AM in room 204” creates one class. “Physics every Monday…” creates a weekly series. Require end time or explicit duration. When moving an existing class with “keep its duration,” derive the existing duration deterministically. If the user omits room/instructor, do not ask for them just to fill the screen.

**AIP2-18:** Weekly rules support one or more weekdays, an effective start date, and optional inclusive end date. No alternate-week, monthly, holiday-calendar, or free-form recurrence engine is included. If a requested rule cannot be represented, explain and ask for supported dates/patterns. Period bounds constrain occurrences, but do not silently shorten an explicitly requested date range.

**AIP2-19:** Editing “Monday's Physics” requires a unique occurrence or a clarification of date/series. A request saying “this class” changes only the selected future occurrence. “All future Monday Physics classes starting October 19” changes the identified future series from that date. An ambiguous “change Physics to 11” requires scope clarification. Preserve unrelated days, room, instructor, exceptions, and past attendance.

**AIP2-20:** Apply existing historical protections: started/in-progress occurrences cannot be moved through this feature; series revisions begin no earlier than tomorrow in both relevant zones and after the latest saved revision. Today’s future occurrence can be changed through its occurrence scope. Do not cancel an occurrence implicitly to implement a move.

## Conflicts and duplicates

**AIP2-21:** Detect overlapping active personal classes and timed exams with known end times, including conflicts within the proposed batch. For a one-off target, inspect its interval. For weekly rules, inspect the next 366 days or the earlier series end, including existing exceptions and timezone transitions. State this horizon; do not claim an unbounded series has no future conflicts. An exam with only a start time cannot produce a complete interval-overlap guarantee.

**AIP2-22:** On a conflict, do not commit any part of the group. Identify both items with date/time and ask whether to choose another time or keep the overlap. “Keep both” authorizes only the current displayed conflict set and plan revision; recheck it at commit. Never reschedule an unrelated item automatically. The resulting records retain the existing conflict indicator.

**AIP2-23:** Check semantic duplicates separately from network idempotency. If a newly requested class exactly matches course, occurrence/rule, times, timezone, and room, report “This class is already on your timetable” with View and no write. If it may be a second intentional session, ask whether to add another or update the existing one. Same room/name alone is not sufficient to merge two records.

## Example journeys

1. **New workspace:** “Add Physics every Monday at 10 AM in room 204.” Assistant asks the finish time. Student: “11:30.” One atomic operation creates My studies, Physics, and the weekly series, then returns the precise first date and no-end recurrence state. No form opens.
2. **Existing course:** “Move my next Physics class to 11 AM, keeping its duration.” Resolve one upcoming occurrence; check conflicts; update only that occurrence. Other weeks and attendance stay unchanged.
3. **Ambiguous target:** Two Physics courses exist in different periods. Ask which period/code. No supporting record or partial schedule is saved while waiting.
4. **Informational message:** “Can you add classes from chat?” Explain capability. Do not create a sample class.
5. **Correction before save:** A pending class needs an end time. Student: “Actually make it Tuesday, 10 to 11.” Replace the pending day/time and validate the corrected group once.

Phase completion requires populated/empty/error/keyboard visual captures, accessible free-text clarifications, genuine canonical timetable updates in integration tests, and no form-filling dependency. See [acceptance](acceptance.md).
