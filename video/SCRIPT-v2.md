# Kaivo product video: script v2

Owner feedback 2026-11-27: show every real capability, with screens that look like the real app
(owner screenshots), using dummy data only. Every claim below was checked against the app code
(`mobile/src/app`, `mobile/src/features`).

**Format:** 16:9, 30 fps, 120 BPM (1 beat = 0.5 s). Cursor moves slowly and pauses 0.5 s before each click.
Each click gets a visible reaction. Max zoom 1.3x. Each chapter opens with a title card (2 s).
**Dummy people:** Hamza Ali (the user), Ayesha Khan, Zainab Raza, Bilal Ahmed, Sana Malik. Initials avatars only.
**Never shown:** real names, email, phone, photos, or real map locations. Maps use a generic city grid.

| # | Chapter | Length |
|---|---|---|
| 1 | Hook + Kaivo reveal | 0:14 |
| 2 | Kaivo AI (text + voice) | 0:24 |
| 3 | Hisaab | 0:30 |
| 4 | Project Rooms | 0:24 |
| 5 | Clubs | 0:26 |
| 6 | Career tracker + CV maker | 0:30 |
| 7 | Wellness + Daily Journal | 0:24 |
| 8 | Activities | 0:24 |
| 9 | CTA | 0:05 |
| | **Total** | **~3:40** |

Each chapter is also rendered alone, with its own outro, for LinkedIn posts.

---

## 1. Hook + reveal (0:00–0:14)
Unchanged from v1: one line turns into a whole week, then the pain chips and the Kaivo logo.
- **VO:** "Type one line… and get your whole week. Classes on paper, deadlines in group chats, plans in your head. Meet Kaivo. Your life, on autopilot."

## 2. Kaivo AI (0:24): "Plans around your classes."

| Step | Screen | Cursor / action | Caption |
|---|---|---|---|
| 1 | Overview | Tap the gold AI button | Tap AI |
| 2 | Kaivo AI, empty state ("Make a little plan.", chips Classes / Tasks / Exams / Reminders) | Tap the input, type "Prepare me for my Calculus mid", Send | Type your goal |
| 3 | Reply with saved-item cards (study blocks, exam, reminder), each with "Undo" and "Open item" | Hover the cards | It adds classes, tasks, exams, reminders |
| 4 | Tap the **mic**, a waveform shows "Speak your instruction", then "Stop and send" | A **Voice message** bubble appears: "Add a weekly class, Data Structures, Tuesday 10 AM, Lab 3", with "Check transcript" | Or just say it |
| 5 | The class card is saved. The **Spoken replies** toggle turns on and a speaker icon pulses | — | It can reply out loud |
| 6 | Overview "This week" with the new items marked NEW | — | Done. It's in your week |

- **VO:** "Tell Kaivo AI what you need, by text or by voice. It creates classes, tasks, exam dates and reminders around your real timetable, and it can read its reply out loud. Every change can be undone."
- **Side strip, last 3 s (other AI in Kaivo):** Timetable from a photo · CV "Improve with AI" · Job match and interview prep · Wardrobe stylist.
- Do not claim Urdu, deleting items, or messaging others. The AI does not do these.

## 3. Hisaab (0:30): "Know where it goes."

| Step | Screen | Cursor / action | Caption |
|---|---|---|---|
| 1 | Hisaab home (as in the owner screenshot): orange gullak face, **Rs 15,000** "free to spend until 1 Dec", "☀ Rs 3,750 safe today", dark card "Day's done, Hamza? 🌙" | Tap **Do tonight's report 🔥** | Do tonight's report |
| 2 | Daily report: one line, placeholder "chai 60, rickshaw 150, photocopy 40" | Type "chai 60, rickshaw 150, lunch 450"; rows split into Food / Transport, with Quick add and "Same as yesterday" shown | One line for the whole day |
| 3 | Save. Gullak counts down to Rs 14,340, streak becomes 🔥 4 days | — | Your gullak updates |
| 4 | Back home, shortcut row: **Budgets · This week · Reports · Goals · Debit/Credit** | Tap **This week** | — |
| 5 | Mon–Sun bars with the dashed "Safe a day" line | Tap **Reports** | See your week |
| 6 | Reports: "Where it went" (category bars, Food nearing its limit in amber), "Biggest expenses", **Download PDF** | Tap Download PDF, toast "Report saved" | Reports, as a PDF |
| 7 | **Goals**: "Laptop fund" Rs 38,000 of Rs 80,000 | Tap **Add money** (Rs 2,000), the bar fills, "Round ups go here" | Save for goals |
| 8 | **Debit/Credit**: "Money between you and friends". Ali owes Rs 800 | Tap **Remind on WhatsApp** | Track who owes whom |

