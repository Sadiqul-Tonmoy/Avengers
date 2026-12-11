# CampusFlow 2.2.1 — manual QA checklist

## Installation & account separation
- [ ] Run `npm run api` and `npm start` in separate terminals. Visit http://localhost:4300 and see Sign in / Create account.
- [ ] Create **Student A** with a name, email and password of 10+ characters. Confirm you reach a personalized dashboard.
- [ ] Add a class, work shift, assignment and task. Refresh the page; verify all entries are still present and My Account shows **All changes saved**.
- [ ] Sign out. Create **Student B** using a different email. Confirm B's planner is empty and none of A's data appears.
- [ ] Add a shift to B; sign out. Sign in to A and verify A's data is intact and B's shift is absent.
- [ ] Try a wrong password; verify login fails with an error.
- [ ] Stop the API and refresh the browser; verify a clear connection warning appears, not a fake successful login.
- [ ] Restart API, click Retry, and sign back in.

## Assignment entry
- [ ] Add an assignment manually with title, course, deadline, time and status.
- [ ] Edit its due time and status; delete a separate test assignment.
- [ ] Under **Import assignments from a screenshot**, select `samples/demo_assignment_screenshot.png`.
- [ ] Verify the editable review rows display course, title, due date and due time. Fix any OCR mistakes and import.
- [ ] Try importing the same exact assignment twice; confirm duplicate prevention.
- [ ] Check imported assignments on the Calendar and after reloading.

## Shifts, classes and conflicts
- [ ] Manually create a class on a selected date, 10:00–11:00.
- [ ] Add a shift for the same date, 10:30–12:00. Confirm class/shift conflict appears.
- [ ] Edit shift to 11:00–12:00; confirm no conflict remains. Delete it.
- [ ] Under **Import shifts from screenshot**, choose `samples/demo_shift_screenshot.png`.
- [ ] Review date/time/weekday fields, confirm weekly repetition defaults OFF for a roster, and import.
- [ ] Confirm imported shifts appear on Calendar and conflict alerts when relevant.

## University Connect & navigation
- [ ] Import `samples/demo_timetable.ics`; review class times in Calendar.
- [ ] Import `samples/demo_class_screenshot.png`; review OCR and semester range before saving.
- [ ] Try a valid iCalendar feed link from Google/Outlook. Ordinary calendar page URLs and local-network URLs should be rejected.
- [ ] Confirm a stored calendar feed URL doesn't appear when signing in as a different CampusFlow account in the same browser.
- [ ] Resize to mobile/small window; confirm the sidebar opens, closes, and scrolls vertically while all navigation links remain reachable.
- [ ] Confirm the old bottom Next Tip banner is absent.

## Source checks
- [ ] Run `npm test` — includes account/API separation and OCR parser tests.
- [ ] Run `npm run build` after `npm install` — no Angular compilation errors.

**Important:** A local SQLite-backed account is not production university SSO. Microsoft/academic sync, HTTPS public hosting, account verification, password reset and formal security/privacy review are still required before accepting real student data on a public website.

## Version 2.2.1 build regression check
- [ ] `npm run build` compiles the login page with no `TS2322` error.
- [ ] No `NG8113` unused RouterLink warnings in Assignments, Campus Events or Reminders.
- [ ] The Sign in tab does not force the ten-character minimum for an existing account; registration still requires 10+ characters.
- [ ] Every navigation page opens, and all per-user data remains isolated after sign-out/sign-in.
- [ ] Check `npm audit` and `npm audit --omit=dev` before any public deployment; these dependency issues are not fixed in this release.
