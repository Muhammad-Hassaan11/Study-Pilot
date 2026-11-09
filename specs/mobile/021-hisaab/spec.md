# StudyPilot — Hisaab Specification

**Version:** 1.0
**Prepared:** November 3, 2026
**Status:** Approved design direction; implementation specification
**Platforms:** Expo mobile app (Android, iOS, web). No backend in v1.
**Feature:** Hisaab — "Your pocket money, planned." (renamed from the working name "Gullak" on 2026-11-03; the glass gullak stays as the home illustration)

Read with: [AGENTS.md](AGENTS.md) (rules for agents), [plan.md](plan.md) (architecture), [tasks.md](tasks.md) (task list), [implementation.md](implementation.md) (checklist), [images/README.md](images/README.md) (approved mockups).

---

## 1. Purpose

Hisaab helps a student plan their pocket money. It answers one question every day: **how much can I safely spend today?**

The student enters their allowance once. Each evening they write one line about what they spent ("chai 60, rickshaw 150, photocopy 40"). Hisaab sorts the items into categories, updates their budgets and savings goal, and tells them how much they can spend tomorrow.

Hisaab also keeps a simple **Debit / Credit** record of money lent to and borrowed from friends.

The screens must match the approved mockups in [images/](images/README.md), with the approved deviations listed there.

## 2. Goals

- One number the student trusts: **free to spend until the next payday**, and **safe to spend today**.
- A daily habit that takes under a minute: the **evening report**.
- Understand Roman Urdu and English in one-line entries, including amounts like `1.5k` and `2 hazar`.
- Category budgets with clear warnings before the money runs out.
- One or more savings goals, with optional round-ups.
- An honest record of who owes whom, without mixing loans into spending.
- All data private to the student's account, encrypted on the device.

## 3. Non-goals (v1)

- Bank, wallet (JazzCash, Easypaisa) or SMS import.
- Syncing across devices or to the web. v1 data stays on one device (see §11, D1).
- Multiple currencies. v1 uses Pakistani rupees ("Rs") and whole-rupee amounts.
- Splitting bills between several people, or shared group ledgers.
- Sending WhatsApp messages automatically. The student always presses Send.
- AI or cloud parsing of entries. Parsing runs on the device.
- Investment, credit scoring, or financial advice.
- Voice transcription inside the app. The mic button uses the keyboard's own dictation (see D6).

## 4. Terms

| Term | Meaning |
|---|---|
| **Allowance** | Money the student receives every cycle (monthly or weekly). |
| **Cycle** | The period from one payday to the day before the next payday. |
| **Extra income** | One-off money in this cycle (Eid money, a gift, freelance). Adds to the cycle's money. |
| **Expense** | Money spent on something, with a category. |
| **Free to spend** | Cycle money − expenses this cycle − money set aside for goals this cycle. |
| **Safe today** | How much the student can spend today and still last until payday. |
| **Evening report** | The once-a-day entry of what was spent today (or "nothing today"). |
| **Streak** | Consecutive days with a saved evening report. |
| **Goal** | Something the student is saving for, with a target amount. |
| **Boost** | An automatic saving rule. v1 has one: **Round ups**. |
| **Credit** (green) | Money **you will receive**. You lent it to someone. |
| **Debit** (red) | Money **you owe**. You borrowed it from someone. |
| **Settled** | A Credit or Debit entry that has been fully paid back. |

Credit and Debit are **not** expenses or income. They never change free to spend, safe today, budgets, the week chart, or the streak (D2).

## 5. User journeys

**J1 — First setup (P1).** A student opens Hisaab for the first time. In three short steps they enter their allowance and how often it comes, their payday, and their category budgets (pre-filled with suggestions they can change or skip). The fourth, optional step adds a first savings goal. They land on Hisaab home and see their free-to-spend number.

**J2 — Evening report (P1).** At 9 pm a reminder says "Day's done? Your 1-minute report is waiting." The student opens the report, types "samosa chai 120, rickshaw 150, photocopy 140", sees "I found 3 things · Rs 410" with categories, fixes one category with a tap, and saves. A receipt shows Spent vs Safe, "Under by Rs 110", tomorrow's safe amount, and the streak.

