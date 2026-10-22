# Phase 1: Foundation, identity, and mobile visual system

**Created:** 2026-10-07  
**Status:** Implementation reviewed; see [current audit](../implementation-audit.md). Remaining native and hosted release gates are not declared complete.  
**Requirement prefix:** MP01  
**Depends on:** None. Provides the shell and account boundary for every later phase.  
**Primary screens:** M02, M13

Read the [mobile product specification](../spec.md), [visual and behavior contract](../frontend-spec.md), and this phase together. All shared quality requirements apply from the first functional increment. Phase numbers are mobile delivery organization, not web phase IDs, branches, or completed milestones.

## Outcome and scope

Establish the reusable visual language, safe-area layout, navigation model, guest/Google account continuity, profile, appearance, study timezone, and Settings shell. Academic and delivery settings are completed by their owning later phases.

**Canonical image sources:** [download (2).png](<../images/download%20%282%29.png>), [download (6).png](<../images/download%20%286%29.png>).

V/B/D/O keep the meanings defined in the shared specification: visible evidence, inherited behavior, adopted design default, and unresolved design. The detailed reference sections below retain those distinctions. Phase requirements make the deliverable testable; they do not claim that a screenshot proves persistence, permissions, or an unpictured screen design.

## Prioritized user journeys

### MP01-US-001 — Enter my own workspace (P1)

A student continues as a guest or with Google and sees an honest empty Overview with access to released tools.

**Independent test:** Compare both identity types with no courses; restart and verify continuity without sample records.

### MP01-US-002 — Find tools and return safely (P1)

A student uses More, the workspace menu, tabs, and Back without losing their place or being sent to an unrelated course.

**Independent test:** Navigate between released roots and one full-screen editor; verify selected tab and dirty-form protection.

### MP01-US-003 — Personalize and protect my account (P1)

A student changes name, study timezone, and appearance, links Google, and understands recovery/deletion consequences.

**Independent test:** Save/reopen preferences, cancel linking, simulate an existing-account conflict, and switch identities.

## Detailed screen and visual requirements

### M02 — Your workspace

**Reference:** Image 5 right.

**V:** Header includes left back chevron, logo/wordmark, SA avatar. Title “Your workspace”, subtitle “All your study tools in one place.” Seven tall rounded rows in order: Overview, Timetable, Deadlines, My courses, Academic progress, Project rooms, Settings. Each has a leading outline icon and trailing chevron. Overview has mint fill and a small dark dot before its chevron in the fixture. Below a divider: larger SA avatar, Sara Ahmed, “Student workspace”. More tab selected.

**D:** The row highlight/dot represents the most recently used workspace destination; fixture starts at Overview. The bottom tab still reflects the currently displayed More destination. Academic progress opens the last selected Attendance/GPA subtab, initially Attendance. Project rooms opens the room list rather than arbitrarily entering a room. Profile footer opens the same account surface as the avatar. Never infer administrative roles from “Student workspace”.

### M13 — Settings

**Reference:** Image 1 left.

**V:** Brand/SA header, Settings title. Profile row: larger SA avatar, Sara Ahmed, “University not added”, chevron. Sections:

- **Study preferences:** University grading system / “Custom · 4.0 scale”; Target semester GPA / 3.50; Default attendance / 75%; leading cap/chart/calendar icons and trailing chevrons.
- **Reminders:** In-app reminders toggle on (mint track, dark thumb); Browser notifications toggle off (gray track, white thumb); Reminder timing / “1 day + 3 hours”; bell/monitor/clock icons.
- **Appearance:** Light/Sun selected mint, Dark/Moon, System/Monitor segmented control.
- Guest account card: person icon, “Guest account”, “Sign in with Google to keep your data safe.”; outlined Sign in with Google button with colored Google mark.
- Red trash action “Delete account and personal data”. More tab selected.

**B:** Profile/target/default/timing rows open their editors. Default attendance changes newly created courses only; existing overrides persist. Target is finite within the saved GPA scale; missing grade rules require setup. Theme applies throughout the app, persists, and System follows OS appearance changes. Guest and Google accounts have equal released features; linking must preserve guest data and expose account conflicts without silent merge. Failed sign-in preserves local/account state. Deletion must show concrete affected data and shared-content treatment before final confirmation; implementation depends on the actual approved retention/deletion policy.

