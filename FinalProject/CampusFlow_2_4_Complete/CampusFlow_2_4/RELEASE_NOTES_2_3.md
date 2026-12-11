# CampusFlow 2.3 — Release notes

- Academic calendar feeds now recognize assignment deadlines and add them to **Assignments** as well as Calendar after a review step.
- Supports timed due events, `VTODO` due entries, and all-day deadlines with an explicit **11:59 PM placeholder warning** when the feed omits a time.
- Students can change feed event classification (class/assignment), edit course codes, and deselect unwanted entries before import; recurring entries are grouped.
- Feed refresh keeps statuses on matching assignment IDs; stable IDs prevent repeated imports from creating duplicates. Remote deletion remains manual.
- Manual and screenshot import for Assignments and Work Shifts are preserved and now easier to reach via page-header actions.
- Modernized navigation, responsive page headers, review tables, source badges, and dashboard quick actions.
- Preserved the 2.2.2 SQLite finalized-statement registration fix.
- 26 automated tests pass, including six new academic-calendar tests. A full Angular compilation was not available in this packaging environment: run `npm install && npm run build` locally.
- Known npm security audit advisories remain unresolved. Do not deploy publicly without reviewing dependencies and security controls.