**J3 — Nothing spent (P1).** The student types "nothing" (or "kuch nahi") or taps "I spent nothing today". The report saves as Rs 0, and the streak continues.

**J4 — Check before buying (P1).** At lunch the student opens Hisaab home and sees "Rs 320 safe today" and their Canteen budget "Rs 1,200 left".

**J5 — Budget warning (P2).** Canteen reaches 80% of its budget. The row shows an amber **near limit** tag on home and on Budgets. Above 100% it shows a red **over budget** tag.

**J6 — Saving for a goal (P2).** The student adds "New laptop, Rs 60,000, Rs 4,200 a month". Round ups is on, so each report rounds every item up to the next Rs 10 and moves the difference to the laptop. The goal card shows "Rs 18,500 of Rs 60,000" and "Rs 4,200 a month gets you there by June".

**J7 — Lending to a friend (P2).** The student lends Ali Rs 1,500 for canteen, due Friday. They add a Credit entry. On Debit / Credit, Ali shows **+Rs 1,500** in green with "Due Fri" and **Remind on WhatsApp**. When Ali pays back Rs 500, the student marks a partial return, and a progress bar shows Rs 500 of Rs 1,500.

**J8 — Borrowing (P2).** Sara paid the student's rickshaw, Rs 800. The student adds a Debit entry. Sara shows **−Rs 800** in red with "Due in 3 days". When paid back, the entry is marked **Settled ✓**.

**J9 — Weekly look-back (P3).** On Sunday the student opens This week and sees Mon–Sun bars, today in gold, and a dashed "Safe a day" line.

**J10 — New cycle (P2).** On payday a new cycle starts automatically. Budgets reset. Unspent money from the last cycle is shown once as "You saved Rs X last cycle" with an option to move it to a goal.

## 6. Screens

All screens use the app's theme tokens (`mobile/src/theme/tokens.ts`), display font Plus Jakarta Sans, body font DM Sans, light and dark mode, and the existing bottom tab bar. Amounts use the format `Rs 6,840` (comma thousands, no decimals).

### 6.1 Hisaab home — `/hisaab`

Reference: Screen 1 in `01-home-report-week.jpg`, close-up `03-budgets-to-watch.png`.

Top to bottom:

