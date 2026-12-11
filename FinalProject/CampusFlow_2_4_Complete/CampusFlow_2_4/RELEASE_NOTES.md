## CampusFlow 2.2.2 — SQLite account-registration reliability

- Fixed registration failing with `ERR_INVALID_STATE: statement has been finalized` when reading the student user table.
- Account and planner SQL statements are prepared per call; the database connection remains referenced.
- Kept database schemas, user data, authentication, screenshots, and scheduling features unchanged.
- Added a regression test covering 50 cycles of login, session creation and logout with forced garbage collection where supported.
- No `server/data` database is included in this source-code package. Keep your previous database if you need existing accounts.

# CampusFlow 2.2.1 — corrected full-project release

This is the **entire** Angular + Node.js + SQLite source project, not an update patch.

## Corrections

1. Fixed Angular compiler `TS2322` in `src/app/student-login.component.ts`: use `[minlength]="mode==='register'?10:null"` rather than `undefined`.
2. Removed three unused RouterLink imports and Angular component declarations that caused `NG8113` warnings.
3. Updated Reminders copy to match account-backed storage.
4. Updated release/version text.

## Included functions

- Student email/password registration, login, logout, separated SQLite account schedules.
- Dashboard, calendar, assignments (manual CRUD and screenshot import), work shifts (manual CRUD and roster screenshot import), events, to-do, reminders and overlapping class/shift alerts.
- University Connect `.ics` file and approved calendar-link importer, plus screenshot timetable import.
- Scrollable sidebar and refreshed responsive interface; no old bottom tip banner.
- Node API and automated account/API/import tests.

## Run on Windows

Open the extracted `CampusFlow_2_2_Updated` folder in VS Code. Stop any previous servers on ports 4300 and 4310. Run `npm install`, then in separate terminals `npm run api` and `npm start`. Open http://localhost:4300. Run `npm run build` and `npm test`.

**Limits:** Microsoft university SSO and live Brightspace syncing are not configured. The SQLite database is local, and npm audit security advisories are still open. This is for development and demonstration, not a publicly deployed production student service.
