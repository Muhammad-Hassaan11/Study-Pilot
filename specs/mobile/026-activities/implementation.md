# Activities - Implementation Status

**Updated:** 2026-11-26.  
**Status:** Mobile feature implemented. Native device acceptance is pending.

## Completed documentation

- [x] Seven existing specification files aligned with the user's approved screenshots.
- [x] Home selected as centre panel E in the D/E/F board.
- [x] Approved pre-run, recording/paused/finish and recovery assets preserved in previews.
- [x] Design register identifies approved panels and superseded explorations.
- [x] Empty states, accordions, route gaps, permissions, saving and export behaviors specified.

## Implementation checklist

- [x] Session math, GPS validation, splits and personal record rules.
- [x] Account-scoped local recording, pause checkpoints and interruption recovery.
- [ ] Verify repeated saves, deletion and account switching on device. V1 persists private activities locally under the signed-in account.
- [x] Home E and all approved screens 02-13 and 15.
- [x] Weak/unavailable GPS states in the compact signal control.
- [x] Four Story filters, background selection and explicit export.
- [x] Manual-entry validation and no-route states.
- [ ] Accessibility, responsive UI and device background-recording verification.
- [ ] Relevant typecheck, lint, unit/integration and device checks.

## Approval notes and interpretation

The user's approval is recorded in [design.md](design.md). Screen 15's newly approved attachment
contains "Your run is ready to continue or save."; that exact subtitle is retained. Its defined
actions are Save draft and Discard draft. No additional Resume action is specified.
Save draft finalizes the recovered recorded portion. The subtitle/action wording can be reviewed
during implementation without silently changing the approved layout.

Prior H/K first-use images establish empty-state behavior only; Home styling must remain E.
Some screenshots show example dates, metrics or day ordering that are not internally consistent;
runtime values come from validated data with one week-boundary rule.

The feature is accessible from Workspace and Customize Navigation. Phone GPS uses Expo Location and Task Manager, with foreground tracking when background permission is unavailable. The map uses OpenStreetMap data through CARTO Voyager tiles (see 2026-11-26 below) and keeps recorded segments visible offline. Story exports use a captured PNG. Watch imports and cloud sync are deferred.


## 2026-11-26 changes

- [x] **Map blocked fix (REQ-ACT-026).** Cause: tiles were fetched from `tile.openstreetmap.org` with a generic `User-Agent: StudyPilotMobile/1.0`. OSM's volunteer servers do not serve app traffic and return an "Access blocked (osm.wiki/Blocked)" tile. Fix: `features/activities/tiles.ts` with CARTO Voyager @2x as default and an environment override for a keyed provider; attribution follows the provider. Verified a CARTO tile returns HTTP 200 PNG.
- [x] **Home E polish (REQ-ACT-027)** in `features/activities/home.tsx` and the chart colour in `ui.tsx`.
- [x] CARTO turned out to need a key too (tiles say "API KEY REQUIRED" — my first check only looked at HTTP 200). Switched to the owner's MapTiler key in `.env.local`; verified a real tile renders. Owner advised to restrict the key in the MapTiler dashboard.
- Gates: tsc clean, lint clean for activities, mobile tests 263/263. Device check pending.
- [x] **Weekly Bloom home (REQ-ACT-028)**: `features/activities/bloom.ts` (pure geometry, badges, route squiggle) and `home.tsx`; bigger petals; "WEEKLY BLOOM" label removed; location toggle removed (REQ-ACT-017).
- [x] **Inside Wellness (REQ-ACT-029)**: `features/activities/wellness-card.tsx`; More → Wellness group row.
- [x] **Result and Share story (REQ-ACT-030/031)**: `features/activities/story-card.tsx` (four full-size layouts, CornerNav) and `review.tsx`.
- Gates 2026-11-26: tsc clean, lint clean, tests 263/263. Device check pending.
