# CampusFlow 2.4 — Schedule Conflicts, Import Review Pop-ups & Personal To-Do

**A complete source project (not a patch).** Angular 20 + TypeScript frontend, Node.js local API, SQLite, and client-side Tesseract.js OCR. Built for the Avengers university team as a **local-development application**. It is **not yet hosted or approved for real student production use**.

## What's included

| Feature | Implementation |
| --- | --- |
| **Sign up / sign in / sign out** | CampusFlow email/password accounts, no university password required |
| **Private student data** | Every account has a distinct student ID; schedules, tasks, settings and alerts use that student's SQLite record |
| **Password storage and sessions** | Salted scrypt password hashes, random HttpOnly session cookies, request origin checking and login rate limiting |
| **Account sync** | Saves edits to the Node API; revision conflict protection; Account screen has Save now and Restore saved copy |
| **Existing planner** | Dashboard, calendar, assignment CRUD, shifts CRUD, scheduling alerts, events, manual-only personal to-do, in-app reminders |
| **Work shifts — manual + screenshot** | Keep Add / Edit / Delete; optional roster PNG/JPG/WebP recognition with editable review before import |
| **Assignments — manual + screenshot** | Keep Add / Edit / Delete; optional deadline screenshot recognition with editable title, course, due date and time before import |
| **University Connect** | Calendar `.ics` file upload, supported `.ics` feed links, automatic assignment recognition, editable preview and timetable screenshot import |
| **UI refresh** | Clear manual/screenshot actions, redesigned calendar review, assignment source labels, dashboard quick links, scrollable navigation and mobile styling |

The **old bottom “Next Tip” panel is removed**.


## CampusFlow 2.4 changes

- **Overlaps:** all timed work shifts, classes and exams are compared on matching dates. Shift + shift, shift + class, shift + exam, class + exam, class + class and exam + exam are shown in Conflict Alerts. A class ending at 11:00 and shift starting at 11:00 do **not** overlap. Overnight events are still not supported.
- **Exams:** use Calendar → Add event → **Exam** with a specific start/end. Timed events labeled "Exam" or "Midterm" from subscribed academic feeds are suggested as exams, but every import should be reviewed.
- **Import pop-ups:** choosing an image for Work Shifts, Assignments, or the university timetable opens a modal to review recognized rows before saving. Adding a calendar `.ics` link or uploading an `.ics` file also opens a review pop-up. Manual Refresh & review requires confirmation; optional scheduled refresh only updates previously approved choices while University Connect is open.
- **Personal To-Do:** only shows tasks added by the student, with Add/Edit/Delete and priority/completion controls. Assignment deadlines remain exclusively in Assignment Tracker and Calendar, not in To-Do.
- **Student data:** CampusFlow account login, SQLite database, screenshot/manual entry, recurring classes, calendar links and conflict-safe saved-data revisions are retained. The ZIP contains no personal database, sessions or secret `.env` files.

### Quick demonstration: prove conflict detection

1. Add **Work Shift A** on December 17, 2026, 10:00–12:00.
2. Add **Work Shift B** the same day, 11:00–13:00 → Work Shifts and Conflict Alerts show a **shift–shift** warning for 11:00–12:00.
3. Add a **Final Exam** that day, 11:30–12:30 → **shift–exam** alerts appear.
4. Add a **Class** that day, 12:00–13:00 → class–exam and shift–class alerts appear.
5. Edit Shift B to start at 13:00, and confirm its conflicts disappear when no overlapping time remains.
6. In To-Do, manually add “Prepare for presentation”; verify assignment entries do **not** appear automatically.

For upgrades from an older local version, follow **UPGRADE_FROM_2_3.md** to preserve your SQLite student accounts and data.

## Run on Windows (VS Code)

**Requirements:** Node.js 22.13+ (including the built-in experimental `node:sqlite` module) and npm. Internet is required for `npm install` and usually for the first OCR model download.

1. Extract the ZIP and open **`CampusFlow_2_4`** (the folder containing `package.json`). **Do not run your older CampusFlow copy.**
2. Stop existing CampusFlow servers if ports **4300** or **4310** are already in use.
3. Start the **API** first (Terminal 1):

   ```cmd
   npm run api
   ```

   The success message says `CampusFlow API: http://localhost:4310 [student accounts ready; Entra not configured]`. The SQLite experimental warning is expected.
4. In a **second terminal** in the same folder, install packages and run Angular:

   ```cmd
   npm install
   npm start
   ```

