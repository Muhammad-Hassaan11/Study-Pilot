# StudyPilot — CV Templates Specification

**Created:** 2026-11-08
**Status:** Specified; not implemented
**Builds on:** [014 CV Maker](../014-cv-maker/spec.md). Everything there still applies unless this document changes it: private on-device storage, several CVs per student, AI rewrite review, and attaching a snapshot to an application.
**Approved mockup:** [images/01-look-details-ready.png](images/01-look-details-ready.png), approved on 2026-11-08. See [images/README.md](images/README.md).

## 1. Purpose

Today the CV Maker produces a plain, text-only PDF in one of three near-identical styles. It has no photo, no colour and no columns, and it fails on names like "Fernández".

This feature lets a student:
1. say whether they are making a **Resume** or a **CV**,
2. turn a **photo** on or off,
3. pick one of several **designed templates** and an accent colour,
4. fill in their details while watching the document update,
5. download or share a **PDF that looks exactly like the preview**.

## 2. Goals

- A finished, good-looking PDF in under 10 minutes for a student who has their details ready.
- What the student sees in the preview is what the PDF contains: same layout, same page breaks.
- Any name or text the student types appears correctly in the PDF, including accented Latin letters and Urdu.
- The photo never leaves the phone unless the student shares the PDF.

## 3. Non-goals (v1)

- Letter paper size. Every document is A4.
- Custom fonts the student uploads, or a free-form drag-and-drop editor.
- Cover letters.
- Importing a CV from LinkedIn or from an existing PDF.
- Any server work. No Supabase tables, RPCs, migrations or Edge Functions.
- Copying the third-party sample templates the user collected (see §6.4). Templates are StudyPilot's own designs that borrow layout ideas only.

## 4. Terms

| Term | Meaning |
|---|---|
| **Kind** | `resume` or `cv`. A resume is short (1–2 pages) and aimed at a job. A CV is the full academic and professional record. The kind changes the suggested sections and the page-length hint. It never deletes data. |
| **Template** | A named layout, for example Header Band. Every template supports photo on and photo off. |
| **Accent** | One of 5 colours that a template uses for its band, sidebar or headings. |
| **Photo slot** | The place a template draws the photo. When the photo is off, the slot collapses and the layout closes the gap. |
| **ATS-friendly** | A single-column template whose reading order is top to bottom, so job application systems read it correctly. |
| **Ready** | Name, email and at least one education entry are filled in (same rule as 014). |

## 5. User journeys

1. **New resume.** CV Maker → **New** → Choose your look (Resume, photo off, Classic) → **Use this template** → Your details, tab by tab → **Next** on the last tab → Ready to download → **Download PDF** → the share sheet opens with the PDF.
2. **With a photo.** On Choose your look the student turns **Photo** on. A sheet offers Choose from gallery, Take photo and Use my profile photo. After picking, every template preview shows the photo.
3. **Change the look later.** From Ready to download → ⋮ → **Change look**, or from the CV list → ⋮ → **Change look**. The student's details stay; only the design changes.
4. **Switch kind.** A resume switched to CV shows the extra sections (Certificates, Awards, References) in the More tab. Switching back hides them from the document but keeps what was typed.
5. **Missing information.** Ready to download shows an amber badge "Add your email and education to download". Tapping it opens Your details on the right tab.

## 6. Screens

The approved mockup shows the three screens below. Layout, order, copy and colour follow it, apart from the deviations in [images/README.md](images/README.md).

### 6.1 Choose your look — `/cv-style?id=…`

Top to bottom:
1. Title **Choose your look**, with a back arrow.
2. A row with the segmented control **Resume | CV** on the left and **Photo** with a switch on the right.
3. A **carousel** of full A4 previews, one template at a time, rendered with the student's own data. If a field is empty, it uses placeholder text in grey, for example "Your name".
   - The previous and next templates peek in from the sides.
   - Round **‹ ›** buttons sit on both sides, and page dots sit below.
   - The template name is shown under the preview, for example "Header Band".
   - Swiping and the arrow buttons both move between templates.
4. **Filter chips:** **All**, **With photo** (templates designed around a photo) and **ATS-friendly**.
5. **Accent colour dots** (5). The selected dot has a ring around it.
6. Primary button **Use this template**. It saves kind, photo, template and accent, then opens Your details. When this screen is opened from Change look, it returns to the screen it came from.

Turning **Photo** on when there is no photo yet opens the photo sheet (§6.5). Cancelling it leaves the switch off.

