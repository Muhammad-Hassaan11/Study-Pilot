# AGENTS.md — Wardrobe

Read this file first, then:
- [spec.md](spec.md) (the product and its decisions);
- [requirements.md](requirements.md) (v2, 3D) and [srs.md](srs.md) (v1);
- [design.md](design.md) and [background.md](background.md);
- [plan.md](plan.md), [tasks.md](tasks.md) and [implementation.md](implementation.md).

## Mission
A private digital wardrobe inside StudyPilot:
- Students photograph their clothes; the background is removed on the phone; AI suggests the tags.
- Outfits appear on a mannequin wearing **the real designs** of their clothes. Only the texture changes; nothing is dressed by AI.
- The student gets outfit ideas from clothes they own, and tracks what they wear and what they saved.

## Hard constraints
- **Expo SDK 57.** Read the versioned docs before touching Expo APIs. Install packages with `npx expo install` only. The only native code is the local module `modules/cutout`; never edit `android/` by hand.
- **3D is pre-rendered (W13).** Photoreal models are rendered in Blender Cycles with beauty, uv and shade passes; the phone applies the design per pixel in a WebView shader (bundled locally). Photos are passed as local data and never uploaded.
- **Texture only (W9).** Never generate images of people or "try on" clothes with AI. Groq is used only for tags and the stylist.
- **Modesty (W11).** The mannequin base layer is always on, and no asset may show private parts from any angle.
- **Licences (W10).** Do not copy code or models from the repositories in spec.md §4. Make assets in Blender, or use CC0 assets only, and record them in `assets/3d/CREDITS.md`.
- **Honest numbers.** Scores come from `colors.ts` and `scoring.ts`. Money saved comes only from "Didn't buy" entries; cost per wear only from prices that were entered.
- **Fallback.** If 3D cannot run, show the 2D model; Wardrobe must never be blocked.
- **Backend:** the owner deploys `mobile-ai-planner`. Never deploy or set secrets.
- **Pure logic first:** garment config, UV maths, money saved, model, colours, scoring and insights have no React or Expo imports and are tested with `node --test`.
- **Gates:** tsc, lint (the 2 known errors only), `npm test`, and the backend tests. 3D also needs device screenshots in `evidence/`.
- **Device:** ask the owner before tapping or typing on their phone through adb.

## Do not
- Commit, push or deploy unless asked. Commit trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Send photos to any background-removal or try-on service.
- Show weather, an AI try-on, or a money figure the student did not enter.
