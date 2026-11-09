# AGENTS.md — CV Templates

Instructions for any agent building CV Templates. Read this file before touching code. Then read:
- [spec.md](spec.md) — what to build and why;
- [plan.md](plan.md) — how;
- [tasks.md](tasks.md) — the task list;
- [implementation.md](implementation.md) — the checklist;
- [images/README.md](images/README.md) — the approved mockup.

Also read the original [014 CV Maker spec](../014-cv-maker/spec.md). Its rules still apply.

## Mission

Upgrade the CV Maker so a student can:
- choose **Resume or CV**;
- turn a **photo** on or off;
- pick a **designed template** and an accent colour;
- fill in details over a live preview;
- download a **PDF that matches the preview**.

The three screens must look like the approved mockup.

## Hard constraints

- **Expo SDK 57 / React Native 0.86.** Read the versioned Expo docs before using any Expo API: `expo-print`, `expo-sharing`, `expo-file-system`, `expo-image-picker`, `expo-image-manipulator`. Do not rely on memory.
- **Install packages with `npx expo install`**, never with a bare `npm install`. The only new package is `expo-print`, and only after the user confirms decision D2. Reuse `react-native-webview`, `expo-image-picker` and `expo-image-manipulator`, which are already installed. Add no gesture, carousel or PDF library.
- **Local only.** No Supabase tables, RPCs, migrations or Edge Functions. CVs and photos go through `readPrivate` / `writePrivate` (encrypted). The photo is never uploaded.
- **Pure logic first.** `model.ts` and everything in `templates/` must not import React, React Native or Expo. Templates are functions that turn a `Cv` into an HTML string.
- **One HTML, three uses.** The carousel, the preview and the PDF all come from `renderCv()`. Never build a second layout in React Native views.
- **Gates before "done":** from `mobile/`, run:
  - `npx tsc --noEmit`;
  - `npx expo lint` (only the 2 existing errors are allowed, in offline-status.tsx and workout-detail.tsx);
  - `npm test`, where every `cv` test must pass.
- **Phase order:** follow plan.md §10. Phase 3 needs the user's confirmation of D2, and Phase 4 needs D3. Ask; do not assume.

## Product guardrails (do not break these)

1. **Escape everything.** All student text goes through `escape()`. The preview WebView must not navigate anywhere.
2. **No data loss.** Migration and switching between Resume and CV never delete content. Existing CVs open unchanged.
3. **Preview equals PDF.** If they differ, it is a bug and must be fixed, not documented away.
4. **Honest states.** Show loading, saving, saved and error states clearly. Never claim a download succeeded when it failed. Never show the PDF actions as available when the document is not ready.
5. **Original designs only.** The user's 19 sample images are third-party templates. Borrow layout ideas (band, sidebar, timeline). Do not copy their exact styling, names, photos or text, and do not add those images to the repository.
6. **No fake precision.** No skill bars, rating dots or percentages. Languages use words (Native, Fluent, Good, Basic).
7. **Colour is never the only signal.** Selected states and the status badge always carry a check, a ring or words. Every accent pairing has a contrast of 4.5:1 or more.
8. **Privacy:** CVs and photos are per account and encrypted. Another account's data never appears, even for one frame. Logs never include CV content.
9. **Match the mockup.** Layout, order, copy and colour follow the image, apart from the approved deviations in images/README.md. If the mockup conflicts with the spec, the spec wins; record the conflict in implementation.md.

## Code conventions

- Follow the surrounding code. The CV files use the compact one-line style; match it in `features/cv/` and `app/cv-*`. New files may use normal formatting, as the Hisaab files do.
- Use colours from `useStudyTheme()` and `fonts` from tokens, and the shared `Txt`, `Touch`, `Button`, `Screen`, `Notice`, `Dialog`, `Card`, plus `CvHeader` and `CvPill`. App screens have no hex colours. Paper and accent colours live only in `templates/index.ts`.
- Use `features/rooms/file-device.ts` (`openDownloaded`) for bytes, and the platform split (`.web.ts`) for anything browser-specific.
- Photo processing reuses `compress` from `features/clubs/media.ts`.
- Tests go in `mobile/tests/cv*.test.ts` and run with `node --experimental-strip-types --test`.
- Touch targets are 44 pt or more, and every icon button has an `accessibilityLabel`.

## Workflow per task

1. Read the task in tasks.md and its spec sections.
2. Read the files you will change.
3. For logic, write or extend the test first, then the code.
4. Make the smallest change that meets the task's **Accept** check in implementation.md.
5. Run the gates.
6. Tick the box in implementation.md and add a one-line evidence note.
7. For UI tasks, compare a screenshot with the mockup in light and dark mode, and save it to `specs/mobile/022-cv-templates/evidence/`.

## Do not

- Do not commit, push or build a store release unless the user asks.
- Do not change shared components in a way that changes other screens without saying so.
- Do not remove the auto-generated `AGENTS.md` block at the repo root.
- Do not commit `backend/supabase/.temp/cli-latest` or any key file.
- When asked to commit, use this trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
