# Before launching CampusFlow to real students

**This repository is a development MVP, not a production deployment blueprint.** Do not invite real students to provide sensitive schedules before the requirements below are addressed.

- [ ] Identify target institution(s), supported Entra tenant IDs, exact sign-in provider(s), consent and IT approval process.
- [ ] Register separate production SPA and API applications with correctly scoped permissions and production HTTPS redirect URIs.
- [ ] Use a supported hosted database (e.g., managed PostgreSQL), encrypted at rest with scheduled, restore-tested backups and per-user authorization.
- [ ] Deploy frontend and API over HTTPS with strict CORS, rate limiting, monitoring, abuse prevention, and a documented incident process.
- [ ] Implement privacy notice, retention/deletion policy, student support, least-privilege data access, and legal review for applicable privacy laws.
- [ ] Review Microsoft identity token validation and tenant onboarding with a security specialist; audit logs should avoid student data and access tokens.
- [ ] Use properly versioned migrations, automated backups, CI build/test checks, and staging.
- [ ] Add sync retry/merge logic, clear offline states, multi-device test coverage, secure disconnect and account deletion workflows.
- [ ] Complete accessibility testing (keyboard, screen reader, mobile), input validation, performance, load and penetration testing.
- [ ] Connect the university-specific LMS via official APIs only after institution approval; do not collect or scrape students' university passwords.
- [ ] Verify academic calendar import of recurring exceptions, timezone differences, DST, dropped courses, and schedule updates.