### 6.2 Your details — `/cv-builder?id=…`

1. Title **Your details**. Behind it is the live document preview, dimmed.
2. A **bottom sheet** over the preview with a drag handle. Tapping the handle switches the sheet between half height and full height.
3. **Tabs:** **Personal · Education · Experience · Skills · More**.
   - **Personal:** Photo (shown only when the photo is on: thumbnail, Change, Remove), Full name, Headline, Email, Phone, Location, LinkedIn or website, Summary. The Summary field has an **Improve with AI** link to the existing review screen.
   - **Education** and **Experience:** the existing entry cards (title, organisation, dates, location, bullets). Each card can be added, reordered or removed, and each bullet has **Improve with AI**.
   - **Skills:** skills as chips with an add field, and Languages with a level (Native, Fluent, Good, Basic).
   - **More:** Projects, Certificates, Awards, Interests, References ("Available on request" switch, or entries), and the existing custom sections. CV kind shows all of them. Resume kind shows Projects, Certificates and Interests, with a link "Show more sections".
4. **Back** and **Next** buttons. Next on the last tab opens Ready to download. Back on the first tab returns to Choose your look.

Saving: changes are saved automatically about 1 second after typing stops, and on every Back, Next or tab change. A small status line shows "Saved" or the error. The existing "Save before leaving" dialog stays, but it only appears when a save is still pending or failed.

### 6.3 Ready to download — `/cv-preview?id=…`

1. Title **Ready to download**. A ⋮ menu has **Change look**, **Duplicate**, **Attach to an application** (the existing flow) and **Delete**.
2. The full document preview. The student can swipe or scroll between pages and pinch or double-tap to zoom.
3. **Status badge:**
   - Ready: mint with a check, "Ready — all sections complete".
   - Ready but sections are empty: "Ready — add a summary to make it stronger".
   - Not ready: amber, "Add your email and education to download". Tapping it opens the right tab.
4. **Page hint (resume only, more than 2 pages):** "Resumes are usually 1–2 pages. You have 3." This is a hint, not a block.
5. **Buttons:** **Download PDF** (filled), **Share** and **Edit** (outlined).
   - Download PDF and Share are disabled until the document is ready.
   - Edit opens Your details.

### 6.4 Template catalogue

Eight templates. The names below are the user-facing names chosen on 2026-11-09 (Scholar, Banner, Midnight, Meadow, Pathway, Spotlight, Compass, Gallery); ids stay as listed. Each one is described by its layout idea. The sample images the user collected are third-party designs, used only as layout references and never copied (see §11).

| ID | Name | Layout | Photo | ATS-friendly | Reference idea |
|---|---|---|---|---|---|
| `classic` | Classic | One column, serif name, section titles with thin full-width rules, dates right-aligned | Optional, small, top right | ✓ | Lena Hoffmann, Emily Carter |
| `header-band` | Header Band | Accent band at the top with name, headline and contacts; round photo on the right; tinted left column (contact, skills, languages); white main column | Designed for it | — | Alejandro Herrera, approved mockup |
| `dark-sidebar` | Dark Sidebar | Full-height dark accent sidebar on the left with photo, contact, skills and languages; white main column | Designed for it | — | Brian T. Wayne, Saritha |
| `soft-sidebar` | Soft Sidebar | Light tinted left sidebar, round photo on top, section titles on soft bars | Designed for it | — | Lucía Fernández, Debra Jenkins |
| `timeline` | Timeline | Centred name and contacts, photo above the name, details column on the left, entries joined by a vertical timeline line | Designed for it | — | Cynthia Crespo |
| `accent-minimal` | Accent Minimal | One column, centred name in the accent colour, accent section titles | Optional, small, centred above the name | ✓ | Elena Navarro |
| `section-bars` (Phase 5) | Section Bars | One column, section titles on full-width grey bars with icons | Optional, square, top left | ✓ | Matteo Rinaldi, Rohan Patel |
| `framed` (Phase 5) | Framed | Coloured frame around a white page, icons beside section titles | Optional, square, top right | — | Sarah Watson, Camille Laurent |

**With photo** shows `header-band`, `dark-sidebar`, `soft-sidebar` and `timeline`. **ATS-friendly** shows `classic`, `accent-minimal` and `section-bars`.