5. Visit **http://localhost:4300**. You should see a **Sign in / Create account** page.
6. Select **Create account**. Provide a name, email and a password with at least 10 characters. Sign in with that account after future restarts.
7. Open the dashboard, create an assignment or shift, then open **My Account** to see the save status. Sign out; create a **second account** and confirm it starts with its own empty planner. Sign in to the first account to see its entries again.

You may also run `RUN_CAMPUSFLOW_WINDOWS.bat`; it starts both terminals after any required install.

### Tests

```cmd
npm test
npm run build
```

The automated tests cover backend login and per-user data separation, password/session behavior, conflict-safe revision writes, calendar URL restrictions, iCalendar import, screenshot time parsing, academic-calendar deadline classification and assignment due-date parsing. **Angular production build should be run locally after npm install**; dependency installation was unavailable in the packaging environment.

## Import assignments from screenshots

Open **Assignments**. Add individual assignments manually with **+ Add manually**; or scroll to **Import assignments from a screenshot**, select a PNG/JPG/WebP file under 5 MB, wait for OCR, **review/edit every course, assignment title and due date**, then click **Import**. The sample `samples/demo_assignment_screenshot.png` is provided. No screenshot is uploaded to our API; recognition runs locally in the browser. Some screenshots won't parse automatically, so the review form lets you add missing entries.

## Import shifts from screenshots

Open **Work Shifts**. Manual Add, Edit and Delete remain available. At the bottom, choose **Import shifts from a screenshot**, review the extracted shift dates/times, and import. For work rosters, **weekly repetition starts off**. `samples/demo_shift_screenshot.png` is provided. Imported shifts appear in the calendar and trigger existing shift/shift, shift/class, shift/exam and class/exam alerts.

## University Connect — assignments from the same subscribed calendar

1. Under **University Connect → Sync classes & assignments from a link**, paste a supported Google/Outlook/university **iCalendar .ics subscription link**, not a regular calendar page URL.
2. Click **Fetch & preview**. The new parser recognizes timed classes, recurring classes, timed assignments, date-only/all-day deadlines and supported `VTODO` due dates.
3. Review the popup. You can change **Save as → Class / Exam / Assignment**, edit the course code, and uncheck irrelevant entries. Click **Import selected entries**.
4. Open **Assignments**. Recognized deadlines now appear there as well as on the Calendar with a **University calendar** source label. Work shifts can still be added manually or via screenshots; full shift–shift, shift–class and shift–exam conflict detection is enabled.
5. **Refresh & review** (or the optional refresh while University Connect is open) updates recognized events, preserving Completed/In progress assignment statuses for matching IDs. Re-importing identical events does not create duplicates. Remote deletions are not automatically removed.

**Due-time warning:** All-day events with no explicit time receive a **11:59 PM placeholder** so the student can review the actual deadline. Course identification and event classification are suggestions, not guarantees. Some providers omit assignments from calendar feeds entirely; CampusFlow cannot import data that the source does not publish. `TZID`/floating timezone handling is limited; verify every imported time.

Other import methods:
- **.ics file:** One-time import with review pop-up; classes, timed exams and recognized deadlines are suggested for import. Check their dates in Calendar/Assignments.
- **University class screenshot:** OCR with review, using `samples/demo_class_screenshot.png`.
- **Work roster screenshot:** on Work Shifts, using `samples/demo_shift_screenshot.png`, or add shifts manually.
- **Assignment screenshot:** on Assignments, using `samples/demo_assignment_screenshot.png`, or add manually.

Try the sample academic calendar `samples/demo_academic_calendar.ics`, which contains a repeating lecture, timed due dates, and an all-day deadline.

Private URLs are stored only in this browser **if you choose Remember URL**, under a student-specific key. The iCalendar link is not synced into account data. Never put private subscription URLs in GitHub.

**Fanshawe College Microsoft sign-in and FanshaweOnline academic-data sync are not activated.** The current **CampusFlow accounts are separate from Fanshawe accounts**; the optional Entra button needs app registration and institution consent, and does not itself grant access to Brightspace courses or assignments.


## Upgrading from an older CampusFlow version without losing accounts

1. In the older version, **stop `npm run api`** and close the Angular server.
2. Back up the **entire old `server/data/` directory** (including `campusflow.db` and any SQLite `-wal` / `-shm` files) to a safe location. Do not copy data while the old backend is running.
3. Extract CampusFlow 2.4 to a **new** directory. It contains **no database or student records**.
4. With both APIs stopped, copy the old `server/data/` directory into the new project's `server/` folder. Keep a separate untouched backup.
5. Run `npm install`, then `npm run api` (Terminal 1) and `npm start` (Terminal 2). Use **the same localhost origin** to retain any browser-local calendar-link settings. You can also paste the subscription URL again if needed.
6. Log in and verify your saved schedule before deleting the older project.