**D:** On native platforms replace Browser notifications with **Device notifications** and a relevant device icon. On web retain the reference label. State derives from real platform permission and app preference; requesting permission follows a deliberate enable action, and denied state explains how to change settings. In-app and device/browser channels remain independent. Never show delivery enabled merely because a local toggle changed. The guest safety sentence is screenshot copy; production copy must truthfully describe implemented sync/recovery rather than guarantee safety. No deletion endpoint or platform notification capability is implied by these designs.

## Foundation visual contract

### 3.1 Canvas, spacing, and geometry

**MOB-002 V:** Use a warm ivory surface, deep navy text, mint selection/success surfaces, fine blue-gray borders, and restrained accents. Screens have generous breathing room without heavy shadows. Main cards are rounded rectangles with thin outlines; filled areas stay pale except primary actions and the next-class/submission banners.

**MOB-003 D:** The following are initial implementation tokens estimated from the visible images, not sampled exact source values. Use density-independent units; the attached raster widths are presentation scale, not phone layout dimensions. Validate against the supplied images at a consistent viewport before freezing tokens.

| Token | Initial target | Usage |
|---|---|---|
| Canvas | `#FAFAF4` | Main warm background |
| Primary ink | `#071A30` | Headings, body emphasis, active icons |
| Deep teal/navy | `#103544` | Primary buttons, logo tile, hero banners |
| Secondary ink | `#50687F` | Course metadata, helper copy |
| Fine border | `#D5DFE1` | Inputs, cards, row separators |
| Pale mint | `#D9F4DF` | Selected tabs, chips, successful states |
| Strong mint | `#7BCDAC` | Progress fill and course stripe |
| Success ink | `#007D66` | Positive status text/icons |
| Warning surface/ink | `#FFF0DD` / `#F4770A` | Attendance caution and due-soon accent |
| Danger surface/ink | `#FDE8E6` / `#E92727` | Shortage, overdue, deletion |
| Blue/lavender surface | `#E8EEF2` / `#ECECFA` | Database class, GPA tiles |
| Spacing scale | 4, 8, 12, 16, 20, 24, 32 | Reusable spacing rhythm |
| Horizontal screen inset | 20, compact minimum 16 | Shared aligned content edges |
| Standard card radius | 12–16 | Cards, fields, panels |
| Chip/avatar radius | Full pill/circle | Tags and identities |
| Standard field/action height | 48–56 | Inputs and primary buttons |
| Standard border | 1 | Thin low-contrast outlines |

**MOB-004 V:** Fine mint orbital arcs and occasional small filled mint dots decorate top-right and sometimes lower corners. Hero banners contain subtler arcs. Decoration stays behind content, does not intercept touches, and must never obscure labels or reduce their contrast. Do not add the outer presentation canvas to the application.

**MOB-005 D:** Screen content scrolls vertically under a stable safe-area-aware shell. Bottom navigation occupies its own area; final content remains reachable above it. Full-screen editors use an inset bottom action and scroll if needed. Avoid hardcoded heights sized to the tall references. Validate 320, 390, and 430 logical-unit widths and short-height devices; large grading tables may use their own labelled horizontal scroll region.

### 3.2 Typography and icons

**MOB-006 V:** Brand and major page/course headings use a high-contrast editorial serif with thick/thin strokes. Body copy, controls, timestamps, numbers, and metadata predominantly use a clean sans serif. Do not render the entire application in a single default system typeface.

**MOB-007 D:** Exact font families are unknown from these rasters. Choose and verify licensed serif/sans assets during implementation. Starting typography: page title 34–40/38–44 bold serif; Overview hero 40–44/42–46; card/course title 22–26/26–30 serif; brand 26–30 serif; section heading 21–24 serif; body/control 15–17/21–24 sans; helper/tab label 12–14/16–19 sans. Scale these to content and accessibility rather than raster pixel counts. GPA emphasis uses bold sans numerals. Some buttons/segmented labels appear serif in individual sheets; use a consistent sans control default unless a specific reference requires the serif treatment.

