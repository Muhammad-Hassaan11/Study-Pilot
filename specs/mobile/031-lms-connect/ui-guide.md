# 031 LMS: UI guide

Applies to every LMS screen (Tasks 2-7). Picture: [ui-v2.png](ui-v2.png), **approved by the owner on 2026-12-12**. Where this guide and the first previews (`lms-preview.png`, `teacher-preview.png`) differ, this guide wins.

The owner asked for: professional, minimal, clean, friendly and very easy for real students and teachers.

> **Owner change, 2026-12-12:** the green "Demo data" bar at the top of the pictures is removed from every student and teacher screen. Content starts at the normal top of the screen. See "Honesty" in [tasks.md](tasks.md).

## Rules

1. **One question per screen.** Each screen answers one thing: what is due, what is in this week, what is this task, what is my answer.
2. **One main button.** It is full width, at the bottom, within thumb reach, and 54 pt high. Other actions are plain text or outline.
3. **Say the next step first.** The student home starts with the one task that is due next. Everything else comes after it.
4. **Three levels of text per row, at most:** title, one detail line, one status. Nothing else.
5. **Plain words.** "Due Sunday night", "Submit work", "3 of 5". No "attempt", "module", "activity" or "submission status".
6. **Colour means something.** Accent is for the main button and the header. Mint is for done or selected. Danger is only for one day or less, or closed. Everything else is neutral.
7. **Line icons from `components/icon.tsx`, not emoji.** Emoji look different on every phone.
8. **Space instead of boxes.** Rows in one card are separated by a thin line. Do not put a card inside a card.
9. **Show the result at once.** A tap on an answer selects it. "Saved" appears quietly. Submitting ends on a clear confirmation screen.
10. **No points, streaks, confetti, scores or progress percentages.** Kaivo does not use them.

11. **Dates and times come from dropdowns, never typing.** Day, month, year, hour, minute and AM/PM are each a dropdown. This is a rule for the whole app, set by the owner on 2026-12-12.

## Sizes (existing theme only)

| Thing | Value |
|---|---|
| Screen side padding | 20 |
| Gap between sections | 28 |
| Gap between rows in a card | 0, with a 1 pt line |
| Row height | at least 64 |
| Card radius | 18 |
| Main button | 54 high, radius 16 |
| Title | Plus Jakarta Sans 800, 26 |
| Section heading | 17, bold |
| Row title / detail | 15.5 semibold / 13 secondary |

Checked contrast on the light theme: ink 16.4, secondary 5.6, white on accent 12.7, focus on mint 4.6, ink on gold 10.8. All pass AA. Check the dark theme when building.

## Screens

**Student home (`/lms/courses`)**
- "Due next" card: title, course, "Due Sunday night", and the button "Open".
- Then "My courses": one card, one row per course. Right side: "2 due" or a check mark.
- Chips (All, Due this week, Labs) only when there are more than 5 courses.

**Course page**
- Title, then "Week 14 · Teacher A". No large dark header.
- "This week" open. "Earlier weeks" is one row that expands.
- Outline and notices are in General, at the end.

**Task page**
- Title, course, then one line: "Due Sunday night · 3 days left". Teacher's note. Files. Main button.
- Opened date, type and marks are in one quiet line, not in four boxes.

**Quiz**
- Top: close, a thin progress line, time left. Then "3 of 5", the question, and large answers (at least 56 high).
- Bottom: Next. On the last question: Finish. Previous is a text button. No list of questions until the review step before Finish.

**After submitting**
- A check mark, "Submitted", the file names and time, `source.sentLine`, and one button: "Back to course".

**Teacher home**
- "What do you want to create?" with three large rows: Assignment, Quiz, Project.
- Then "Published". My classes are chosen inside the form.

**Create form**
- Show only what is needed: title, class, instructions, file, due date.
- "More options" holds opens, week, marks, file types, late work and the group. Their defaults work without opening it.
- Errors appear next to the field in plain words.

## Every screen also needs
- Loading: quiet placeholders in the same layout, no spinner over the page.
- Empty: one sentence and one action.
- Large text (200%), dark theme, screen reader order, Reduce Motion.

## Sources
Patterns were studied, nothing was copied. UI by Made Good Designs ([learning dashboard](https://madegooddesigns.com/inspiration/ui/course-dashboard-mobile-minimal-5f133f9eb9cd), [lesson question](https://madegooddesigns.com/inspiration/ui/language-lesson-question-mobile-minimal-38e82ffda622)). Benchmark powered by Pablooo.club for free. Their streaks, XP and scores were left out on purpose.

## Teacher screens in detail
Picture: [ui-v2-teacher.png](ui-v2-teacher.png) (approved by the owner on 2026-12-12).

- **Create assignment or project:** close, "Draft saved", Preview. Title, class, instructions, due, attach a file, "More options", Publish. A project adds the group under the class.
- **Create quiz:** the questions are rows in one card. "Add a question", "Use sample questions". A question that still needs a look shows "Review"; Publish stays off and says which one.
- **Edit question:** type switch, question, answers (tap the correct one), marks, Done.
- **After publishing:** a check mark, what was published, `source.publishedLine`, Done, and "Preview as a student".

Form pattern studied from UI by Made Good Designs ([create invoice](https://madegooddesigns.com/inspiration/ui/invoice-list-mobile-minimal-271a7bcf589c)).

## Student screens in detail
Approved by the owner on 2026-12-12. Picture: [ui-v2-student.png](ui-v2-student.png) (submit, after submitting, slides, and the date and time dropdowns).

- **Submit work:** the files in one card with a remove button, "Choose a file", "Take a photo", the accepted types in one quiet line, Submit.
- **Slides:** a quiet top line with back, the title and one plain icon (no box around it). One page in a card that uses the height of the screen, "3 of 8", Previous and Next. Download is the icon at the top right; sharing is in the same menu.
- **Date and time:** three dropdowns for the date, three for the time, and one plain sentence that confirms the choice ("Sunday night, 8 days from now"). The day list follows the month and year, so 31 February cannot be chosen.

## Remaining LMS screens
Picture: [ui-v2-rest.png](ui-v2-rest.png) (approved by the owner on 2026-12-12).

- **Start page:** what is not available yet in one sentence, then two rows: Student demo and Teacher demo. "This account keeps the demo you choose." No demo bar yet, because no demo is running.
- **Task:** title, course, the due line, the teacher's note, the file, one quiet line of details, and one button.
- **Before the quiz:** three facts (questions, minutes, one try), then Start quiz.
- **Check and finish:** every question with the answer given; tap a row to change it. Unanswered ones say "Answer". Never use a check mark here: it would look like "correct".

Patterns studied from UI by Made Good Designs ([connect app](https://madegooddesigns.com/inspiration/ui/integration-connect-consent-mobile-minimal-15f3f5ac8720), [task detail](https://madegooddesigns.com/inspiration/ui/detail-view-mobile-minimal-f1deb6908624)). No good reference was found for the quiz review; it extends the approved quiz screen.