Do not commit `server/data/`, `.env`, calendar secrets or student screenshots to GitHub. Existing accounts work on the local API only; production hosting requires authentication, upload, and privacy/security hardening and dependency-audit remediation.

## Data privacy & production limitations

- The backend uses **`server/data/campusflow.db`**, and stores account data only on the computer running the API. It's isolated between CampusFlow accounts, but **not accessible across devices via the internet until you deploy a secure server**.
- **Back up the SQLite database** for your own development data. Don't add the database, `server/.env`, student screenshots, private calendar URLs, or secrets to GitHub. The `.gitignore` excludes `server/data/` and `.env`.
- **No email confirmation, password reset, production rate limiting across multiple server processes, password-recovery workflow, HTTPS deployment, backups or privacy-compliance review** is included. These are required before public launch.
- Session cookies are HttpOnly; `COOKIE_SECURE=true` must be set when deployed behind HTTPS, and backend origin settings must match your real domain.
- The frontend auto-saves to the server while you're signed in. If the API stops, it shows a sync warning; **unsynced edits remain in the current tab only**, so retry saving before closing it. If another device changes the same record, CampusFlow will not silently overwrite it.
- OCR may make mistakes. It is **never authoritative**; always review scanned dates and times before saving. Screenshot OCR may require internet initially for language data.
- `.ics` imports do not perform two-way calendar synchronization. University integrations may require school approval.

## Project structure

```
CampusFlow_2_4/
  src/app/
    app.component.ts                 # account gate, scrollable sidebar, top navigation
    student-login.component.ts       # sign in/create account page
    student-account.service.ts       # cookie session, server save/restore
    account.component.ts             # student profile and sync status
    schedule.service.ts              # shared planner state and conflict alerts
    conflict-core.ts               # all shift, class and exam overlap combinations
    assignments.component.ts         # assignment manual CRUD and screenshot importer
    assignment-screenshot.component.ts
    assignment-screenshot.ts         # assignment due-date OCR text parser
    work-shifts.component.ts         # shift manual CRUD and roster screenshot importer
    screenshot-import.component.ts   # class and roster OCR/review
    university-connect.component.ts  # .ics, feed links, class screenshots
  server/
    server.mjs                       # local HTTP API and SQLite storage
    local-auth.mjs                   # password hashes, account sessions
    security.mjs                     # validates synced schedule and MS tokens
  samples/                           # safe example screenshots and .ics
  tests/                             # API, authentication and parser checks
```

To share your source with the Avengers team, upload these files to the team repository. **Do not upload `node_modules`, `server/data`, `.env`, or student files.**

## Version 2.2.1 update (December 2026)

- Fixed the Angular login template type error reported as `TS2322` by using `null` instead of `undefined` for the sign-in form's conditional minimum password length. Registration still requires a password of at least ten characters.
- Removed unused `RouterLink` declarations from the Assignments, Campus Events, and Reminders standalone components, addressing the three `NG8113` compiler warnings.
- Corrected the Reminders description to reflect that account settings are stored in the signed-in student's planner rather than only in browser storage.
- Preserved student sign-up/sign-in, per-account SQLite schedules, work shift and assignment manual/screenshot import, iCalendar link/file import, conflict alerts, and the scrollable sidebar.

**Build verification:** The automated Node backend/import tests pass in the packaging environment. The Angular compiler could not be run there because the npm registry was not reachable. On Windows, after `npm install`, run `npm run build` and send the full output if any error remains.

**Security advisory:** The npm audit vulnerabilities in the Angular build-tool dependency tree are **not** resolved by this source-code fix. Do **not** publish this development application for real students until dependency vulnerabilities, HTTPS, account recovery, user-data privacy and deployment security have been reviewed. Do not run `npm audit fix --force` (which may choose a breaking Angular version).


## SQLite registration hotfix (December 2026)
If registration previously logged `ERR_INVALID_STATE: statement has been finalized`,
this version re-prepares SQLite statements when each account or planner database
operation runs. The previous cached prepared handles are no longer reused.
Keep the existing `server/data/campusflow.db` file when upgrading: the schema
and student records remain unchanged. Run `npm run api` in one terminal and
`npm start` in another. Test with a new test account and then sign in to any
existing account. Check the backend terminal for errors.