**MOB-008 V:** Use coherent navy outline icons: graduation cap, home, calendar, document/clipboard, people, ellipsis, bell, clock, pin, target, chart, gear, monitor, moon, sun, trash, paperclip, send, plus, arrows, and chevrons. Main tab icons are approximately 24 logical units; decorative/summary icons may be larger. Selected Overview uses a filled house. Icons never replace necessary text labels.

### 3.3 Reusable components

**MOB-009 V/D:** Specify reusable visual components with these variants:

| Component | Required appearance and states |
|---|---|
| Brand header | Rounded dark cap-logo tile at left, StudyPilot serif wordmark, mint circular initials at right; optional bell before avatar |
| Avatar | Circular mint/blue/peach/neutral fill, centered navy initials; no photo required; person name available accessibly |
| Primary button | Full-width dark teal, rounded, pale mint label; leading plus when shown; pressed, disabled, saving, failed states |
| Secondary action | Mint fill or outlined surface; text plus icon where shown; use consistent treatment within a screen |
| Segmented control | Thin bordered rounded container, equal-width options, inset mint selected segment, dark labels |
| Filter chip | Bordered pill/rounded chip; mint fill for selected; maintain meaningful selected state |
| List card | Outline, internal padding, optional left stripe, metadata, right chevron; completion control separate from row navigation |
| Status strip | Pale success/warning/danger background, icon and descriptive text; reflow longer advice |
| Field | Persistent label above; outlined rounded input; selected value and trailing affordance; errors adjacent |
| Bottom tabs | Five equal destinations, outline icons above labels, mint rounded active background; safe-area inset |

**MOB-010 B:** Every essential touch target is at least 44×44 logical units, including small visible ellipses, back arrows, toggles, and completion circles. Supply screen-reader labels, selected/checked/disabled state, logical reading order, focus visibility, and accessible exact dates. Text contrast target is 4.5:1 for normal text, 3:1 for large text and meaningful graphical controls; verify actual colors. Support enlarged text, reduced motion, and light/dark/system themes. Dark-mode colors require a separate approved mapping; they are not shown in these images.

## Functional requirements

- **MP01-FR-001:** Match the shared warm ivory/navy/mint design, serif heading and sans body hierarchy, thin outlines, orbital decoration, avatars, and component variants in the visual contract. Estimated tokens require calibration; they are not measured source values.
- **MP01-FR-002:** Respect native status/home areas and safe-area insets. Root screens scroll above bottom navigation; editors hide tabs and retain reachable actions with the keyboard open.
- **MP01-FR-003:** Define the five destination identities Overview, Timetable, Deadlines, Rooms, More in that order. During staged delivery, expose only released destinations; development-only reference previews must be explicitly labelled and cannot masquerade as working account screens.
- **MP01-FR-004:** Implement M02's seven destination definitions and footer identity. Enable a row only with its actual released destination; use the last workspace destination for the selected row/dot. More remains the active tab while the menu is open.
- **MP01-FR-005:** Provide equal released permissions to guest and Google identities; persist stable ownership across supported restarts and disclose actual guest recovery limits without a false cross-device promise.
- **MP01-FR-006:** Keep profile name, optional university, study timezone, and Light/Dark/System preference account-scoped. University is descriptive text and never selects authoritative grade bands.
- **MP01-FR-007:** Require a trimmed nonempty display name before shared participation. Duplicate display names are allowed; names and initials are never identity keys.
- **MP01-FR-008:** Persist appearance and respond to OS changes in System mode. Supply verified dark-mode tokens before shipping the visible Dark/System choices; preserve contrast and non-color status cues.
- **MP01-FR-009:** Google linking must preserve the existing guest's owned work and memberships. Cancel/failure leaves guest access intact; an existing-account conflict must not merge, overwrite, or erase either identity.
- **MP01-FR-010:** Sign-out, session expiry, switching accounts, and confirmed deletion must clear protected visible content, subscriptions, and identity-bound drafts/caches; late responses cannot restore old account content.
- **MP01-FR-011:** Account deletion must explain real personal/shared-data effects and show pending, failed, and completed states accurately. The final destructive control remains gated by a defined deletion/retention policy.
- **MP01-FR-012:** Settings owns the common section layout now; default attendance, GPA target/grading, reminders/timing, and device delivery become functional in Phases 4, 5, and 8. Do not populate unavailable rows with invented values.

