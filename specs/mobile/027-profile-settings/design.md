# Profile and Settings – Design

Previews: [Profile](previews/profile.png) · [Settings](previews/settings.png). Requirements: [requirements.md](requirements.md).

## 1. Visual language
Same tokens as the rest of the app (`mobile/src/theme/tokens.ts`): background `#FAFAF4`, ink `#091C30`, mint `#DCF3E2`, accent `#103747`, gold `#FFC35C`, DM Sans body and Plus Jakarta Sans titles. White rounded cards (16–20 px), mint icon squares, grey section captions in caps, very soft shadows. Light and dark themes use the existing palettes.

## 2. Profile (`app/profile.tsx`)
```
←            Profile                ⚙
            (  photo  )✎
            Hamza Ali
   BS Computer Science · Semester 5
      Building apps, running 5Ks.
          [ ✎ Edit profile ]

This week
[ 12 · classes ]   [ 3h 20m · focus ]
[ 3/3 · active days ] [ 2 · applications ]

Achievements   (horizontal)
 (🏆 First CV) (👟 5 km run) (👥 Joined DevCircle) (📅 7-day focus)

My spaces
 DevCircle  [OWNER]                         ›
 FYP · Campus Rideshare · 4 members         ›
 My CV · 2 CVs                              ›

Kaivo AI can use
 Classes & deadlines                      [on]
 Hisaab summary                           [on]
 Wellness summary                         [on]
 Career & CV                              [on]
 Journal                                  [off]
```

### Data sources (read only, no new stores except the two noted)
| Item | Source |
| --- | --- |
| Name, university, timezone, photo | `useFoundation()` profile (existing) |
| Degree, semester, bio | **New** optional fields on the student profile (same save path as name/university) |
| Classes this week | planner `occurrences()` for the current week, not cancelled |
| Focus this week | `useStudy()` sessions in the current week |
| Active days | `useWellness().sessions`, distinct days this week; goal = 3 (same as Wellness) |
| Applications | `useCareer().applications`, not archived, not Rejected/Withdrawn |
| Clubs + role | `useClubs()` (role from membership) |
| Rooms | rooms provider list with member count |
| CV count | `loadCvs(owner)` (same as Career's My CV card) |
| Achievements | `features/profile/achievements.ts` (**New**, pure functions over the above) |
| AI switches | **New** device setting per account, key `kaivo.ai.consent.v1.<owner>` |

### Achievement rules (v1)
| Badge | Earned when |
| --- | --- |
| First CV | at least one saved CV |
| 5 km run | any saved Run/Walk/Hike activity ≥ 5,000 m |
| Joined a club | member of ≥ 1 club (label uses the first club's name) |
| 7-day focus | focus sessions on 7 consecutive days ending within the last 7 days |
| Exam planner | at least one Exam deadline saved |
| First application | at least one career application |

## 3. Settings (`app/settings.tsx`)
```
←  Settings
┌ (photo) Hamza Ali              Edit profile ›┐
│         hamza@gmail.com                       │
│         ✓ Synced 2 min ago                    │
└───────────────────────────────────────────────┘
APPEARANCE
 🎨 Theme            [System | Light | Dark]
 💧 Accent color     ● ● ● ● ●
 Aa Text size                     Default ›
NOTIFICATIONS
 🔔 Device notifications               On ›
 📅 Default reminder        30 min before ›
 🎓 Classes                          [on]
 ✅ Deadlines & exams                [on]
 📊 Hisaab evening report            [on]
 🏋 Workout reminder                  [on]
 👥 Clubs & rooms                     [on]
STUDY
 🌐 Study timezone            Asia/Karachi ›
 ☰  Bottom tabs     Overview, Hisaab, AI… ›
KAIVO AI
 🤖 Spoken replies                    [on]
 ✨ What Kaivo AI can use                  ›
PRIVACY & DATA
 🔒 Sync status                            ›
 🗄 Where your data lives                  ›
 🗑 Delete account and personal data       ›   (red)
[            Sign out            ]
            Kaivo 1.0.0
```

### Wiring
| Row | Target / setting |
| --- | --- |
| Edit profile | Profile edit sheet |
| Sync line, Sync status | `/sync-status` |
| Theme, Accent, Text size | existing theme provider settings |
| Device notifications, Default reminder | `/notification-settings` (existing) |
| Five feature switches | **New** `notificationCategories` setting; each scheduler (planner reminders, Hisaab evening report, wellness workout reminder, rooms/clubs) checks its category before scheduling and cancels when switched off |
| Study timezone | existing timezone picker |
| Bottom tabs | `/customize-navigation` |
| Spoken replies | the AI planner's existing spoken-replies setting |
| What Kaivo AI can use | `/profile?section=ai` |
| Where your data lives | `/account` |
| Delete account | existing deletion flow |
| Sign out | existing sign-out with unsynced-changes warning |
| Version | `expo-application` / app config version |

## 4. Out of scope
Changing how sign-in, sync or deletion work; public profiles; showing a profile to other users; Kaivo AI actually reading the consent switches (tracked separately, see REQ-PRO-011).
