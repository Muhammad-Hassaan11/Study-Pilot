# Activities - Approved Product and Interaction Design

**Approved:** 2026-11-25, Asia/Karachi.  
**Status:** User-approved visual baseline for the implemented mobile feature.

## 1. Approved reference register

The user's latest approval selects the following panels. Other variants remain exploration only.
Screen IDs retain the original storyboard numbering.

| Screen | Approved reference | Scope |
| --- | --- | --- |
| 01 Home | [D/E/F board](previews/home-variants-d-f.png) | **E, centre phone only** |
| 02 Choose activity | [Original home board](previews/screens-01-home.png) | Centre phone only |
| 03 Pre-run | [Full map](previews/approved-pre-run.png) | Entire screen |
| 04 Recording, 05 Paused, 06 Finish | [Revised recording board](previews/approved-recording-paused-finish.png) | All three panels |
| 07 Result, 08 History, 09 Detail | [Review board](previews/screens-03-review.png) | All three panels |
| 10 Personal records, 11 Story editor, 12 Manual entry | [Tools board](previews/screens-04-tools.png) | All three panels |
| 13 Location access | [Recovery board](previews/screens-05-recovery.png) | Left panel only |
| 15 Recover draft | [Approved recovery](previews/approved-recovery.png) | Includes the subtitle in the approved attachment |

Screen 14 Weak GPS remains a required functional state, but its older standalone panel was
not included in this approval. Use the approved live screen's compact signal control for it.
The old Home, GPS-ready, recording layouts and the recovery version without subtitle are
superseded. H/K empty-state previews demonstrate behavior only; first-use styling follows E.

## 2. Visual language and layout

Use forest green, warm ivory, mint chart bars, pale sage status surfaces, restrained borders
and rounded controls. Home E has bold sans-serif type, a large slanted distance numeral,
diagonal green speed bands and an angled transition into the light chart area. Other approved
screens use serif feature headings with readable sans-serif labels and controls.

Treat images as layout references, not raster UI assets. Keep typography, safe areas and spacing
responsive. Use semantic color tokens; exact font and color tokens are implementation choices
to be matched against these references. Icon controls need accessible names and touch targets
of at least 44 by 44 logical pixels. Avoid horizontal page overflow at 320 logical pixels.

Header copy: Home and recovery use **Activities**. Pre-run uses **Type Run** with a dropdown.
Live/paused have the stats strip directly under the system safe area. The approved result,
history, detail, records, story, manual-entry and location-access references retain their
**StudyPilot Activities** app bar. Choose activity uses a back control and its screen heading.

## 3. Home E and first use

Order: dark green hero with Activities and location toggle; large current-week distance,
"km this week" and activity count; diagonal bands; mint seven-day bar chart; Start activity;
Recent activities, History and Personal records accordions.

- Only E is the selected Home direction. Do not introduce D/F/H/K artwork.
- Totals and chart use the same current-week interval and saved activities. Use Sunday through
  Saturday as in E; bucket each session by its start date in the user's local timezone.
- Drafts and in-progress recordings do not contribute to saved totals. Manual entries do.
- Initial empty account: 0.0 km, 0 activities, day labels and a baseline without fabricated bars.
  Opening a section shows its empty message. Keep Start activity enabled.
- An empty current week does not erase older history or personal records.
- While loading, show placeholders; loading/failure must not masquerade as a true zero.
- A tap expands each accordion inline and moves following content down in the page scroll.
  Chevron direction and accessibility expanded state follow the panel. Recent lists newest
  sessions; History offers a preview plus View all history; Records offers a preview plus
  View all records. These links open the approved dedicated screens.
- Location toggle represents app location access/readiness, not control over the phone's
  system location switch. Enabling requests permission when necessary; denied system access
  offers settings. Turning it off during recording must explicitly pause recording first.
  Permission availability and live GPS fix quality are separate states.

### 3.1 Home E polish (2026-11-26)