- **VO:** "Hisaab is your pocket money, planned. At night, type the day's spending in one line, and Kaivo sorts it. See your week, download a report, save for a goal, and keep track of money between friends, with a WhatsApp reminder."
- Do not call the one-line parser "AI". Say "Kaivo sorts it". It also understands Roman Urdu words like chai and rickshaw.

## 4. Project Rooms (0:24): "Everyone knows their part."

| Step | Screen | Cursor / action | Caption |
|---|---|---|---|
| 1 | Project rooms list | Tap "FYP · Campus Rideshare" | Open your room |
| 2 | Board: To do / Doing / Done, deadline banner | Tap **＋ Add task**: title "Ride matching logic", owner Bilal, due Fri, then Add | Add a task, pick an owner |
| 3 | Board | Move "Login screens" to Done | Everyone can update |
| 4 | **Reminders** tab | "+ Reminder": "Proposal demo", Dec 12, 10 AM, linked task, then Save reminder | Set team reminders |
| 5 | **Library** tab | Resource "Figma designs" (link + note) appears; a chat message is pinned to the Library | Keep files and links together |
| 6 | **Chat** | Messages, an emoji reaction, a **Project meeting** card "Thu 6 PM" | Chat and plan meetings |

- **VO:** "Project rooms keep group work in one place: a shared board, team reminders, a library of links and files, and chat with meetings. Everyone sees who is doing what."
- Header actions shown briefly: "Copy invite link", "View activity".

## 5. Clubs (0:26): "Find your people."

**Why clubs exist:** people who share one interest get a home in the app. They post, show off their work, run events and challenges, and chat.

| Step | Screen | Cursor / action | Caption |
|---|---|---|---|
| 1 | Clubs ("Your hobbies, together."), Your clubs and search | Tap **Create club**: name "Photography Club", short description, rules, then Create | Start a club for your interest |
| 2 | Club page with cover and club photo, OWNER badge | Tap **Invite**: invite code card, Copy | Invite people with a code |
| 3 | **Members** | Owner taps Sana, "Make admin", ADMIN badge appears | Owners make admins |
| 4 | **Showcase** | "+ Post": "Sunset at Clifton" photo post (illustration), "Weekly challenge entry" ticked | Showcase your work |
| 5 | **Challenges** | "Start a challenge": "Golden hour week", ends Dec 7, entry count rises | Run challenges |
| 6 | **Events** | "Photo walk · Sun 7 AM · Frere Hall", members tap **Going** (12 → 13) | Plan events |
| 7 | **Chat** | A poll "Next walk?" with votes moving | Chat and polls |

- **VO:** "Clubs bring people with the same interest together. Create a club, invite with a code, and make trusted members admins. Share your work in the showcase, run weekly challenges, plan events, and chat with polls."
- Places shown are generic public landmarks, no real people. Photos are illustrations, not real photos.

## 6. Career tracker + CV maker (0:30): "From CV to job."

