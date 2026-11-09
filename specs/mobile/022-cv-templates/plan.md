# CV Templates — Implementation Plan

Read with [spec.md](spec.md). Paths are relative to `mobile/`.

## 1. Summary

The plan adds a template layer that turns a `Cv` into HTML. The same HTML is used three ways:
- shown in a WebView (an iframe on the web),
- printed to PDF with `expo-print`,
- shown in the template carousel.

Three screens are rebuilt to match the mockup: `cv-style` (new), `cv-builder` and `cv-preview`. The data model gains kind, design, photo flag and new sections, with a migration. All pure logic stays testable with `node --test`.

## 2. Architecture

```
features/cv/
  model.ts          + kind, design, photo flag, new sections, migrate(), sectionsFor(kind)   (pure)
  storage.ts        + photo read/write/delete per CV (encrypted)
  photo.ts          pick, crop square, resize 480, JPEG; copy profile photo                (Expo)
  templates/
    index.ts        TEMPLATES list (id, name, photoSlot, ats), ACCENTS, renderCv()          (pure)
    base.ts         escape(), shared CSS (A4 page, page-break rules, fonts), section helpers (pure)
    classic.ts  header-band.ts  dark-sidebar.ts  soft-sidebar.ts  timeline.ts  accent-minimal.ts   (pure)
  document.tsx      <CvDocument html scale onPages/> WebView, reports page count            (native)
  document.web.tsx  same API with an iframe srcDoc                                           (web)
  export.ts         html → PDF file → share sheet (expo-print + expo-sharing)               (native)
  export.web.ts     html → hidden iframe → print()                                           (web)
  pdf.ts            existing plain writer, kept for the web attach fallback
  components.tsx    + PhotoSheet, AccentDots, FilterChips, TemplateCarousel, StatusBadge
app/
  cv-style.tsx      Choose your look (new)
  cv-builder.tsx    Your details (rebuilt: bottom sheet + tabs + autosave)
  cv-preview.tsx    Ready to download (rebuilt)
  cv-list.tsx       New → cv-style; ⋮ Change look
  cv-attach.tsx     uses export bytes on native, plain pdf on web
```

## 3. Storage

- CVs stay in `studypilot.cv.v2.{owner}` (an encrypted JSON array). `parseCvs` runs `migrate()` on each row: it fills defaults, maps the old `template`, and drops unknown fields. There is no new key and no version bump; migration is idempotent.
- Photos are stored at `studypilot.cv.photo.v1.{owner}.{cvId}` as encrypted base64 JPEG, through `readPrivate` and `writePrivate`. They are kept separate because:
  - the web store saves encrypted bytes as a JSON number array, about 4× larger, and the localStorage budget is about 5 MB;
  - Android AsyncStorage rows should stay well under 2 MB;
  - the CV list loads quickly without photos.
- The photo cap is 480 × 480 px and ≤ 120 KB after JPEG compression. Larger input is compressed again, or rejected with "This photo is too large."
- Duplicating a CV copies its photo key, and deleting a CV removes it (FR-022). Writes go through the existing tail-promise pattern so two saves never race.

## 4. Templates (`templates/`)

- `renderCv(cv, { template, accent, photo?: string /* data URI */, placeholders: boolean }) → { html, title }`.
- `base.ts` provides:
  - `escape()` for every interpolated value (FR-011).
  - `@page { size: A4; margin: 0 }`, and a `.page` area of 210 × 297 mm with template padding.
  - `break-inside: avoid` on entry headers plus their first line, and `break-after: avoid` on section titles (FR-014).
  - System font stacks only (FR-016).
  - `dir="auto"` on text blocks (FR-015).
  - `section(title, body)` and `entry(e)` helpers that skip empty values with no stray separators (FR-013).
- **Sidebar templates:** a fixed-position background on each printed page, using `position: fixed` inside `@page` flow, keeps the sidebar colour on page 2 and later. Verify this in Chrome print and the Android WebView print in Phase 3. The fallback is a CSS grid with `box-decoration-break: clone`.
- **Accents:** a table of `{ fill, onFill, heading, soft }` per accent. A unit test checks the contrast ratio of every pairing (≥ 4.5:1).
- **Placeholders:** when `placeholders` is true (carousel only), empty name and headline show "Your name" and "Your headline" in grey. The PDF never contains placeholders.

## 5. Preview (`document.tsx` / `.web.tsx`)

- **Native:** `react-native-webview` with `originWhitelist={['about:blank']}` and JavaScript enabled only for a tiny script. That script measures the number of pages (`Math.ceil(scrollHeight / pageHeightPx)`) and posts it back. Navigation away from the document is blocked (`onShouldStartLoadWithRequest` returns false).
- **Web:** `<iframe srcDoc sandbox="allow-same-origin">` with the same page count logic. The iframe is read directly because it is same-origin.
- **Scale:** the A4 width (794 CSS px) is scaled to the container width with `transform: scale()`.
- **Carousel:** at most 3 documents are mounted (the current one and its neighbours), with `placeholders: true`. Each one is re-rendered only when the cv, kind, photo or accent changes, debounced by 300 ms.

