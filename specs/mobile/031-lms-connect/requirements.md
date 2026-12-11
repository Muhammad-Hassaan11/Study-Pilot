# 031 LMS connect (SHU Moodle) for students and teachers

Previews:
- [lms-preview.png](lms-preview.png): student courses, week-wise course page, task detail
- [teacher-preview.png](teacher-preview.png): teacher home, create assignment or project, create quiz

## Findings (checked 10 Dec 2026, read-only)

- SHU LMS is Moodle at `https://lms.shu.edu.pk`. Login uses the university email and the Office 365 password.
- Public config: `enablewebservices = 0` and `enablemobilewebservice = 0`. **The Moodle API is off.**
- Calendar export (iCal URL) is **on**.
- Courses use `format-weeks`, with 16 sections: General plus 15 weeks. Each course has an Announcements forum, which is rarely used.
- Content is mostly `resource` files (PPT, PDF, DOCX) and `assign` activities.
  - Real `quiz` activities exist only in some courses (Management).
  - Many "quizzes" are created as assignments.
- Group projects are assignments with access restrictions ("You belong to PEF26 CSA 00x").
- Most deadlines are at 12:00 AM. The calendar does not reflect submission status.
- Grades in the LMS are empty. Kaivo does not show grades.

## Phases

| Phase | Needs | Delivers |
|---|---|---|
| A | Nothing from SHU IT (calendar URL) | Deadlines for assignments, labs, quizzes and projects in Kaivo |
| B | SHU IT enables web services and mobile web services | Student: week-wise lectures and slides, download, submit, quiz attempts, submission status |
| C | Phase B plus an SHU-installed "create activity" plugin | Teacher: create assignment, project and quiz from mobile |

## Phase A: calendar URL

- **REQ-LMS-001** Settings → "Connect SHU LMS" shows a short guide:
  1. LMS → Calendar → Export
  2. Choose "All events" and "Recent and next 60 days"
  3. Tap "Get calendar URL"
  4. Copy the URL and paste it into Kaivo
- **REQ-LMS-002** The URL is stored only in secure storage and in Supabase, scoped to the owner. It is never logged.
- **REQ-LMS-003** An Edge Function `lms-sync` fetches and parses the iCal feed every 3 hours and whenever the app opens.
  - It upserts deadlines keyed by the event UID.
  - It never duplicates a deadline, and it never overwrites a deadline the student edited by hand.
- **REQ-LMS-004** Each synced deadline has:
  - the course, matched by course code
  - the title and the teacher's note
  - the due time
  - a "From SHU LMS" tag and an "Open in LMS" link
- **REQ-LMS-005** A due time of exactly 12:00 AM is displayed as the previous day at 11:59 PM ("Due Sunday night").
- **REQ-LMS-006** A "Mark as submitted" button hides the task from the due lists. It is used because the feed has no submission status.
- **REQ-LMS-007** Synced items feed Overview ("Keep an eye on", "Later this week"), Deadlines, reminders and spec 028 achievements.

## Phase B: student, native LMS

- **REQ-LMS-020** Login inside Kaivo uses Moodle's `login/token.php` with `service=moodle_mobile_app`.
  - The student types their own credentials into Kaivo's login screen.
  - Only the token is stored, in secure storage. The password is never stored.
- **REQ-LMS-021** The **Courses** screen lists the enrolled courses. CSC-105 sections are labelled Theory and Lab. Each card shows the teacher, the current week and the due count.
- **REQ-LMS-022** The **Course page** is week-wise:
  - "This week" is expanded at the top.
  - Earlier weeks are collapsed and empty weeks are hidden.
  - Each item has a type icon: material, link, task or quiz.
  - General: outline, book and announcements.
- **REQ-LMS-023** **Lectures and slides** open in an in-app viewer (PDF natively; PPT and DOCX through a preview or the system app). They can be downloaded for offline use, managed per course in Settings.
- **REQ-LMS-024** **Submit an assignment or project.** Steps:
  1. Choose a file, take a photo or scan (which becomes a PDF), or pick from Drive.
  2. Kaivo checks the allowed file types and size.
  3. The student confirms.
  4. Kaivo uploads with `core_files_upload`, then calls `mod_assign_save_submission` and `mod_assign_submit_for_grading`.
  5. The status updates from `mod_assign_get_submission_status`.
- **REQ-LMS-025** **Quiz attempt**, for multiple-choice, true/false and short-answer questions:
  - Kaivo uses `mod_quiz_start_attempt`, `mod_quiz_get_attempt_data`, `mod_quiz_process_attempt` and `mod_quiz_finish`.
  - The time limit is shown.
  - The attempt is autosaved.
  - Any other question type opens in the in-app LMS page.
- **REQ-LMS-026** Announcements become Kaivo notifications.

## Phase C: teacher, create only

Teachers only **create** from mobile. Checking submissions, grading and viewing student work stay on the LMS website.

- **REQ-LMS-040** **Teacher home:**
  - "Create for a class"
  - "My classes" (section code and student count)
  - "Recently published", with the status Live, Scheduled or Draft
  - the note "Checking submissions and grading stay on the LMS website."
- **REQ-LMS-041** **Create an assignment or project.** Fields:
  - title and instructions
  - attachment (file, scan or Drive)
  - week
  - opens and due
  - marks and allowed file types
  - late submissions (toggle)
  - "notify students now"
  - for a project, the group or grouping
- **REQ-LMS-042** **Create a quiz:**
  - title, opens and time limit
  - question cards: multiple choice, true/false and short answer, with marks
  - "Generate from Week N slides" (AI). The teacher reviews every question before publishing.
  - Preview and Publish.
- **REQ-LMS-043** Publishing calls the SHU plugin's create functions. Drafts are saved locally until they are published.
- **REQ-LMS-044** Publishing creates the student-side deadlines and reminders through the normal sync.

## Requests to SHU IT

1. Enable **web services** and **mobile web services**. These also power the official Moodle app.
2. Approve a local "create activity" plugin (assign and quiz), and allow it for the teacher role.
3. Kaivo reads only the student's own courses, deadlines, files and their own submission status. It reads no grades and no other students' data.

## Acceptance

| ID | Scenario | Expected |
|---|---|---|
| AC-01 | Paste a valid calendar URL | All upcoming LMS tasks appear within 1 min, with no duplicates |
| AC-02 | Teacher changes a due date | The Kaivo deadline and its reminder update on the next sync |
| AC-03 | Phase B: open week 14 slides offline after downloading them | They open with no network |
| AC-04 | Phase B: submit a PDF | The LMS shows the submission, and Kaivo shows "Submitted ✓" |
| AC-05 | Phase C: teacher publishes a quiz | It appears in the LMS and on students' Kaivo |
| AC-06 | Disconnect | The token or URL is deleted, and synced items are removed or kept as the student chooses |

## Out of scope

- Grading and submission review on mobile.
- Grades.
- Scraping the LMS or storing passwords.