## Supporting surfaces and validation

Unpictured entry/profile/link-conflict/deletion surfaces must reuse labelled fields and the shared form treatment. Entry preserves a pending invite destination but does not auto-join. Profile exposes name, optional university, and study timezone. Delete confirmation describes actual consequences and offers explicit Cancel.

All editors distinguish pristine, dirty, saving, saved, failed, and conflicting state. Keep permanent labels and show actionable inline errors; focus/scroll the first invalid field. On recoverable failure retain the draft and last canonical values. Retry repeats one logical operation. Never navigate away with a false Saved indication or silently discard a dirty draft.

## Data and consistency contract

Identity, profile, preferences, account-link operation, deletion request, navigation destination, per-account draft context.

These are business concepts, not database/API choices. Use stable IDs and authorized canonical data; sample titles never identify ownership. A saved mutation updates all already-released dependent views, while later integrations remain explicitly staged. Draft values never overwrite valid summaries before acceptance. Late responses after deletion/account switch/access loss cannot restore obsolete protected data.

## Acceptance scenarios

| ID | Given | When | Then |
|---|---|---|---|
| MP01-AC-001 | No saved account data | Guest entry succeeds | An empty personal workspace appears; Sara and the sample courses/room do not become records. |
| MP01-AC-002 | Guest has saved records | Google linking fails or is cancelled | Original identity, drafts, and records remain accessible. |
| MP01-AC-003 | Google identity already owns another account | Link is attempted | Both identities are preserved and the conflict is explained without automatic merge. |
| MP01-AC-004 | Dark/System selected | App restarts or OS theme changes | Saved choice persists and all released surfaces remain legible. |
| MP01-AC-005 | Dirty form is open | Back, Cancel, or Android hardware Back is used | Keep editing/discard choice appears; pristine form exits directly. |
| MP01-AC-006 | Account A request is still pending | Switch to account B | No account A content flashes or returns from a late response. |

## Edge cases and shared states

Blocked identity storage; expired session; long/non-Latin names; missing university; invalid timezone; cancelled picker; system text enlargement; short screen; Google service unavailable; duplicate link retry; pending invite through authentication; deletion interruption.

Also exercise initial loading, truly empty, filtered empty, partial setup, recoverable failure, offline/stale, saving, conflicting edits, unavailable/deleted targets, session expiry, and denied access where applicable. A failed optional module must not blank working modules. Initial scope disables offline writes while retaining safe drafts; no silent offline mutation queue is introduced.

## Measurable success criteria

**MP01-SC-001:** Both identity types complete entry and preference journeys with identical released access. Every released shell works at 320/390/430 logical widths and 200% text without losing an essential action. All tested account-switch and link-conflict cases preserve ownership and prevent cross-account disclosure.

**MP01-SC-002:** Every phase acceptance scenario passes with retained evidence; visual review records reference filename/crop, device, logical viewport, OS, text scale, theme, clock/timezone, and fixture revision. No essential action is lost at 320 logical width or 200% text. All released controls have meaningful accessible names and minimum 44×44 targets.

**MP01-SC-003:** All saved-change, retry, protected-data, and return-navigation cases applicable to this phase remain correct after reopening. A screenshot-only result is not sufficient evidence of functional completion.

## Decisions and release gates

Approve licensed fonts and StudyPilot logo assets, dark palette, guest recovery behavior, existing-account conflict resolution, and actual deletion policy before the affected claims ship.

Unpictured layouts and explicit defaults can be reviewed during design/implementation preparation. Policy-dependent operations must remain gated until their real policy exists. This documentation request neither deploys the app nor selects a storage/authentication/notification provider.

## Exclusions

No compulsory full-semester onboarding, institutional roles, premium permissions, notification delivery implementation, automatic Google merge, or new backend/provider selection.

## Traceability and exit evidence

MOB-001–013, MOB-019–022; MOB-AC-02/14/15/16/17/18; product Phase 1.

Review [phase checklist](checklists/requirements.md). Exit requires the complete visual slice and supporting flows for the released scope, passing acceptance evidence, meaningful persistence/retry/accessibility checks, and no unresolved correctness/privacy/data-loss defect. A later integration phase does not postpone this phase's quality requirements.
