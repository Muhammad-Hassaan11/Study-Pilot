# Kaivo videos: how to customize

All videos are code (Remotion + React). You change a value, save, and Remotion Studio updates live.

## 1. Open the editor

```bash
cd video
npx remotion studio src/index.ts
```

Open http://localhost:3000. In the left panel:

| Folder | Composition | What it is | Length |
|---|---|---|---|
| Features | **Kaivo-FullVideo** | Everything joined: hook, reveal, AI Planner, 5 features, CTA | ~2:15 |
| Features | Kaivo-Hisaab, Kaivo-ProjectRooms, Kaivo-Clubs, Kaivo-Wellness, Kaivo-Activities | One feature each, with its own intro and outro | 24 s each |
| Launch | KaivoLaunch | Hook, reveal and AI Planner only | 29 s |

## 2. Render MP4 files

```bash
# full video
npx remotion render src/index.ts Kaivo-FullVideo out/kaivo-full.mp4
# one feature
npx remotion render src/index.ts Kaivo-Hisaab out/kaivo-hisaab.mp4
# higher quality (bigger file)
npx remotion render src/index.ts Kaivo-FullVideo out/kaivo-full-hq.mp4 --crf=16
# a still image (for a thumbnail) at frame 300
npx remotion still src/index.ts Kaivo-FullVideo out/thumb.png --frame=300
```

## 3. What to change, and where

| I want to change… | File | Look for |
|---|---|---|
| **Order of chapters, or remove one** | `src/launch/AllFeatures.tsx` | `CHAPTERS` list: delete or move a line |
| **Transition style** (fade / slide) | `src/launch/AllFeatures.tsx` | `presentation={…}` |
| **Brand colours** (video background, glow, mint accent) | `src/launch/theme.ts` | `color` |
| **App screen colours** (inside the phone) | `src/launch/app.tsx` | `app` (copied from `mobile/src/theme/tokens.ts`) |
| **Logo** | `src/launch/app.tsx` | `KaivoMark` |
| **Headline / feature title** | `src/launch/features.tsx` | each `…Film` line: `headline="…"`, `intro="…"`, `outro="…"` |
| **Which word is mint in a headline** | same line | `accent={n}`: word number, counting from 0. `-1` = none |
| **Step captions** ("1 · Tap Add spending") | same file | `steps={[{ at: …, text: '…' }]}` |
| **Dummy data** (names, amounts, tasks, clubs) | `src/launch/features.tsx` | inside each `…Screen` (e.g. `HisaabScreen`, `TASKS`, `ClubRow`) |
| **Typed text** (e.g. "lunch 450, rickshaw 120") | same file | `LINE`, or `<Typed text="…">` |
| **Timing of a click / step** | same file | the timing object at the top of each feature: `H`, `R`, `CL`, `W`, `AC`. Values are in beats: `beat(4)` = 2 s |
| **Cursor speed / pause before click** | `src/launch/components.tsx` | `travel = 32` (frames to move), `CLICK_PAUSE = 15` (0.5 s) |
| **Zoom amount** | `src/launch/features.tsx` | `ZOOM(...)`: `scale: 1.3` |
| **Text size** | `features.tsx` → `Demo` (`size={84}` headline); `scenes-a.tsx` → `Steps` (`fontSize: 46`) |
| **Hook / reveal / AI Planner** | `src/launch/scenes-a.tsx` | `Hook`, `Reveal`, `AiPlanner` |
| **Scene lengths of the launch part** | `src/launch/timeline.ts` | `SCENES` |
| **Speed of typing** | `features.tsx` → `Typed` | `cps={18}` (characters per second) |

## 4. Timing rules (keep the video on the beat)

- The video runs at 30 fps and the music grid is **120 BPM**. One beat = 15 frames = 0.5 s.
- Always write times as `beat(n)`, never raw frames, so every cut and click lands on the beat.
- A feature chapter is `INTRO` (2 s) + `DEMO` (19 s) + `OUTRO` (3 s), set at the top of `features.tsx`.
- If you make a step later, also move the cursor point with the same name (e.g. `H.save`) — the cursor reads the same values, so it stays in sync automatically.

## 5. Music and sound

Put a royalty-free 120 BPM track at `public/launch/music.mp3`, then ask Claude to wire it in with
`<Audio>` (plus click and whoosh effects). Until then the videos are silent.

## 6. Other formats

The videos are 1920 × 1080 (16:9, website / YouTube). Vertical 9:16 (Reels / Shorts) and square 1:1
(LinkedIn / X) need their own layouts because the phone and text are arranged side by side; ask for
them when the 16:9 version is final.

## 7. Rules for content

- Dummy data only: initials avatars, no real names, photos or personal data.
- Money amounts shown are demo values, not real figures.