**Accent colours (5):** Forest, Mint, Gold, Rust, Navy, matching the mockup's dots. Each accent defines a fill colour, the text colour used on that fill, and a heading colour. Every pairing must have at least 4.5:1 contrast. Light accents (Mint, Gold) use dark text on the fill and a darker shade for headings.

### 6.5 Photo sheet

The sheet is titled **Add a photo** and has these actions:
- **Choose from gallery**
- **Take photo**
- **Use my profile photo**, shown only if the student has one
- **Remove photo**, shown only if there is one

The picked image is cropped square, resized to 480 × 480 and saved as JPEG (about 60 KB or less).

Hint text: "Pakistan and the Gulf often expect a photo. Many international employers prefer none."

## 7. Functional requirements

### Kind and sections
- **FR-001** A new document starts as Resume with the photo off and the Classic template in Forest. The student may change all of these before entering details.
- **FR-002** Resume kind: suggested order Personal, Summary, Experience, Projects, Education, Skills, Languages. CV kind: Personal, Summary, Education, Experience, Projects, Certificates, Awards, Skills, Languages, Interests, References.
- **FR-003** Switching kind never deletes data. Sections the kind hides are kept and come back when the kind changes again. A hidden section that has content shows a note in the More tab: "Hidden in Resume. Show it anyway?"
- **FR-004** The resume page hint (§6.3) uses the page count from the final layout, not an estimate.

