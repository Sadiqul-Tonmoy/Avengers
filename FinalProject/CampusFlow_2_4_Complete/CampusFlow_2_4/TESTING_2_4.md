# CampusFlow 2.4 — QA Checklist

- `npm test` — all current Node suites, including conflict rules and import-popup source checks.
- `npm run build` — full Angular compiler/build on a computer with npm packages installed.
- Create two shifts on the same date with overlapping start/end; verify a shift–shift alert is shown in Work Shifts, Calendar (same week) and Conflict Alerts.
- Move the second shift so it starts at the first shift's end; verify the alert disappears.
- Add a timed Exam from Calendar overlapping a shift, then a Class overlapping the Exam; verify appropriate alert types.
- Upload a Work Shifts screenshot, check its OCR review pop-up; cancel without saving; retry and confirm the rows to import.
- Repeat screenshot review workflow in Assignments and University Connect class timetable.
- Paste a supported `.ics` subscription URL; confirm the modal appears with editable class/exam/assignment categorization before import. Verify that cancelling has no effect on the planner.
- Upload a local `.ics` calendar file; verify the same review popup appears before saving.
- Create a personal To-Do task, mark it complete, edit and delete it; verify assignment deadlines never auto-populate To-Do.
- Sign out/in, verify that records belong only to the signed-in student's account and persist via SQLite sync.

Not covered by this source-only test environment: full browser rendering/Angular compilation, realistic OCR quality on arbitrary image formats, and connectivity to your college's private calendar feed.