1. **Header:** back arrow (left), title **Hisaab**, subtitle "Your pocket money, planned."
2. **Glass gullak (piggy bank) illustration:** a glass piggy bank with golden liquid. The liquid level shows free to spend ÷ cycle money (0–100%). It rises or falls with a gentle 400 ms animation; with reduced motion, it changes without animation. When free to spend is below zero, the gullak is empty and shows a small crack line.
3. **Main number:** "Rs 6,840" (display font, about 34 pt), then "free to spend until 1 Dec" (the next payday's date). If free to spend is negative: "Rs 1,200 over" in danger colour, with "until 1 Dec".
4. **Chips row:**
   - Sun chip: "Rs 320 safe today" (safe today minus what has already been reported today, never below Rs 0).
   - Pace chip: "▲ Rs 900 under plan" on mint, or "▼ Rs 400 over plan" on amber (`warningMuted`). Hidden on day 1 of a cycle.
5. **"Day's done" card** (dark teal `accent` background, `onAccent` text):
   - Title "Day's done, {first name}? 🌙"
   - Line "Tell me today's spending in one line."
   - Light button **Do tonight's report 🔥** with a small orange badge showing the current streak (only when the streak is 2 or more).
   - After today's report is saved, the card changes to "Report done ✓ · Spent Rs 410" with an **Edit** link.
   - Before 5 pm the card title is "Spent something today?" and the button reads **Add spending**. It opens the same report screen.
6. **Shortcuts row** (approved addition): five round 48 pt buttons with labels underneath, in this order: **Budgets**, **This week**, **Goals**, **Debit / Credit**, **Settings**. The row scrolls sideways on narrow screens.
7. **Last 3 days** (replaced "Budgets to watch" on 2026-11-03 at the user's request; budgets stay one tap away in the shortcuts row): a heading with a collapse chevron, "Rs 810 spent" across the three days, and an **All entries** link to This week. Three tiles (Today, Yesterday, then the weekday name) show each day's spending and "N entries" or "Nothing yet"; tapping a tile shows only that day, tapping again shows all three. Below, one card lists each day: "Today, 3 Nov" with the day's total, then up to 5 entries (round category icon, label, category, "− Rs 120"; extra income in green with "+ Rs 2,000"), "Show all N" when there are more, or "Nothing logged. **Add an expense**" which opens that day's report. Tapping an entry opens that day's report. Debit / Credit never appears here.

States:
- **Loading:** a skeleton hisaab and number; no "Rs 0" flash.
- **Not set up:** opens Setup (§6.10).
- **Not a Google account:** a notice "Hisaab needs a connected Google account." (same pattern as Clubs).
- **Storage failed:** an error notice "Hisaab couldn't open your data on this device. Try again." with **Retry**. Never show empty data as if it were real.

### 6.2 Evening report — `/hisaab-report`

Reference: Screen 2 in `01-home-report-week.jpg`.

1. **Dusk header:** a gradient from deep indigo (top) to soft peach (bottom), small stars, and a crescent moon. In dark mode the gradient is darker. Back arrow top left. Chip top right: "Safe to spend Rs 320" (same value as the home sun chip). Title **How did today go?** (white, display font, about 30 pt, two lines). Date below: "Tuesday, 18 November".
2. **Found card** (white surface, overlapping the header with rounded top corners): "I found 3 things · Rs 410". One row per parsed item: "Samosa & chai · Canteen · Rs 120" with the category icon on the right. Tapping a row opens a small sheet to change its label, amount or category, or delete it. Unknown categories show "Other ?" in amber, so the student can see what needs checking. This card is hidden until the input has at least one item.
3. **Quick add:** pill chips. **Same as yesterday** (only when yesterday has items), then up to 4 of the student's most frequent items from the last 14 days, each showing its label and usual amount ("Chai Rs 60", "Bus Rs 50"). Tapping a chip appends it to the input. New users see starter chips: Chai Rs 60, Bus Rs 50.
4. **Categories:** a horizontal row of round illustrated icons with labels: Canteen, Transport, Books, Load, Outings, Fees (and any custom categories). Tapping one inserts the category name into the input, so the next amount goes to it ("canteen 200").
5. **Input:** one-line text field, placeholder "chai 60, rickshaw 150, photocopy 40", with a mic icon on the right. The found card updates as the student types (debounced 250 ms).
6. **I spent nothing today:** a small text button under the input.
7. **Save tonight's report:** full-width dark teal button. Disabled until there is at least one item or "nothing". After saving, show the Receipt (§6.3).

Editing: opening the report on a day that already has a report shows the saved items. Saving replaces that day's items. Reports can be added or edited for the last 7 days through a date chip under the title. Older days are read-only.

### 6.3 Receipt, goal, boosts and week — shown after saving (`/hisaab-report?done=1`)

Reference: Screen 3 in `01-home-report-week.jpg`.

1. **Tonight's report receipt:** a paper ticket with zigzag edges and a dashed divider.
   - "Spent Rs 410 · Safe Rs 520" (safe = safe today at the start of the day).
   - Pill "Under by Rs 110" on mint, or "Over by Rs 90" on light red (`dangerSurface`). Exactly on: "Right on plan".
   - Footer: "Tomorrow you can spend Rs 335" and an orange chip "🔥 7 day streak".
   - If round ups moved money: one extra line "Round ups saved Rs 30 → New laptop".
2. **Saving for:** the active goal card. Gold piggy icon, goal name "New laptop", "Rs 18,500 of Rs 60,000", a gold progress bar, and "Rs 4,200 a month gets you there by June". Tapping it opens Goals. Without a goal: "Saving for something? **Add a goal**".
3. **Boosts** (the mockup's "Settings" heading is replaced by "Boosts"): a card with **Round ups** and a switch, and the line "spare change goes to your {goal name}". With no goal the switch is disabled and the line reads "Add a goal to use round ups".
4. **This week:** the Mon–Sun bar chart (same component as §6.6), with today's bar in gold, other days in grey, and a dashed line labelled "Safe a day Rs 320".
5. **Done** button returns to Hisaab home.

### 6.4 Budgets — `/hisaab-budgets`

Reference: left phone in `02-budgets-ledger.png`.

1. Header: back arrow, title **Budgets**, subtitle "Rs 8,160 of Rs 15,000 spent" (spent this cycle of cycle money).
2. **Semicircle gauge:** a thick arc track with a gradient fill (mint → gold → coral as it fills) showing % of the cycle money spent. Centre: "54%" (display font, large) and "of month spent, day 18 of 30" (for weekly cycles: "of week spent, day 4 of 7").
3. **Category rows:** for every visible category, a round icon, "{Category} · Rs 1,200 left" (or "Rs 250 over"), a full-width progress bar, and a status tag on the right: none, **near limit ⚠** (amber), or **over budget ⚠** (red). Categories without a budget show "Rs 640 spent · no budget". Sort: over budget, then near limit, then by % used.
4. Tapping a row opens a sheet with that category's expenses this cycle (date, label, amount; each editable) and an **Edit budget** field.
5. **Edit budgets** link at the bottom opens Settings → Categories.

### 6.5 Debit / Credit — `/hisaab-ledger`

Reference: right phone in `02-budgets-ledger.png`, with the approved renaming.

1. Header: back arrow, title **Debit / Credit**, subtitle "Money between you and friends".
2. **Two tiles** side by side:
   - **Credit** tile: mint/green background, a "↓" icon, label "Credit", helper text "You'll get", amount "Rs 2,300" (total outstanding credit).
   - **Debit** tile: light red (`dangerSurface`) background, a "↑" icon, label "Debit", helper text "You owe", amount "Rs 800" (total outstanding debit).
   - Tapping a tile filters the list to that kind. Tapping again clears the filter.
3. **People row:** round initials avatars (no photos) for people with open entries. Ring colour: green for net Credit, red for net Debit, grey when settled. Tapping one opens the Person screen.
4. **Entry list** (one row per person, newest activity first, settled people last):
   - Avatar with coloured ring, name, the latest note ("lent for canteen"), and a due chip ("Due Fri", "Due in 3 days", red "Overdue 2 days").
   - Right side: "+Rs 1,500" in green with the word **Credit** under it, or "−Rs 800" in red with **Debit**. The sign and word are always shown, not only the colour.
   - Credit rows show a small **Remind on WhatsApp** button.
   - Partly returned entries show a thin bar "Rs 500 of Rs 1,500 returned".
   - Settled people show "Settled ✓" in grey.
5. **+ Add entry:** a full-width dark teal button pinned at the bottom. It opens a sheet:
   - A two-way switch **Credit — I lent** / **Debit — I borrowed** (green / red, with the words).
   - Person (pick an existing one or type a new name), amount, note (optional, for example "canteen"), date (default today), due date (optional).
   - **Save**.

### 6.6 This week — `/hisaab-week`

1. Header: back arrow, title **This week**, the date range "17–23 Nov".
2. A large Mon–Sun bar chart: bars show each day's spending, today's bar in gold, future days empty, and a dashed line at safe a day. Each bar shows its amount above it when tapped.
3. Summary line: "Spent Rs 2,140 · Safe for the week Rs 2,240 · Under by Rs 100".
4. Top 3 categories this week, with amounts.
5. List of days (newest first): "Tue 18 Nov · Rs 410 · 3 items". Tapping a day opens its report (editable within 7 days).
6. Arrows to move to the previous week (up to 12 weeks back).

### 6.7 Goals — `/hisaab-goals`

1. Header: back arrow, title **Goals**.
2. One card per goal, styled like the "Saving for" card: icon, name, "Rs 18,500 of Rs 60,000", gold progress bar, and the ETA line. The active goal (the one that gets round ups) has a small "Round ups go here" tag.
3. Card actions: **Add money**, **Take out**, **Edit**, **Make active**, **Mark done**, **Delete** (with confirmation).
4. **+ New goal** sheet: name, icon (from a small set), target amount, monthly amount. Shows a live ETA preview.
5. Done goals move to a "Completed" section with a 🎉 and the date.
6. Up to 5 open goals.

### 6.8 Person — `/hisaab-person?id=…`

1. Header: back arrow, large initials avatar with coloured ring, the name, and the net balance: "Credit Rs 1,500" in green or "Debit Rs 800" in red, or "Settled ✓".
2. **Timeline** (newest first): entries ("Lent Rs 1,500 · canteen · 12 Nov · Due Fri") and returns ("Returned Rs 500 · 14 Nov"), with a vertical line connecting them.
3. Buttons:
   - **Mark returned** (net Credit) or **Mark paid back** (net Debit). Opens a sheet with the full amount pre-filled and editable for partial returns.
   - **Remind on WhatsApp** (net Credit only).
   - **+ Add entry** for this person.
4. ⋮ menu: Rename, Delete person (only when settled, with confirmation).

### 6.9 Settings — `/hisaab-settings`

Sections:
1. **Allowance:** amount, frequency (Monthly / Weekly), payday (day 1–28 of the month, or a weekday). A change applies from the next cycle unless the student chooses "Apply to this cycle too".
2. **Extra income:** add a one-off amount with a label to this cycle; list and delete this cycle's extra income.
3. **Categories:** rename, change icon, set or clear a budget, hide, reorder; add a custom category (up to 12 visible).
4. **Evening reminder:** on/off and time (default 9:00 pm).
5. **Boosts:** Round ups on/off, and round to Rs 10 / 50 / 100.
6. **Learned words:** the words Hisaab has learned ("shawarma → Canteen"), each removable.
7. **Storage note:** "Saved privately on this device. It won't appear on your other devices yet."
8. **Erase Hisaab data:** confirmation dialog that names what will be erased. Removes all Hisaab data for this account on this device and returns to Setup.

### 6.10 Setup — `/hisaab-setup`

A short, friendly flow with a step indicator (1 of 3) and the glass gullak illustration.

1. **"How much pocket money do you get?"** Amount, then Monthly / Weekly.
2. **"When does it come?"** Day of month (1–28) or weekday. Shows "Your next payday is 1 Dec".
3. **"Plan your categories."** The six default categories with suggested budgets as a share of the allowance (Canteen 35%, Transport 20%, Books & prints 10%, Mobile load 8%, Outings 12%, Fees 5%; the rest unbudgeted). Each can be edited, cleared, or hidden. **Skip budgets** is allowed.
4. Optional: **"Saving for something?"** name, target, monthly amount. **Skip** is allowed.

**Start Hisaab** saves and opens home. Leaving midway saves nothing.

## 7. Functional requirements

### Setup and cycle
- **FR-001** Hisaab is available only to signed-in Google accounts. Device and anonymous accounts see the notice in §6.1.
- **FR-002** Setup must be completed before any other Hisaab screen opens. Deep links redirect to Setup.
- **FR-003** Allowance is a whole number from Rs 1 to Rs 10,00,000. Payday is day 1–28 (monthly) or a weekday (weekly).
- **FR-004** The cycle is computed from the payday in the student's profile timezone. A monthly cycle runs from the payday to the day before the next payday. A weekly cycle runs 7 days.
- **FR-005** On the first open of a new cycle, Hisaab shows a one-time "New month" (or "New week") card on home with last cycle's result and, if money was left, **Move Rs X to {goal}**.

### Calculations (pure functions; see §9)
- **FR-010** Free to spend, safe today, remaining today, tomorrow's safe amount, pace, category status, streak, and goal ETA follow §9 exactly.
- **FR-011** All amounts are whole rupees. Division results round **down** to the nearest Rs 5 for "safe" numbers, so the app never suggests spending more than is available.
- **FR-012** Expenses dated outside the current cycle never affect current-cycle numbers.

### Evening report and parsing
- **FR-020** The input accepts one line with several items separated by commas, new lines, `+`, `&` used between items, " and ", or " aur ".
- **FR-021** Each item has an amount and an optional label, in either order ("chai 60", "60 chai", "Rs 60 chai").
- **FR-022** Amount forms: `60`, `Rs 60`, `rs.60`, `1,200`, `1.5k`, `2k`, `2 hazar`, `2 hazaar`, `1 lakh`. Results must be whole rupees from 1 to 10,00,000. Items outside that range are flagged and cannot be saved.
- **FR-023** Category detection order: (1) a category name typed in the item ("canteen 200"), (2) learned words, (3) the built-in keyword table (English and Roman Urdu; see plan.md §5), (4) "Other" marked with "?".
- **FR-024** When the student changes an item's category, Hisaab learns the item's main word for that category (up to 200 learned words, oldest removed first).
- **FR-025** "nothing", "nothing today", "kuch nahi", "kuch nai", "zero", "0", or "no spend" alone save a Rs 0 report.
- **FR-026** One report can hold up to 30 items. Labels are trimmed to 40 characters.
- **FR-027** Labels are tidied for display ("samosa chai" → "Samosa & chai" only when the input used "&" or "and"; otherwise first letter capitalised).
- **FR-028** Saving a report records the date, items, safe today at the start of that day, and save time. Saving again for the same date replaces that date's items.
- **FR-029** Reports can be created or edited for today and the previous 6 days. Older reports are read-only.

### Budgets
- **FR-030** Each category may have a budget per cycle (optional).
- **FR-031** Status: **ok** below 80% used, **near limit** at 80% up to and including 100%, **over budget** above 100%.
- **FR-032** Home shows the last 3 days (today first) with each day's spending, entry count and entries; extra income shows in green; Debit / Credit is excluded.
- **FR-033** The sum of category budgets may be less than the allowance. If it is more, Settings shows a warning: "Your budgets add up to Rs 16,000, more than your Rs 15,000 allowance."

### Goals and boosts
- **FR-040** A goal has a name, icon, target (Rs 1–1 crore), saved amount, and an optional monthly amount.
- **FR-041** ETA: when there is a monthly amount, "Rs {monthly} a month gets you there by {Month}" where Month = this month + ceil(remaining ÷ monthly). Without a monthly amount: "Rs {remaining} to go".
- **FR-042** Adding money to a goal is a **set-aside**: it lowers free to spend in the cycle it was added. Taking money out raises it. Neither is an expense, so budgets are not affected.
- **FR-043** Round ups: when a report is saved and round ups is on with an active goal, each item is rounded up to the next multiple of the step (10/50/100); the total difference is set aside to the active goal. Editing the report recomputes that day's round-up.
- **FR-044** Exactly one open goal is active at a time when any open goal exists.

### Debit / Credit
- **FR-050** An entry has a person, kind (**credit** or **debit**), amount, note, date, optional due date, and a list of returns.
- **FR-051** An entry is settled when the returns add up to the amount. Returns cannot exceed the remaining amount.
- **FR-052** The Credit tile total = the sum of remaining amounts on open credit entries. The Debit tile total = the same for debit entries.
- **FR-053** A person's net = their remaining credit − their remaining debit. Positive shows as Credit (green, "+"), negative as Debit (red, "−"), zero as Settled.
- **FR-054** Credit and Debit never change free to spend, safe today, budgets, goals, the week chart, or the streak.
- **FR-055** Due chip: "Due today", "Due tomorrow", "Due Fri" (within 6 days), "Due 28 Nov", or "Overdue N days" (danger colour, with the word "Overdue").
- **FR-056** **Remind on WhatsApp** opens WhatsApp with a ready message and no phone number, so the student chooses the contact and presses Send. If WhatsApp is not installed, the system share sheet opens with the same text. Message: "Hi {name}! Just a reminder about the Rs {remaining} {for note} from {date}. Thanks!" Hisaab never sends anything itself.
- **FR-057** Up to 100 people and 500 open entries.

### Reminders
- **FR-060** One evening reminder per day at the chosen time, scheduled up to 7 days ahead through the shared reminder reconciler (family `hisaab`).
- **FR-061** The reminder for today is skipped once today's report is saved.
- **FR-062** Reminder text is generic and never shows amounts or names: title "StudyPilot", body "Day's done? Your 1-minute Hisaab report is waiting." Tapping it opens the evening report.
- **FR-063** Turning the reminder off, erasing Hisaab, or signing out cancels all Hisaab reminders.

### Navigation
- **FR-070** Hisaab appears in More (`app/workspace.tsx`) in a new **Money** group: "Hisaab — Plan your pocket money".
- **FR-071** Hisaab can be pinned as a bottom-tab shortcut (`hisaab` shortcut id, tab name "Hisaab").
- **FR-072** The home shortcuts row links to Budgets, This week, Reports, Goals, Debit / Credit, and Settings.

### Reports — `/hisaab-reports`
- **FR-080** Period chips: **This week** (Monday to Sunday), **This month** (the current pay cycle), **Last month** (the cycle before), and **Custom** (a start and end day picked on a calendar, up to 366 days, not in the future). Under the chips: "{range}, {N} of {M} days so far" while the period is still running.
- **FR-081** Four tiles: **Spent** (expenses), **Money in** (the allowance on each payday, or the opening balance on the setup day, plus extra income), **Saved** (goal set-asides) and **Left over** (money in − spent − saved; "Short by" when negative). Each compares with the same number of days at the start of the period before ("▲ 12% vs same days last month", arrow plus colour), or says "Nothing to compare yet" when the period before is earlier than setup.
- **FR-082** Day to day spending: a bar per day with a dashed average line (spent ÷ days so far), tap a bar for its amount, a **List** toggle, and a chevron to hide the section.
- **FR-083** Where it went: category bars with amount and share. What stood out: plain-language insights (top category, change vs before, biggest day, no spend days (a saved report with nothing spent), an item seen 3+ times, savings rate, weekends vs weekdays). Biggest expenses: top 5, each opens that day's report.
- **FR-084** **Download PDF report** builds an A4 PDF on the device (no server, no print engine): cover, tiles, summary strip, category table (with "Of budget" on month reports), daily chart, insights, every entry by day, savings goals and evening reports, with page numbers. On phones it opens the share sheet; on the web it downloads. The file is `Hisaab_{Title}_{start}_to_{end}.pdf`.
- **FR-085** Debit / Credit never appears in reports.

## 8. Data (entities)

All entities live in one encrypted JSON document per account (see plan.md §3).

| Entity | Fields |
|---|---|
| **Setup** | allowance, frequency (`monthly` / `weekly`), payday, startedOn, pendingAllowance? (applies next cycle) |
| **Category** | id, name, icon, budget (null = none), hidden, order, builtin |
| **Expense** | id, date (YYYY-MM-DD), label, amount, category, reportDate |
| **Report** | date, savedAt, safeAtStart, total, nothing (boolean), roundUp |
| **Income** | id, date, label, amount |
| **Goal** | id, name, icon, target, monthly?, active, createdAt, doneAt? |
| **GoalMove** | id, goal, amount (+ in / − out), date, kind (`manual` / `roundup` / `leftover`) |
| **Person** | id, name |
| **LedgerEntry** | id, person, kind (`credit` / `debit`), amount, note, date, due?, returns: [{id, amount, date}] |
| **Settings** | reminder {on, time}, roundUp {on, step}, learned {word → category} |

IDs are random UUIDs created on the device.

## 9. Calculations

Let `today` be the local date in the profile timezone, and the cycle be `[start, end]` (inclusive).

- `cycleDays` = days from start to end, inclusive. `dayIndex` = days from start to today + 1. `daysLeft` = cycleDays − dayIndex + 1 (includes today).
- `money` = allowance + extra income dated in the cycle.
- `spent` = expenses dated in the cycle. `setAside` = goal moves dated in the cycle (in − out).
- **Free to spend** = money − spent − setAside.
- `freeAtStart` = free to spend, ignoring expenses and round-ups dated today.
- **Safe today** = floor5(max(0, freeAtStart) ÷ daysLeft).
- **Remaining today** = max(0, safe today − spent today). (Home sun chip and report header chip.)
- **Under/over** (receipt) = safe today − spent today. Positive: "Under by". Negative: "Over by".
- **Tomorrow** = floor5(max(0, free to spend) ÷ (daysLeft − 1)). On the last day of a cycle: "New cycle starts tomorrow".
- **Pace** = floor(money × (dayIndex − 1) ÷ cycleDays) − (spent − spent today). Positive: "▲ Rs X under plan". Negative: "▼ Rs X over plan". Hidden on day 1.
- **Safe a day** (week line) = safe today.
- **Gauge %** = round(spent ÷ money × 100), shown up to 999%.
- **Category % used** = spent in category this cycle ÷ budget.
- **Streak** = number of consecutive dates with a saved report, ending today (if today is saved) or yesterday.
- `floor5(x)` = largest multiple of 5 that is ≤ x.

The mockup numbers are illustrations and do not all agree with each other. These formulas take precedence.

## 10. Edge cases

- **Payday 29–31:** not allowed; setup offers 1–28 with the hint "Pick 28 for end-of-month pay".
- **Frequency or payday changed mid-cycle:** the new setup applies from the next cycle unless "Apply to this cycle too" is chosen; then the current cycle is recomputed.
- **Free to spend below zero:** home shows "Rs X over" in red, safe today is Rs 0, and the gullak shows empty with a crack. No negative "safe" amounts are shown.
- **No reports for several days:** the streak resets; home says "Welcome back! Add the days you missed" with links to the last 6 days.
- **Report for a past day changes today's numbers:** recompute everything after each save.
- **Timezone change or travel:** dates use the profile timezone, not the device clock zone.
- **Parser finds no amount:** the item shows "Add an amount" in amber and Save is disabled for that item until fixed or deleted.
- **Same item typed twice:** both are kept (two chais are two chais).
- **Category deleted or hidden with expenses:** hidden categories keep their expenses and still count; a custom category can be deleted only after its expenses are moved to another category (prompted).
- **Goal deleted with money in it:** asks "Move Rs X back to free to spend?" (a negative goal move today).
- **Goal reaches its target:** celebration banner; round ups pause until another goal is made active.
- **Return larger than remaining:** blocked with "Only Rs 500 is left on this entry."
- **Person with both credit and debit entries:** net shown on the list; the timeline shows each entry with its own colour and word.
- **Storage write fails:** keep the previous saved state, show "Couldn't save. Try again." and keep the student's input on screen.
- **Account switch:** another account's Hisaab data must never appear, not even briefly.
- **Corrupt or newer-version data:** do not overwrite it. Show the storage error state and log the version.

## 11. Decisions

- **D1 — Local-only storage in v1.** Data is saved encrypted on the device for the signed-in Google account, the same way as Wellness. Sync through Supabase (like Journal) is a later phase. Settings states this honestly.
- **D2 — Credit and Debit are separate from spending.** Lending or borrowing moves cash but is not consumption. Counting it would make budgets and safe-today numbers wrong. Hisaab does not track a wallet balance in v1.
- **D3 — Colour plus words.** Green = Credit (you will receive), red = Debit (you owe). The words Credit/Debit and the +/− signs always appear too, for colour-blind students and the constitution's "no meaning by colour alone" rule.
- **D4 — "Debit / Credit", not "Lena Dena".** Requested by the user.
- **D9 — Name "Hisaab".** The user renamed the feature from the working name "Gullak". Routes, storage keys, the reminder family, and the shortcut id all use `hisaab`. The glass gullak stays as the home illustration.
- **D5 — On-device parser.** No network, no AI cost, works offline, and keeps spending private.
- **D6 — Mic uses keyboard dictation.** The mic button focuses the input with the keyboard open; Android and iOS keyboards provide dictation. A built-in speech module can come later.
- **D7 — WhatsApp is user-sent.** Hisaab only prepares the text. It never stores phone numbers.
- **D8 — Rupees only.** "Rs" prefix and Pakistani comma grouping (1,00,000 style is not used; standard 100,000 grouping matches the rest of the app).

## 12. Accessibility and privacy

- Touch targets at least 44 pt (48 pt for main buttons).
- Every icon button has an accessibility label ("Open Budgets", "Remind Ali on WhatsApp").
- The gauge, bars, and hisaab have text equivalents ("54% of this month's money spent, day 18 of 30").
- Light and dark mode for every screen, including the dusk header and receipt.
- Reduced motion: no liquid or gauge animation.
- Text scales with the system font size up to 200% without clipping amounts.
- Data is per account, encrypted at rest, never sent to a server in v1, and never shown in notifications.
- Logs never include amounts, labels, names, or notes.

## 13. Success criteria

- **SC-1** A new student completes setup in under 60 seconds.
- **SC-2** An evening report with 3 items takes under 30 seconds from opening the reminder.
- **SC-3** The parser categorises at least 85% of items in the test set (`mobile/tests/hisaab-parser.test.ts`) without the "Other" fallback.
- **SC-4** All §9 calculations have unit tests, including cycle boundaries, negative free money, and the last day of a cycle.
- **SC-5** Hisaab home opens with data in under 300 ms on the reference Android device (warm start).
- **SC-6** Every screen matches its approved mockup in a side-by-side review, apart from the approved deviations.