### Templates and preview
- **FR-010** A template is a pure function `(cv, options) → HTML string` for an A4 page flow. The same HTML drives the preview, the carousel thumbnails and the PDF.
- **FR-011** All text the student enters is HTML-escaped. Links are written only for email (`mailto:`), phone (`tel:`) and `https:` website values.
- **FR-012** When the photo is off, or on but missing, the template removes the slot entirely. No empty circle and no broken image.
- **FR-013** Empty sections are left out of the document. Empty fields in an entry leave no stray separators ("·", "|", "–").
- **FR-014** Page breaks never split an entry title from its first line. A section title never ends a page alone.
- **FR-015** Text direction follows the content. A right-to-left paragraph (Urdu) is set `dir="auto"`.
- **FR-016** One font family per document, with bold for emphasis: Calibri, then Carlito, Segoe UI, Roboto, Arial. These are installed fonts, so the PDF builds offline. No serif, script or novelty fonts, and no Times New Roman. Sizes: body 10.5 pt, entry titles 11 pt, section headings 13 pt bold, name 21–27 pt. *(Changed 2026-11-09 at the user's request.)*

### Photo
- **FR-020** The photo is stored only on the device, encrypted with the existing private storage, under a separate key per CV (plan §3). It is never uploaded.
- **FR-021** "Use my profile photo" downloads the student's own profile photo once through the existing signed URL and copies it into the CV. Later profile changes do not change the CV.
- **FR-022** Duplicating a CV copies its photo. Deleting a CV deletes its photo.

### PDF
- **FR-030** **Download PDF** on a phone builds the PDF from the HTML with `expo-print`, then opens the share sheet titled "Share your resume" or "Share your CV".
- **FR-031** On the web, Download PDF opens the browser's print dialog for the same HTML, with A4 size, so the student can choose "Save as PDF". The screen says so before opening it.
- **FR-032** The file name is `{Full name} {Resume|CV}.pdf`, falling back to the document title, with unsafe characters replaced.
- **FR-033** Attaching to an application (014) on a phone stores the bytes of the designed PDF. On the web it keeps using the existing plain PDF writer and says "The attached copy uses a simple layout on the web."
- **FR-034** A failed export shows the reason and never claims success.

### Entry details (added 2026-11-09 at the user's request)
- **FR-050** Personal details: an optional **GitHub profile**. The website becomes **Portfolio website** with an on/off switch; when off it is not printed.
- **FR-051** Education and Experience dates are **month + year** chosen from two dropdowns (years: 40 back to 6 ahead). Days are not asked for, because CVs show month and year. A **Still studying** / **I work here now** switch hides the end date and prints "Present". Education can add an optional **Expected graduation**, printed as "Sep 2022 – Expected Jun 2026". An end date before the start date shows an error.
- **FR-052** Education has no location; it has an optional **CGPA / Grade** field. Experience keeps its location.
- **FR-053** Projects have a title, a **Project is live** switch with a link, a **Code on GitHub** switch with a link, a **Show the skills used** switch with skill chips (printed as "Tech: …"), and points.
- **FR-054** Certificates have a title, an issuer, a month/year date and a **Certificate link** switch.
- **FR-055** **References are off by default** and are not printed until the student turns them on. When on, they print either "Available on request" or the entries.
- **FR-056** Older free-text dates such as "Jun 2025 – Aug 2025" or "2022 - Present" are converted to month/year. Text that cannot be read is kept as it was and shown with a prompt to pick the dates again.

### Saving and migration
- **FR-040** Existing CVs open unchanged in content. `template` Classic, Compact and Modern map to `classic`, `classic` and `accent-minimal`. Kind becomes `cv`, since that is what the feature was called, and the photo is off.
- **FR-041** Autosave as described in §6.2. A failed save keeps the edits on screen and shows "Couldn't save. Your changes are still here." with **Try again**.

## 8. Data

Additions to `Cv` in `features/cv/model.ts`:

| Field | Type | Default |
|---|---|---|
| `kind` | `'resume' \| 'cv'` | `'resume'` (new), `'cv'` (migrated) |
| `design` | `{ template: TemplateId; accent: AccentId }` | `{ template: 'classic', accent: 'forest' }` |
| `photo` | `{ on: boolean; updatedAt: number \| null }` | `{ on: false, updatedAt: null }` |
| `linkedin` | `string` | `''` (the existing `website` stays) |
| `languages` | `{ id; name; level: 'native' \| 'fluent' \| 'good' \| 'basic' }[]` | `[]` |
| `certificates`, `awards` | `CvEntry[]` | `[]` |
| `interests` | `string[]` | `[]` |
| `references` | `{ onRequest: boolean; entries: CvEntry[] }` | `{ onRequest: true, entries: [] }` |

The old `template` field is read during migration and then dropped. `CvSection` gains `languages`, `certificates`, `awards`, `interests` and `references`. The photo's JPEG bytes are not stored in `Cv` (see plan §3).

## 9. Edge cases

- Very long name or headline: it wraps inside the band or sidebar, and the font shrinks one step for names over 28 characters.
- 30 or more bullets: the document flows onto several pages, the sidebar background continues on every page, and the header band is drawn on page 1 only.
- Photo on with a "no photo" template filter selected: the carousel still shows the photo in each template's optional slot.
- Light accent (Mint, Gold) on a dark-sidebar template: the sidebar uses the accent's dark shade so text keeps 4.5:1 contrast.
- Offline: everything works except "Use my profile photo", which says "Connect to the internet to copy your profile photo."
- A different account signs in: CVs and photos belong to that account only, and none of the previous account's data is shown, even for one frame (same as 014).
- `expo-print` is not available, for example an old installed APK: Download shows "Update the app to download designed PDFs" and offers the simple PDF.

## 10. Accessibility

- Every control has a label. The carousel announces "Header Band, template 2 of 6, selected".
- The preview is a picture to screen readers ("Preview of your resume, Header Band, 2 pages"). The PDF itself has real, selectable text in reading order.
- Colour is never the only signal. The selected template and accent show a check or a ring, and the status badge has words.
- Touch targets are 44 pt or more. All app screens work in dark mode, while the document itself always stays white paper.

## 11. Decisions

| # | Decision | Status |
|---|---|---|
| D1 | The approved flow is the three screens in the mockup. Kind and photo live on Choose your look, not on separate steps. | Approved 2026-11-08 |
| D2 | HTML templates rendered with `expo-print`, rather than extending the pure PDF writer. Reasons: preview and PDF are identical, any Unicode text works, and rich layouts are practical. Cost: a new native module, so a new APK. | Confirmed by the user 2026-11-08 |
| D3 | The photo is off by default, with the hint in §6.5. | Confirmed by the user 2026-11-08 |
| D4 | The third-party sample images are layout references only. StudyPilot templates are original designs. No sample names, photos or text are reused, and the images are not stored in the repository. | Required |
| D5 | Six templates in v1; Section Bars and Framed follow in Phase 5. Skill bars, rating dots and "78%" levels are not offered, because they carry no real information; languages use words. | Recommended |
| D6 | A4 only in v1. | Recommended |

## 12. Success criteria

- All 6 templates produce a PDF on Android that matches the preview page for page. Checked with a 1-page and a 3-page document.
- A name with "é" and an Urdu summary appear correctly in the PDF.
- Photo on and off both look intentional in every template.
- Existing CVs migrate with no content lost (tested).
- All gates pass: `npx tsc --noEmit`, `npx expo lint` (only the 2 known errors), `npm test`, and the browser flow.
