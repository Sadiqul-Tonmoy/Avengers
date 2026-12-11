# CampusFlow 2.4 — Conflict Engine and Import Confirmation

## Changes

- Corrected conflict detection to compare **shift vs shift**, **shift vs class**, **shift vs exam**, **class vs exam**, **class vs class**, and **exam vs exam**. The algorithm uses half-open time intervals, so adjacent appointments do not conflict. Exam is a calendar event type with start and end times.
- Warnings display in the Calendar, Work Shifts and Conflict Alerts views, including live warnings before saving edited shifts/classes/exams.
- New **review-before-import pop-ups** for screenshots of work rosters, class schedules and assignments, plus university `.ics` subscription links and `.ics` files.
- Explicit calendar-link refresh requires the user to review and confirm events. Optional automatic refresh still applies **previously approved choices** without a popup while University Connect is open.
- Timed university calendar events with an exam/midterm title now suggest **Exam** instead of a one-point assignment deadline. Date-only and due-only deadlines remain assignments; classifications are editable before import.
- To-Do is now **entirely user-managed**: no assignment feed or automatic assignment entries; existing personal tasks stay intact.
- Existing email/password student accounts, SQLite data model, calendar links, assignment progress, screenshot OCR and work-shift CRUD retained.

## Limits and verification

- There is no support for overnight commitments spanning midnight, cross-time-zone university feeds beyond existing importer behavior, or automatic recurring subscriptions when the app is closed.
- Dependency installation and a full Angular browser build could not be completed in this environment; run `npm install`, `npm run build`, and `npm test` locally. Automated Node unit/integration tests and TypeScript syntax checks passed in the packaging environment.
- This remains a **local-development** app and requires production security/dependency upgrades before hosting student data.
