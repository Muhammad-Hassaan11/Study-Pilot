# CV Maker

> **2026-11-08:** Templates, Resume or CV, photo and the designed PDF are specified in [022 CV Templates](../022-cv-templates/spec.md). Where the two differ, 022 wins.

## Goal
Replace the single free text CV field with an offline usable, private CV workspace matching the supplied editor, preview, AI review, and attached CV reference screens. Sample names and jobs in the images are illustrative; the app uses the student's own data.

## Data and privacy
- A signed in student can create, rename, duplicate, edit, and delete multiple CVs. Drafts and settings survive restart and work offline in encrypted owner scoped device storage. Existing `studypilot.cv.v1` text is imported once into an editable draft without deleting the original.
- A CV has personal details, summary, ordered education, experience, skills, projects, and optional custom sections. Project and experience entries support ordered bullet points. Every edit updates a dirty state; Save changes persists it. Leaving an unsaved edit warns the student.
- Completion is computed from actual required fields, never a fabricated percentage. Review badges identify missing or weak sections.

## Editor
- Show title, Preview action, progress, Content/Design tabs, reorder controls, section summaries, expandable fields, Add section, Improve with AI, and Save changes. All controls are accessible and work at narrow mobile widths and in dark mode.
- Design tab selects Classic, Modern, or Compact. Selection persists with the CV.
- AI rewrite opens a separate review screen for a selected bullet or summary. Concise, Impact-focused, and Technical request distinct suggestions. The original remains unchanged until Use suggestion. If the output asserts a new measurable fact, ask the student to confirm or edit it before use. Keep original and Try another version both work. Offline AI shows a recoverable message and keeps edits.

## Preview and export
- Preview is rendered from the current CV and selected template. It supports zoom, return to edit, save draft, duplicate, and a ready/missing information state.
- Download PDF and Share create an actual PDF from the currently saved version, with page breaks and selectable text. Export errors are visible; no success is claimed for a failed file operation.

## Applications
- A student may attach the current saved CV as a generated PDF to a career application or upload an existing PDF. Attachment is a separate snapshot: later CV edits cannot silently change the application copy. The application detail offers View attached PDF, Replace CV, Application details, View application, and Back to your CVs. Attaching never submits an application.

## Verification
- Model tests cover completion, ordering, migration, and snapshot identity. UI tests cover editing, persistence, template selection, preview, export, AI accept/reject, and application attachment. Run Expo lint and TypeScript typecheck.