## 6. Export

- **Native (`export.ts`):**
  1. `Print.printToFileAsync({ html, width: 595, height: 842 })`.
  2. Share with `Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle })`.
  3. Rename to the FR-032 name by copying the file to `Paths.cache` with `expo-file-system`.
  4. Delete the temporary file afterwards.
- **Bytes for attach:** `new File(uri).bytes()`.
- **Web (`export.web.ts`):** write the HTML into a hidden iframe, then call `iframe.contentWindow.print()` and remove the iframe afterwards. Attach on the web keeps using `pdf.ts` (FR-033).
- **Install:** `npx expo install expo-print`. Read the versioned docs at `https://docs.expo.dev/versions/v57.0.0/sdk/print/` before coding. Check the `printToFileAsync` options, and what the module does on the web, because `printAsync` on the web may print the whole page instead of the HTML. Record what you find in implementation.md.
- **Old APK without the module:** guard the call with `requireOptionalNativeModule` or a try/catch, and show the FR-034 / §9 message.

## 7. Screens

- **`cv-style.tsx`:**
  - The segmented control re-renders the carousel with the selected kind.
  - Turning the Photo switch on opens `PhotoSheet` if there is no photo yet.
  - The carousel is a horizontal `FlatList` with `pagingEnabled` and a snap interval, plus arrow buttons.
  - Filter chips filter `TEMPLATES`. If the selected template is filtered out, the first match is selected.
  - Use this template saves, then `router.push('/cv-builder')`, or `router.back()` when the screen has `?return=1`.
- **`cv-builder.tsx`:**
  - The `CvDocument` preview is dimmed behind a custom bottom sheet. The sheet is a View with two snap heights toggled by the handle; no new gesture library.
  - The tabs are `CvPill`s.
  - Section forms are reused from the current file and moved into `components.tsx`.
  - Autosave uses a debounced `save()` with a status line, and the leave dialog appears only when a save is pending or failed.
- **`cv-preview.tsx`:**
  - Shows `CvDocument` (zoom with `scale` state), the status badge from `cvCompletion` and the page hint.
  - Download, Share and Edit buttons sit at the bottom, and the ⋮ menu uses the existing `Dialog`.
- **`cv-list.tsx`:** **New** creates `emptyCv` with `kind: 'resume'` and opens `cv-style`. Each card gets a ⋮ menu with Change look.

## 8. Visual rules

- App screens use `useStudyTheme()` colours and `fonts`. There are no hex colours in screens; the template and accent colours live in `templates/index.ts`, since they describe paper, not the app.
- Paper is always white, with the document shadow from `cardStyle`.
- Match the mockup:
  - title size 28;
  - mint filter chips with a filled dark chip when selected;
  - accent dots of 22 px, with a 2 px ring when selected;
  - full-width primary button with radius 14.

## 9. Testing

- `tests/cv.test.ts` (extend):
  - migration of old templates;
  - kind switching keeps hidden data;
  - `sectionsFor(kind)`;
  - completion with the new fields.
- `tests/cv-templates.test.ts` (new), for each of the 6 templates:
  - the name appears and `<script>` is escaped;
  - photo off has no `<img>`;
  - empty sections are absent, with no " ·  ·" artefacts;
  - "Fernández" and an Urdu line survive;
  - accent contrast is ≥ 4.5:1;
  - placeholders appear only when asked.
- `tests/browser/cv.spec.cjs` (new): New → choose Header Band and Rust → fill details → Ready → the Download PDF button opens the print path, and the iframe gets the HTML. Screenshots at each screen in light and dark mode.
- On a device:
  - a PDF for every template with a 1-page and a 3-page document;
  - photo on and off;
  - compare against the preview and save screenshots to `evidence/`.

## 10. Phases

1. **Model and migration.** Pure code with tests, no UI change.
2. **Templates.** The 6 HTML templates with tests, and a dev-only route `cv-template-gallery` that renders all of them for visual checks. It is removed in Phase 5.
3. **Preview and export.** Install `expo-print` (confirm D2 first), add `CvDocument`, native and web export, and the attach path. Build an APK and check printing on a real Android phone before building screens.
4. **Screens.** Build `cv-style`, `cv-builder` and `cv-preview`, plus the photo sheet and the list changes. Confirm D3 first.
5. **Polish.** Add Section Bars and Framed, then do accessibility, dark mode, the browser test, device checks and the APK.

## 11. Risks

| Risk | Mitigation |
|---|---|
| Android WebView print breaks pages differently from the preview | The page count comes from the same WebView. Verify early in Phase 3 with a 3-page document before any screen work. |
| Sidebar colour missing on page 2 or later | Fixed background plus a print test (§4). The fallback is `box-decoration-break: clone`. |
| `expo-print` on the web does not print given HTML | Use the iframe `print()` path (§6). |
| Photo makes storage slow or too large | Separate key, 480 px, ≤ 120 KB (§3). |
| Templates look like the third-party samples | D4: original designs; review against the references for similarity before merging. |
| Students on an older APK | The §9 message and the plain-PDF fallback. |