The implementation was brought closer to panel E: angled hero edge with four green speed bands (#0F5C3A, #1F8A4C, #2FA45A, #43B86A) over forest green #063E2B; distance numeral 84 pt, weight 900, −6° skew; "km this week" 22 pt bold; activity count in pale mint; location pin + switch inside a white pill (track #3CC26B on); mint bars #6FDC8C with value labels; Start activity full-width; accordions as white cards (radius 16, border #D9E2DC, 52 pt rows, 17 pt bold green labels); a text link "Back to workspace" at the end.

### 3.2 Map tiles

Pre-run, result, detail, recovery and story maps use the shared tile source (`features/activities/tiles.ts`): CARTO Voyager raster at @2x by default, OSM data. The attribution text follows the provider and links to the OSM copyright page.

## 4. Choose activity, location access and pre-run

Choose activity: heading **Start activity**, helper "Choose the type of activity you want to do.",
four full-width radio cards Run / Walk / Cycle / Hike, icon and GPS description per card,
Run initially selected, and bottom **Continue**. Preserve selection when navigating back.

Continue opens pre-run when location access exists, otherwise the approved location explanation.
Location screen: folded-map/pin illustration, **Allow location**, explanation
"Use your location to record this run.", primary **Allow location**, secondary **Log manually**.
The primary action invokes the OS permission flow; denial retains a useful manual/settings path.

Pre-run fills the area between a compact Type selector bar and the bottom action with a map.
Back is top-left; Type Run and chevron are centred; satellite/signal indicator is map upper-left,
green for a reliable fix. Show actual current location with accuracy halo. Only **Start run**
is pinned at the bottom in the ready state. No large Ready to run heading or GPS-good text card.
Type dropdown can change Run/Walk/Cycle/Hike before recording; adapt Start label to the type.
A denied or unavailable location does not start a fake GPS session. While seeking a fix, expose
an accessible preparing/weak/unavailable status and a route to manual entry.

## 5. Recording, pause and finish

Top strip has exactly three columns: **Distance | Elapsed | Avg pace**.
For Cycle, the third column becomes **Avg speed**. The map fills the remaining central area.
Satellite/signal control sits at map upper-left; circular icon-only Pause sits upper-right.
Only outlined **Finish** sits at the bottom. No Outdoor run heading, GPS good pill, extra
heart-rate/step cards or bottom Pause button.

Paused retains the same stats strip and route, uses a muted map, and changes Pause to a play
icon with accessible name **Resume**. Distance, moving time and average pace freeze; Elapsed
continues to represent time since start including pauses. Example screenshot values are static
illustrations, not a requirement to freeze elapsed time. Resuming creates a new route segment
where needed so movement during the pause is not counted.

Finish opens the approved bottom sheet over a dimmed map: **Finish this run?**,
**Finish and save**, **Keep recording**. Always confirm, including when already paused.
Dismiss preserves the prior recording/paused state; Keep recording explicitly resumes recording.
Finish and save freezes the session, persists it once, then opens Result. Disable repeat
submission while saving; failure retains the draft and exposes retry.

GPS quality is available through the compact signal control and an accessible status label.
Weak/lost signal uses an amber or unavailable symbol as well as color. Preserve gaps; do not
snap the trace to roads, draw bridges across missing fixes, or count implausible jumps.
A network outage alone does not stop GPS recording; missing map tiles have a fallback surface.

## 6. Result, history and detail

Result: **Run saved**, success mark, large route map, distance/moving-time/average-pace summary,
primary **Share Story**, secondary **View details**. Adapt activity name and speed for other types.

History: **History** heading; All and activity-type chips; date-grouped newest-first entries
with map thumbnail, title, distance and moving time. Include Cycle/Hike filters when relevant;
the reference's All/Run/Walk row is illustrative. Tapping an item opens Detail.

Detail: title (example Evening run), Private badge, route map, compact metrics row, **Splits**
table, **Note** editor and **Share Story**. Overflow provides rename/delete. Full kilometre rows
show pace; final partial segment shows its actual distance and duration. Example 2.40 km in
15:00 gives 6:15/km; 6:10 + 6:20 + 2:30 partial duration sums to 15:00.
Unavailable metrics show an honest placeholder. No invented map for a manual activity.

## 7. Personal records

Heading **Personal records** with private-bests helper. Cards: Fastest kilometre (best full
1 km pace), Longest run, and 5 km record (best qualifying 5 km time). Show **No 5 km run yet**
until a qualifying run exists. Weekly distance chart sits below. Use the same week boundaries
as Home, even where sample day ordering or arithmetic in mockups differs.
Calculate run records from valid saved run data; a partial kilometre does not qualify for fastest
kilometre. Manual entries may contribute distance totals but cannot invent GPS splits or
segment-based records. Recalculate relevant summaries after edit/deletion.

## 8. Run Story filters

The approved Story editor has a large preview, four named thumbnail filters, a separate
Background selector and a bottom **Share** action.

| Filter | Treatment |
| --- | --- |
| Classic (default) | Clear summary metrics and orange route with readable contrast |
| Film Print | Cream paper frame, inset image, orange route and three-column caption |
| Field Notes | Warm/burgundy editorial styling and bottom metrics strip |
| Night Signal | Dark surface, bright lime route and prominent distance |

Each new story starts in Classic with **Map** selected when a trace exists. Background choices:
**Map**, **My photo**, **Route only**. Photo selection is explicit. Switching filters retains
the selected background and original route proportions, loops, gaps and metrics. Route only
fits the trace on a plain background; My photo overlays it on the selected photo.
Without a trace use a plain stats background and explain that a map/route is unavailable.
Share exports only the preview selected by the user via the platform share flow; cancellation
does not publish or alter the activity. Keep StudyPilot Activities branding inside the export.

## 9. Manual entry

**Log activity** with Activity dropdown, date picker, Distance (km), Moving time, optional
280-character note, and bottom **Save activity**. Use positive distance and duration, valid
date and type; show errors by the affected fields. Duration accepts minutes and seconds and
supports longer activities. Saving derives average pace/speed and records source=manual,
without fabricating GPS points, elevation or splits. Guard duplicate submissions.

## 10. Recover draft

Match the approved image including subtitle, in this exact order:

1. Activities top bar and back.
2. One row: distance (example **2.40 km**) and **15:00 Moving time**.
3. **Saved on this device** status strip.
4. Rounded route map retaining recorded segments and gaps.
5. **Recover your run**.
6. **Your run is ready to continue or save.**
7. Primary **Save draft**, secondary outlined **Discard draft**.

Save draft finalizes the recovered recorded portion into a saved activity, then opens Result;
the label is retained from the approved screen. Discard asks for confirmation and deletes only
this draft on confirmation. Back preserves it. The approved subtitle is retained, but this
screen defines only Save/Discard actions; it does not authorize an extra Resume control or
automatic recording restart. Do not count the interruption as moving time.

## 11. Additional states and accessibility

Define loading, empty, permission-denied, GPS-unavailable, offline-map, saving, retry and deleted
states in the same approved visual family. Clearly distinguish no data from failed loading.
Keep data readable outdoors, support larger text, expose labels for icon-only controls,
announce recording state changes without announcing each GPS update, and respect reduced motion.
With larger text, allow content to scroll while keeping essential controls reachable.