| Step | Screen | Cursor / action | Caption |
|---|---|---|---|
| 1 | CV list | Tap **New resume or CV** | Build your CV |
| 2 | CV builder (as in the owner screenshot): live preview on top, bottom sheet "100% complete", tabs Personal · Education · Experience · Skills · More | Fields fill: "Hamza Ali", "BS Computer Science". The preview updates live | Fill it once, see it live |
| 3 | Summary | Tap **Improve with AI**: suggestion, then **Use suggestion** ("Only use details that are true.") | Improve with AI |
| 4 | **Choose your look** templates | Swipe 3 templates, **Use this template** | Pick a template |
| 5 | Preview | **Download PDF** | Download PDF |
| 6 | **Find jobs** (as in the owner screenshot): "React Native intern", "Pakistan", Search, results "via Jooble" | Tap **Save to tracker** | Find real jobs |
| 7 | Tracker "Applications, in motion.": pipeline Saved → Applied → Interview | Drag the card to Applied, **Attach CV** | Track every application |
| 8 | **Match** | "In your CV" vs "Not in your CV yet", then "Tailor my summary for this job" | Match the job |

- **VO:** "Build a CV once and watch it update live. Improve your summary with AI, pick a template, and download a PDF. Then find real jobs, save them to your tracker, attach your CV, and see how well you match."
- Job titles and companies in the video are made up, not live Jooble results.

## 7. Wellness + Daily Journal (0:24): "Feel good, study better."

| Step | Screen | Cursor / action | Caption |
|---|---|---|---|
| 1 | Wellness ("Small moments count."), Weekly goal, This week | Mood "How are you feeling?": tap Good, **Add a note** "Slept well" | Check in your mood |
| 2 | **Log workout** ("Tap what you did today.") | Muscle chips: tap **Legs**, pick Squats and Lunges from the list | Tap what you did |
| 3 | Same screen | "How hard was it?": **Just right**, then **Save workout** | Rate it, save |
| 4 | Wellness | Weekly goal ring 1/3 → 2/3, "Repeat last workout" appears | Your week fills up |
| 5 | Tap **Reflect in Daily Journal**, then Daily Journal ("Your day, in your words.") | New entry: mood "How was today?", title "Good gym day", text typed in "Start anywhere. This page is yours.", tag #fitness, Save | Write your day |
| 6 | Journal list by month, with a lock line "Only you can see your journal." | — | Private, just for you |

- **VO:** "Check in with your mood, log a workout by tapping what you did, and watch your week fill up. Then write about your day in a journal only you can see."
- Also shown briefly: "Daily calories" and "Workout reminder" cards.

## 8. Activities (0:24): "Every run, a story."

| Step | Screen | Cursor / action | Caption |
|---|---|---|---|
| 1 | Activities home, Weekly Bloom | Tap **Start activity** | Start an activity |
| 2 | Map screen (as in the owner screenshot): "Type Run", map with a green dot, **Start run** | Tap Start run. The generic city map has no real place names | Start run |
| 3 | Live: route draws, km, time and pace count up | Tap **⚑ Finish**, then **Finish and save** | Finish and save |
| 4 | Straight to **Share story** (no evening-run detail page): style picker Classic / Film Print / Field Notes / Night Signal, background **Map / My photo / Route only** | Tap **My photo** (an illustrated runner, not a real photo), then swipe through the 4 presets on that photo | Your photo, your style |
| 5 | Final 9:16 story card full screen: 5.20 km · 28:10 · 5'25"/km, "Kaivo Activities" | Tap **Share** | Share your story |
| 6 | Back home: today's petal grows in the Weekly Bloom | — | Watch your week bloom |

- **VO:** "Pick a run and tap start. Kaivo tracks your route with GPS. When you finish, turn it into a story: add your own photo, pick a style, and share."

## 9. CTA (0:05)
Kaivo logo, "Your life, on autopilot.", buttons "Coming soon" and "Join the waitlist".
- **VO:** "Kaivo. Coming soon. Join the waitlist."

---

## Notes for the build
- Screens are rebuilt in React to match the owner screenshots (layout, fonts, colours, buttons). They are not screen recordings.
- Things the video must never claim:
  - Urdu AI
  - the AI deleting items or messaging people
  - the Hisaab parser being AI
  - Rooms progress reports (room "Report" is for reporting abuse)
  - cardio workout types in Log workout (it is a strength exercise picker)
  - real job listings
- The wardrobe is not in this video, at the owner's request.
