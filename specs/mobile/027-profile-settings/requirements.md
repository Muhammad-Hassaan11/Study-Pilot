# Profile and Settings – Requirements and Acceptance

**Baseline:** owner-approved mockups dated 2026-12-10: [Profile](previews/profile.png), [Settings](previews/settings.png). See [design](design.md).
**Scope:** redesign of `app/profile.tsx` and `app/settings.tsx`. The account, sync, notification and deletion behaviour behind them stays as it is; this spec changes layout and adds the items marked **New**.

## Profile

| ID | Requirement |
| --- | --- |
| REQ-PRO-001 | Header shows the round profile photo with an edit badge, the name, a line "Degree · Semester N" (each part only if set), and an optional one-line bio. |
| REQ-PRO-002 | Tapping the photo opens the existing photo dialog (Choose photo, Take photo, Use Google photo / Stop using Google photo, Remove photo) with unchanged behaviour. |
| REQ-PRO-003 | "Edit profile" opens a sheet with name, university, **degree (New, optional, ≤ 80 chars)**, **semester (New, optional, 1–12)**, **bio (New, optional, ≤ 80 chars)** and study timezone; existing validation, unsaved-changes warning and save/reload messages are kept. |
| REQ-PRO-004 | Top-right gear opens Settings. Back returns to the previous screen. |
| REQ-PRO-005 | "This week" shows four cards in a 2×2 grid: classes this week, focus time this week, active days this week (as n/goal), and active applications. Each opens its own screen (Timetable, Focus, Wellness, Career). |
| REQ-PRO-006 | Card numbers are computed from the same data the feature screens use; nothing is stored twice. Loading shows a placeholder; a feature never used shows 0, not an error. |
| REQ-PRO-007 | "Achievements" is a horizontal row of badges derived on the device from existing data (e.g. First CV, first 5 km run, joined a club, 7-day focus streak, first exam added). Only earned badges show; with none earned the section shows one line: "Your achievements will appear here." |
| REQ-PRO-008 | Achievements are never invented: each badge has a rule that reads saved records, and the rule is covered by a test. |
| REQ-PRO-009 | "My spaces" lists the student's clubs with a role badge (OWNER / ADMIN / MEMBER), their project rooms with member count, and "My CV · N CVs". Each row opens that space. Empty groups are hidden. |
| REQ-PRO-010 | "Kaivo AI can use" has switches: Classes & deadlines (on), Hisaab summary (on), Wellness summary (on), Career & CV (on), Journal (**off by default**). Saved per account on the device. |
| REQ-PRO-011 | Until Kaivo AI reads these switches, a small line under the section says "Kaivo AI will respect these choices in an upcoming update." It is removed when the AI honours them. |
| REQ-PRO-012 | Privacy: Profile never shows money amounts per entry, journal text, workout details or other people's data; only counts and summaries. The page is visible only to its owner. |
| REQ-PRO-013 | Works in light and dark theme and with large text; every control has an accessible label; touch targets ≥ 44 pt. |

## Settings

| ID | Requirement |
| --- | --- |
| REQ-SET-001 | Account card at the top: photo, name, Google email, sync state ("Synced 2 min ago", "Waiting to sync", or "Offline"), and "Edit profile ›" which opens Profile's edit sheet. Tapping the sync line opens Sync status. |
| REQ-SET-002 | Grouped sections in this order: Appearance, Notifications, Study, Kaivo AI, Privacy & data, then Sign out and the version line. Each row has an icon, a label, its current value in grey, and a chevron when it opens another screen. |
| REQ-SET-003 | Appearance: Theme (System / Light / Dark segmented control), Accent color (five dots: Mint, Ocean, Lavender, Mango, Rose; selected one ringed), Text size (Default / Large). Changes apply immediately, as today. |
| REQ-SET-004 | Notifications: "Device notifications" shows On / Off / Not enabled and opens the existing notification preferences; "Default reminder" shows the current offset (e.g. 30 min before) and opens reminder timing. |
| REQ-SET-005 | **New:** per-feature switches – Classes, Deadlines & exams, Hisaab evening report, Workout reminder, Clubs & rooms. Turning one off cancels that feature's scheduled local notifications and stops new ones; turning it on schedules again. Existing reminders' own settings are not changed. |
| REQ-SET-006 | Study: "Study timezone" shows the zone and opens the timezone picker; "Bottom tabs" shows the current tab names (truncated) and opens Customize navigation. |
| REQ-SET-007 | Kaivo AI: "Spoken replies" switch is the same setting as the toggle in the AI screen (one source of truth); "What Kaivo AI can use ›" opens Profile scrolled to its section. |
| REQ-SET-008 | Privacy & data: Sync status ›, Where your data lives › (existing Account and data screen), and "Delete account and personal data" in red, which keeps the current confirmation flow. |
| REQ-SET-009 | "Sign out" is a full-width outline button and keeps the existing behaviour (including the warning when unsynced changes would be lost). |
| REQ-SET-010 | The version line shows the app version from the build (e.g. "Kaivo 1.0.0"). |
| REQ-SET-011 | Light and dark theme, large text and screen readers are supported; destructive actions are announced as such. |

## Acceptance

| ID | Check |
| --- | --- |
| AC-01 | Profile and Settings match the two previews in structure and order (data may differ). |
| AC-02 | Every existing setting is still reachable; no behaviour of sign-out, deletion, sync or photo changes. |
| AC-03 | Turning off "Workout reminder" removes the pending workout notification; turning it on restores it. Same for the other four switches. |
| AC-04 | A fresh account shows zeros, no achievements line text, and hides empty "My spaces" groups; no errors. |
| AC-05 | Journal switch is off on a new account; changing a switch survives app restart. |
| AC-06 | Achievement rules have unit tests; `tsc`, lint (no new errors) and the mobile test suite pass. |
